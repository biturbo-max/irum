// 드라이브·캘린더 동기화 흐름
import * as auth from './google-auth.js';
import * as drive from './drive.js';
import * as gcal from './gcal.js';
import { state, meta, replaceState, saveMeta, onCommit, touch } from './store.js';
import * as U from './util.js';

// phase: local(연결 안 함) | paused(연결했지만 이번 방문엔 아직 로그인 전) | busy | synced | expired | error
export const status = { phase: 'local', msg: '', lastSync: null, calendars: [], gByDate: new Map(), months: new Set() };

const subs = new Set();
export const onStatus = f => subs.add(f);
const emit = kind => subs.forEach(f => f(kind));
const set = (phase, msg = '') => { status.phase = phase; status.msg = msg; emit('status'); };

let conflictHandler = async () => 'remote';
export const setConflictHandler = f => { conflictHandler = f; };

export const isLive = () => auth.hasToken();

// 동기화 작업은 한 줄로 세워 차례로 실행 (동시에 드라이브를 쓰지 않게)
let chain = Promise.resolve();
function queue(fn) { const p = chain.then(fn); chain = p.catch(() => {}); return p; }

function fail(err) {
  console.error(err);
  set(err instanceof auth.AuthError ? 'expired' : 'error', err.message);
}
function done() { status.lastSync = new Date(); set('synced'); }

/* ---------- 연결 ---------- */
export async function connect() {
  if (!auth.configured()) throw new Error('js/config.js에 구글 클라이언트 ID를 넣어야 연결할 수 있어요.');
  set('busy', '구글에 연결하는 중…');
  try {
    await auth.requestToken(meta.connected ? '' : 'consent');
    meta.connected = true; saveMeta();
    await queue(async () => {
      await pullDrive();
      await flushCalendar();
      await pushIfDirty();
    });
    status.calendars = await gcal.listCalendars().catch(() => []);
    await refreshCalendar();
    done();
    import('./research.js').then(r => r.send());   // 연결된 김에 연구 데이터도 (참여한 경우만)
  } catch (err) { fail(err); throw err; }
}

export function disconnect() {
  auth.revoke();
  Object.assign(meta, { connected: false, fileId: '', remoteModified: '' }); saveMeta();
  status.gByDate.clear(); status.months.clear(); status.calendars = [];
  set('local'); emit('gevents');
}

export function syncNow() {
  if (!isLive()) return Promise.reject(new auth.AuthError('먼저 구글에 다시 연결해 주세요.'));
  set('busy', '동기화하는 중…');
  return queue(async () => { await pullDrive(); await flushCalendar(); await pushIfDirty(); })
    .then(refreshCalendar).then(done).catch(fail);
}

/* ---------- 드라이브 ---------- */
async function pullDrive() {
  let file = null;
  if (meta.fileId) { file = await drive.getMeta(meta.fileId).catch(() => null); if (file?.trashed) file = null; }
  if (!file) file = await drive.findFile();
  if (!file) {                                   // 처음 연결: 이 기기 기록으로 새 파일 만들기
    set('busy', '드라이브에 새 파일을 만드는 중…');
    const seq = meta.seq;
    const r = await drive.create(state);
    Object.assign(meta, { fileId: r.id, remoteModified: r.modifiedTime });
    if (meta.seq === seq) meta.dirty = false;
    saveMeta(); return;
  }
  meta.fileId = file.id;
  if (file.modifiedTime === meta.remoteModified) { saveMeta(); return; }   // 드라이브 쪽 변화 없음

  set('busy', '드라이브에서 불러오는 중…');
  const remote = await drive.download(file.id);
  const choice = meta.dirty ? await conflictHandler(remote) : 'remote';
  meta.remoteModified = file.modifiedTime;
  if (choice === 'remote') {
    replaceState(remote);
    meta.dirty = false; saveMeta();
    emit('state');
  } else {
    saveMeta();
    await pushDrive();                           // 이 기기 기록으로 덮어쓰기
  }
}

async function pushDrive() {
  set('busy', '드라이브에 저장하는 중…');
  const seq = meta.seq;
  const r = await drive.update(meta.fileId, state);
  meta.remoteModified = r.modifiedTime;
  if (meta.seq === seq) meta.dirty = false;      // 올리는 동안 또 고쳤으면 dirty 유지
  saveMeta();
}

async function pushIfDirty() {
  if (!meta.dirty) return;
  if (!meta.fileId) return pullDrive();
  const m = await drive.getMeta(meta.fileId);
  if (m.trashed || m.modifiedTime !== meta.remoteModified) return pullDrive();   // 다른 기기가 먼저 고침 → 비교
  await pushDrive();
}

/* ---------- 캘린더: 플래너 일정 올리기 ---------- */
async function flushCalendar() {
  const cal = state.settings.calendarId || 'primary';
  let changed = false;
  for (const x of [...state.gDeleted]) {
    try { await gcal.deleteEvent(x.cal, x.gid); }
    catch (e) { if (!(e.status === 404 || e.status === 410)) throw e; }
    state.gDeleted = state.gDeleted.filter(y => y !== x); changed = true;
  }
  for (const ev of state.events) {
    if (!ev.sync) continue;
    if (!ev.gid) {
      const r = await gcal.insertEvent(cal, ev);
      Object.assign(ev, { gid: r.id, gcal: cal, gDirty: false }); changed = true;
    } else if (ev.gDirty) {
      try { await gcal.patchEvent(ev.gcal || cal, ev.gid, ev); }
      catch (e) {
        if (!(e.status === 404 || e.status === 410)) throw e;
        const r = await gcal.insertEvent(cal, ev);       // 구글에서 지워졌으면 다시 만든다
        Object.assign(ev, { gid: r.id, gcal: cal });
      }
      ev.gDirty = false; changed = true;
    }
  }
  if (changed) { touch(); emit('state'); }
}

/* ---------- 캘린더: 구글 일정 불러오기 (월 단위 캐시) ---------- */
const inflight = new Set();
let lastRange = [U.today(), U.addDays(U.today(), 32)];

function monthsBetween(from, to) {
  const out = [];
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = U.shiftMonth(m, 1)) out.push(m);
  return out;
}

export async function ensureRange(from, to) {
  lastRange = [from, to];
  if (!isLive()) return;
  const months = monthsBetween(from, to).filter(m => !status.months.has(m) && !inflight.has(m));
  if (!months.length) return;
  months.forEach(m => inflight.add(m));
  const cal = state.settings.calendarId || 'primary';
  try {
    await Promise.all(months.map(async mk => {
      const items = await gcal.listEvents(cal, `${mk}-01`, `${U.shiftMonth(mk, 1)}-01`);
      for (const [d, arr] of status.gByDate) if (d.startsWith(mk)) status.gByDate.set(d, arr.filter(x => x.mk !== mk));
      items
        .filter(i => !i.extendedProperties?.private?.irumId)            // 플래너가 올린 일정은 플래너 쪽에서 이미 보임
        .flatMap(gcal.fromGoogle)
        .filter(x => x.date.startsWith(mk))                              // 달을 넘는 일정 중복 방지
        .forEach(x => {
          x.mk = mk;
          if (!status.gByDate.has(x.date)) status.gByDate.set(x.date, []);
          status.gByDate.get(x.date).push(x);
        });
      status.months.add(mk);
    }));
    emit('gevents');
  } catch (err) { fail(err); }
  finally { months.forEach(m => inflight.delete(m)); }
}

export async function refreshCalendar() {
  status.months.clear(); status.gByDate.clear();
  await ensureRange(...lastRange);
  emit('gevents');
}

export async function setCalendar(id) {
  state.settings.calendarId = id;
  touch(); scheduleSave();
  await refreshCalendar();
}

/* ---------- 자동 저장 ---------- */
let saveTimer;
function scheduleSave() {
  if (!meta.connected) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!isLive()) { set('expired', '구글에 다시 연결하면 저장돼요.'); return; }
    queue(async () => { await flushCalendar(); await pushIfDirty(); }).then(done).catch(fail);
  }, 1500);
}
onCommit(scheduleSave);

// 다른 기기에서 고친 내용 가져오기: 탭으로 돌아올 때 확인 (30초에 한 번까지)
let lastCheck = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !meta.connected || !isLive() || Date.now() - lastCheck < 30000) return;
  lastCheck = Date.now();
  queue(async () => { await pullDrive(); await pushIfDirty(); }).then(refreshCalendar).then(done).catch(fail);
});

// 이전에 연결해 둔 기기라면, 이번 방문에서 한 번 눌러 다시 연결하도록 안내
if (meta.connected && auth.configured()) status.phase = 'paused';
