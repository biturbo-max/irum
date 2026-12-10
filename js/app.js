// 라우팅·이벤트 처리·대화상자
import { state, meta, commit, replaceState, blank, normalize, flushLocal, saveMeta } from './store.js';
import * as sheets from './sheets.js';
import { ui } from './ui.js';
import * as U from './util.js';
import * as sync from './sync.js';
import { configured } from './google-auth.js';
import { fileUrl } from './drive.js';
import { views, TABS, clock } from './views.js';
import { onMeal } from './meal.js';
import { onSchool } from './school.js';
import * as research from './research.js';

const $ = s => document.querySelector(s);
const e = U.esc;
const byId = (arr, id) => arr.find(o => o.id === id);
const without = (arr, id) => arr.filter(o => o.id !== id);

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2600);
}

// 가계부 일부를 지우고, 바로 되돌릴 수 있게 직전 상태를 기억
function resetMoney(label, fn) {
  ui.moneyUndo = { label, money: structuredClone(state.money) };
  fn(state.money); commit(); toast(`지웠어요: ${label}`);
}

/* ---------- 그리기 ---------- */
const currentTab = () => (TABS.some(([k]) => k === location.hash.slice(1)) ? location.hash.slice(1) : 'today');

function render() {
  pendingRender = false;
  const tab = currentTab();
  $('#tabs').innerHTML = TABS.map(([k, n]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</a>`).join('');
  $('#view').innerHTML = views[tab]();
  renderPill();
  if ($('#setDlg').open) renderSettings();
  wantRange(tab);
}

// 입력 중일 때는 화면을 다시 그리지 않고 입력이 끝난 뒤 그린다
let pendingRender = false;
function softRender() {
  const a = document.activeElement;
  if (a && $('#view').contains(a) && a.matches('input, textarea, select')) { pendingRender = true; renderPill(); return; }
  render();
}
document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !$('#view').contains(document.activeElement)) render(); }, 0));

function wantRange(tab) {
  const T = U.today();
  let from = T, to = U.addDays(T, 32);
  if (tab === 'calendar') { from = U.weekStart(`${ui.cal}-01`); to = U.addDays(from, 42); }
  if (tab === 'today') {
    const ws = U.weekStart(ui.date), gs = U.weekStart(`${ui.cal}-01`);   // 주간 띠 + 월간 달력 범위
    from = U.minDate(U.minDate(ws, gs), T);
    to = U.maxDate(U.maxDate(U.addDays(ws, 7), U.addDays(gs, 42)), U.addDays(T, 9));
  }
  sync.ensureRange(from, to);
}

function renderPill() {
  const p = $('#syncPill'), s = sync.status;
  let cls = 'local', text = '이 기기에 저장';
  if (s.phase === 'busy') { cls = 'busy'; text = s.msg || '동기화 중…'; }
  else if (meta.connected) {
    if (s.phase === 'busy') { cls = 'busy'; text = s.msg || '동기화 중…'; }
    else if (s.phase === 'synced') { cls = 'ok'; text = `드라이브 동기화 · ${U.hm(s.lastSync)}`; }
    else if (s.phase === 'error') { cls = 'err'; text = '동기화 오류'; }
    else { cls = 'warn'; text = '구글 다시 연결'; }
  }
  p.className = `sync ${cls}`; p.textContent = text;
  p.title = s.msg || '';
}

/* ---------- 클릭 동작 ---------- */
const A = {
  settings: () => { openSettings(); return 'skip'; },
  'sync-pill': () => { meta.connected && !sync.isLive() ? doConnect() : openSettings(); return 'skip'; },
  connect: () => { doConnect(); return 'skip'; },
  'save-sheet': ({ kind }) => { saveSheet(kind); return 'skip'; },
  disconnect: () => {
    if (!confirm('구글 연결을 끊을까요? 이 기기 기록과 드라이브 파일은 그대로 남아요.')) return 'skip';
    sync.disconnect(); toast('구글 연결을 끊었어요.');
  },
  'sync-now': () => { sync.syncNow().then(() => toast('동기화했어요.')); return 'skip'; },
  'refresh-g': () => { sync.refreshCalendar().then(() => toast('구글 일정을 새로 불러왔어요.')); return 'skip'; },

  day: ({ d }) => { ui.date = d; ui.cal = d.slice(0, 7); },
  'goto-day': ({ d }) => { ui.date = d; ui.cal = d.slice(0, 7); location.hash = 'today'; return 'skip'; },
  week: ({ n }) => { ui.date = U.addDays(ui.date, 7 * n); },
  'to-today': () => { ui.date = U.today(); ui.cal = ui.date.slice(0, 7); },
  'cal-month': ({ n }) => { ui.cal = U.shiftMonth(ui.cal, +n); },
  'up-filter': ({ f }) => { ui.upFilter = f; },
  'study-start': () => {
    const subj = ($('#studySubj')?.value || '').trim();
    if (!subj) { toast('공부할 과목을 먼저 적어 주세요.'); $('#studySubj')?.focus(); return 'skip'; }
    state.timer = { subj, start: Date.now(), date: ui.date }; commit();
  },
  'study-stop': () => {
    const T = state.timer; if (!T) return;
    const min = Math.min(720, Math.round((Date.now() - T.start) / 60000));   // ponytail: 12시간 넘게 켜 둔 타이머는 12시간으로 자름
    state.timer = null;
    if (min < 1) { commit(); toast('1분이 안 돼서 기록하지 않았어요.'); return; }
    (state.study[T.date] ||= []).push({ id: U.uid(), subj: T.subj, min }); commit(); toast(`${T.subj} ${min}분을 기록했어요.`);
  },
  'study-cancel': () => { if (!confirm('타이머를 기록하지 않고 끌까요?')) return 'skip'; state.timer = null; commit(); },
  'del-study': ({ id }) => { const L = state.study[ui.date] || []; state.study[ui.date] = L.filter(x => x.id !== id); if (!state.study[ui.date].length) delete state.study[ui.date]; commit(); },
  'dev-add': ({ k, n }) => { const v = state.device[ui.date] ||= { learn: 0, fun: 0 }; v[k] = Math.max(0, Math.min(1440, (v[k] || 0) + +n)); commit(); },
  'vocab-filter': ({ f }) => { ui.vocabFilter = f; ui.vocabRound = 0; },
  'vocab-mode': ({ m }) => { ui.vocabMode = m; ui.vocabRound = 0; },
  'vocab-hide': () => { ui.vocabHide = !ui.vocabHide; },
  'vocab-reveal': ({ w }) => { const s = ui.vocabShow ||= {}; if (!s[w]) s[w] = 'shown'; },
  'vocab-ok': ({ w }) => { state.vocab[w] = U.today(); ui.vocabShow[w] = 'ok'; commit(); },
  'vocab-again': ({ w }) => { delete state.vocab[w]; ui.vocabShow[w] = 'again'; commit(); },
  'vocab-next': () => { ui.vocabRound++; },
  'vocab-known': ({ w }) => { state.vocab[w] ? delete state.vocab[w] : (state.vocab[w] = U.today()); commit(); },
  'tt-edit': () => { ui.ttEdit = !ui.ttEdit; if (ui.ttEdit) setTimeout(() => $('[data-input="tt"]')?.focus()); },

  'toggle-routine': ({ id, d }) => { const m = state.done[d] || (state.done[d] = {}); m[id] ? delete m[id] : (m[id] = 1); commit(); },
  'del-routine': ({ id }) => { if (!confirm('매일 반복하는 일정이에요. 모든 날짜에서 지울까요?')) return 'skip'; state.routine = without(state.routine, id); commit(); },
  'toggle-todo': ({ id }) => { const t = byId(state.todos, id); if (t) { t.done = !t.done; commit(); } },
  'del-todo': ({ id }) => { state.todos = without(state.todos, id); commit(); },
  'todo-today': ({ id }) => { const t = byId(state.todos, id); if (t) { t.date = U.today(); commit(); } },
  'edit-event': ({ id }) => { openEvent(id); return 'skip'; },
  'new-event': ({ d }) => { openEvent(null, d); return 'skip'; },

  'new-page': () => { const p = { id: U.uid(), title: '', body: '', updatedAt: Date.now() }; state.pages.push(p); ui.pageId = p.id; commit(); setTimeout(() => $('.ptitle')?.focus()); },
  page: ({ id }) => { ui.pageId = id; },
  'del-page': ({ id }) => { if (!confirm('이 노트를 지울까요?')) return 'skip'; state.pages = without(state.pages, id); ui.pageId = null; commit(); },

  'money-month': ({ n }) => { ui.money = U.shiftMonth(ui.money, +n); ui.moneyUndo = null; },
  'reset-day': () => {
    const d = $('#resetDay').value; if (!d) return 'skip';
    const n = state.money.expenses.filter(x => x.date === d).length;
    if (!n) { toast(`${U.fmtMD(d)}에는 지출 기록이 없어요.`); return 'skip'; }
    if (!confirm(`${U.fmtFull(d)} 지출 기록을 지울까요?\n${n}건`)) return 'skip';
    resetMoney(`${U.fmtMD(d)} 지출 ${n}건`, M => { M.expenses = M.expenses.filter(x => x.date !== d); });
  },
  'reset-month': () => {
    const mk = ui.money, exp = $('#rsExp').checked, paid = $('#rsPaid').checked;
    const n = state.money.expenses.filter(x => x.date.startsWith(mk)).length, p = Object.keys(state.money.paid[mk] || {}).length;
    const what = [exp && n && `지출 기록 ${n}건`, paid && p && `납부 체크 ${p}개`].filter(Boolean);
    if (!what.length) { toast('지울 기록이 없어요.'); return 'skip'; }
    if (!confirm(`${+mk.slice(5)}월 기록을 지울까요?\n${what.join(', ')}`)) return 'skip';
    resetMoney(`${+mk.slice(5)}월 ${what.join(', ')}`, M => {
      if (exp) M.expenses = M.expenses.filter(x => !x.date.startsWith(mk));
      if (paid) delete M.paid[mk];
    });
  },
  'reset-lists': () => {
    const bills = $('#rsBills').checked, inc = $('#rsInc').checked, M0 = state.money;
    const what = [bills && M0.bills.length && `매달 나가는 돈 ${M0.bills.length}개`, inc && M0.incomes.length && `수입 ${M0.incomes.length}개`].filter(Boolean);
    if (!what.length) { toast('비울 목록을 골라 주세요.'); return 'skip'; }
    if (!confirm(`모든 달에서 지울까요?\n${what.join(', ')}`)) return 'skip';
    resetMoney(what.join(', '), M => {
      if (bills) { M.bills = []; Object.values(M.paid).forEach(m => { for (const k in m) delete m[k]; }); }
      if (inc) M.incomes = [];
    });
  },
  'money-undo': () => {
    const u = ui.moneyUndo; if (!u) return 'skip';
    state.money = u.money; ui.moneyUndo = null; commit(); toast(`되살렸어요: ${u.label}`);
  },
  'toggle-paid': ({ id }) => { const m = state.money.paid[ui.money] || (state.money.paid[ui.money] = {}); m[id] ? delete m[id] : (m[id] = 1); commit(); },
  'del-bill': ({ id }) => { state.money.bills = without(state.money.bills, id); commit(); },
  'del-expense': ({ id }) => { state.money.expenses = without(state.money.expenses, id); commit(); },
  'del-income': ({ id }) => { state.money.incomes = without(state.money.incomes, id); commit(); },

  list: ({ id }) => { ui.listId = id; },
  'toggle-item': ({ id }) => { const i = curList()?.items.find(o => o.id === id); if (i) { i.done = !i.done; commit(); } },
  'del-item': ({ id }) => { const L = curList(); if (L) { L.items = without(L.items, id); commit(); } },
  'clear-done': () => { const L = curList(); if (L) { L.items = L.items.filter(i => !i.done); commit(); } },
  'del-list': ({ id }) => { if (!confirm('이 준비물 목록을 지울까요?')) return 'skip'; state.shopping = without(state.shopping, id); ui.listId = null; commit(); },

  export: () => {
    flushLocal();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' }));
    a.download = `이룸학습플래너-백업-${U.today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('백업 파일을 내려받았어요.'); return 'skip';
  },
  reset: () => {
    if (!confirm('모든 기록을 지우고 처음 상태로 돌릴까요? 구글에 연결돼 있으면 드라이브 파일도 처음 상태로 바뀌어요. (구글 캘린더 일정은 지우지 않아요)')) return 'skip';
    replaceState(blank()); commit(); toast('처음 상태로 돌렸어요.');
  },
  'close-dlg': ({ dlg }) => { $('#' + dlg).close(); return 'skip'; },
  'del-event': () => {
    const ev = byId(state.events, $('#evForm').dataset.id);
    if (!ev || !confirm('이 일정을 지울까요?' + (ev.gid ? ' 구글 캘린더에서도 지워져요.' : ''))) return 'skip';
    if (ev.gid) state.gDeleted.push({ cal: ev.gcal, gid: ev.gid });
    state.events = without(state.events, ev.id); commit();
    $('#evDlg').close(); toast('일정을 지웠어요.');
  }
};
const curList = () => state.shopping.find(l => l.id === ui.listId) || state.shopping[0];

document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-act]'); if (!b) return;
  const fn = A[b.dataset.act]; if (!fn) return;
  ev.preventDefault();
  if (fn(b.dataset) !== 'skip') render();
});

/* ---------- 폼 ---------- */
function newEvent(v) {
  return { id: U.uid(), date: v.date, start: v.start || '', end: v.start && v.end > v.start ? v.end : '', title: v.title, memo: v.memo || '', sync: !!v.sync, gid: '', gcal: '', gDirty: false };
}
const wantSync = () => meta.connected && state.settings.defaultSync;

const F = {
  'today-item': v => {
    if (v.repeat) state.routine.push({ id: U.uid(), time: v.time || '09:00', title: v.title });
    else state.events.push(newEvent({ date: ui.date, start: v.time, title: v.title, sync: wantSync() }));
  },
  study: v => { const min = Math.round(+v.min); if (min > 0) (state.study[ui.date] ||= []).push({ id: U.uid(), subj: v.subj, min: Math.min(720, min) }); },
  todo: v => state.todos.push({ id: U.uid(), date: ui.date, title: v.title, done: false }),
  'quick-event': v => { state.events.push(newEvent(v)); ui.date = v.date; ui.cal = v.date.slice(0, 7); toast(v.sync ? '일정을 추가했어요. 구글 캘린더에도 올릴게요.' : '일정을 추가했어요.'); },
  expense: v => state.money.expenses.push({ id: U.uid(), date: v.date, amount: U.num(v.amount), cat: v.cat, memo: v.memo || '' }),
  bill: v => state.money.bills.push({ id: U.uid(), name: v.name, amount: U.num(v.amount), due: Math.min(31, Math.max(1, +v.due || 1)), cat: v.cat }),
  income: v => state.money.incomes.push({ id: U.uid(), name: v.name, amount: U.num(v.amount) }),
  'new-list': v => { const L = { id: U.uid(), title: v.title, items: [] }; state.shopping.unshift(L); ui.listId = L.id; },
  item: v => curList()?.items.push({ id: U.uid(), title: v.title, qty: v.qty || '', done: false }),
  name: v => { state.name = v.name; toast('저장했어요.'); },
  event: v => {
    const id = $('#evForm').dataset.id;
    const ev = id ? byId(state.events, id) : null;
    const want = !!v.sync;
    if (!ev) { state.events.push(newEvent({ ...v, sync: want })); }
    else {
      Object.assign(ev, { title: v.title, date: v.date, start: v.start || '', end: v.start && v.end > v.start ? v.end : '', memo: v.memo || '' });
      if (ev.gid && !want) { state.gDeleted.push({ cal: ev.gcal, gid: ev.gid }); Object.assign(ev, { gid: '', gcal: '', gDirty: false }); }
      ev.sync = want;
      if (ev.gid) ev.gDirty = true;
    }
    ui.date = v.date; ui.cal = v.date.slice(0, 7);
    $('#evDlg').close();
  }
};

document.addEventListener('submit', ev => {
  const f = ev.target.closest('[data-form]'); if (!f) return;
  ev.preventDefault();
  const v = {};
  for (const [k, val] of new FormData(f)) v[k] = typeof val === 'string' ? val.trim() : val;
  if (('title' in v && !v.title) || ('name' in v && !v.name && f.dataset.form !== 'name')) return;
  const name = f.dataset.form;
  F[name](v); commit(); render();
  // 이어서 입력하기 편하게 같은 폼에 다시 초점
  const again = document.querySelector(`[data-form="${name}"] input[name=title], [data-form="${name}"] input[name=name]`);
  if (again && !['name', 'event'].includes(name)) again.focus();
});

/* ---------- 바로 저장되는 입력 ---------- */
document.addEventListener('input', ev => {
  const t = ev.target, k = t.dataset?.input; if (!k) return;
  const v = t.value;
  if (k === 'day-note') { v.trim() ? (state.dayNotes[ui.date] = v) : delete state.dayNotes[ui.date]; }
  if (k === 'page-title' || k === 'page-body') { const p = byId(state.pages, t.dataset.id); if (p) { p[k === 'page-title' ? 'title' : 'body'] = v; p.updatedAt = Date.now(); } }
  if (k === 'tt') { v.trim() ? (state.tt[t.dataset.k] = v.trim()) : delete state.tt[t.dataset.k]; }
  if (k === 'dev') { const n = Math.max(0, Math.min(1440, Math.round(+v || 0))); (state.device[ui.date] ||= { learn: 0, fun: 0 })[t.dataset.k] = n; }
  if (k === 'list-title') { const L = byId(state.shopping, t.dataset.id); if (L && v.trim()) L.title = v.trim(); }
  commit();
});

document.addEventListener('change', async ev => {
  const t = ev.target, k = t.dataset?.change; if (!k) return;
  if (k === 'calendar') { await sync.setCalendar(t.value); toast('이 캘린더를 쓸게요.'); render(); }
  if (k === 'default-sync') { state.settings.defaultSync = t.checked; commit(); }
  if (k === 'research') { state.settings.research = t.checked; commit(); if (t.checked) research.send(); toast(t.checked ? '연구 참여를 켰어요. 고마워요!' : '연구 참여를 껐어요. 이제 보내지 않아요.'); renderSettings(); }
  if (k === 'import') {
    const file = t.files[0]; if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!d || d.v !== 1 || !Array.isArray(d.events)) throw new Error();
      replaceState(normalize(d)); commit(); render(); toast('백업을 불러왔어요.');
    } catch { toast('이룸 학습 플래너 백업 파일을 선택해 주세요.'); }
    t.value = '';
  }
});

/* ---------- 구글 연결 ---------- */
// 노트 / 하루 메모를 구글 시트 파일로 저장
async function saveSheet(kind) {
  if (ui.sheetBusy) return;
  if (!configured()) { toast('구글 연동 설정이 필요해요. (설정 → 구글 드라이브 · 캘린더)'); return; }
  try {
    if (!sync.isLive()) { await sync.connect(); if (!sync.isLive()) return; }
    ui.sheetBusy = kind; render();
    const old = (meta.sheets || {})[kind]?.id || '';
    const id = await sheets.save(kind, state, old);
    meta.sheets = { ...(meta.sheets || {}), [kind]: { id, at: Date.now() } }; saveMeta();
    toast(`구글 시트 "${sheets.KINDS[kind].name}"에 저장했어요.`);
  } catch (err) {
    toast(err?.message || '시트에 저장하지 못했어요.');
  } finally { ui.sheetBusy = null; render(); }
}

async function doConnect() {
  if (!configured()) { openSettings(); return; }
  try { await sync.connect(); toast('구글 드라이브·캘린더와 연결했어요.'); }
  catch (err) { toast(err.message); }
  render();
}

onMeal(() => softRender());
onSchool(() => softRender());
sync.onStatus(kind => { if (kind === 'status') { renderPill(); if ($('#setDlg').open) renderSettings(); } else softRender(); });

// 드라이브 기록과 이 기기 기록이 둘 다 바뀌었을 때 고르게 하기
sync.setConflictHandler(remote => new Promise(resolve => {
  const dlg = $('#conflictDlg');
  const t = ms => (ms ? new Date(ms).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '알 수 없음');
  $('#conflictBody').innerHTML = `
    <p>다른 기기에서 고친 기록과 이 기기에서 고친 기록이 둘 다 있어요. 어느 쪽을 남길까요?</p>
    <ul class="cmp"><li><b>구글 드라이브</b><span>마지막 수정 ${t(remote?.updatedAt)} · 일정 ${remote?.events?.length ?? 0}개</span></li>
    <li><b>이 기기</b><span>마지막 수정 ${t(state.updatedAt)} · 일정 ${state.events.length}개</span></li></ul>
    <p class="muted">고르지 않은 쪽은 사라져요. 걱정되면 먼저 설정에서 백업 파일을 내보내 두세요.</p>`;
  const pick = c => { dlg.close(); dlg.onclick = null; resolve(c); };
  dlg.oncancel = ev => ev.preventDefault();
  dlg.onclick = ev => { const c = ev.target.closest('[data-choice]')?.dataset.choice; if (c) pick(c); };
  dlg.showModal();
}));

/* ---------- 설정 ---------- */
function openSettings() { renderSettings(); $('#setDlg').showModal(); }

function renderSettings() {
  const s = sync.status, live = sync.isLive();
  let g;
  if (!configured()) {
    g = `<p>아직 구글 클라이언트 ID가 설정되지 않았어요. <code>js/config.js</code>에 ID를 넣으면 구글 드라이브·캘린더와 동기화할 수 있어요. (README의 "구글 연동 설정" 참고)</p>`;
  } else if (!meta.connected) {
    g = `<p>연결하면</p><ul class="bul"><li>모든 기록이 <b>내 구글 드라이브</b>의 파일 하나에 저장돼 다른 기기에서도 이어서 써요.</li><li>플래너 일정을 <b>구글 캘린더</b>에 올리고, 구글 캘린더 일정도 플래너에서 봐요.</li></ul>
      <button class="btn" data-act="connect">구글 계정 연결</button>`;
  } else {
    const cals = s.calendars.length ? s.calendars : [{ id: state.settings.calendarId, summary: state.settings.calendarId === 'primary' ? '기본 캘린더' : state.settings.calendarId }];
    g = `<p class="status-line ${s.phase}">${s.phase === 'synced' ? `✓ ${U.hm(s.lastSync)}에 동기화했어요.` : e(s.msg || (live ? '연결됨' : '이번 방문에서 아직 연결 전이에요.'))}</p>
      <div class="row-btns">${live ? '<button class="btn" data-act="sync-now">지금 동기화</button>' : '<button class="btn" data-act="connect">다시 연결</button>'}
      ${meta.fileId ? `<a class="pill" href="${fileUrl(meta.fileId)}" target="_blank" rel="noopener">드라이브 파일 보기</a>` : ''}</div>
      <label class="field">일정을 올리고 불러올 캘린더
        <select data-change="calendar" ${live ? '' : 'disabled'}>${cals.map(c => `<option value="${e(c.id)}" ${c.id === state.settings.calendarId || (c.primary && state.settings.calendarId === 'primary') ? 'selected' : ''}>${e(c.primary ? `${c.summary} (기본)` : c.summary)}</option>`).join('')}</select>
      </label>
      <label class="opt"><input type="checkbox" data-change="default-sync" ${state.settings.defaultSync ? 'checked' : ''}> 새 일정을 구글 캘린더에도 올리기 (기본값)</label>
      <button class="linkish danger" data-act="disconnect">구글 연결 끊기</button>`;
  }
  $('#setBody').innerHTML = `
    <form data-form="name" class="add"><input name="name" value="${e(state.name)}" placeholder="내 이름 (인사말에 표시)" maxlength="20" aria-label="이름"><button class="btn">저장</button></form>
    <h3>구글 드라이브 · 캘린더</h3>${g}
    <h3>연구 참여 (선택)</h3>${researchBox()}
    <h3>백업</h3>
    <div class="row-btns"><button class="pill" data-act="export">백업 파일 내보내기</button>
      <label class="pill">백업 파일 가져오기<input type="file" accept="application/json,.json" data-change="import" hidden></label>
      <button class="pill danger" data-act="reset">처음 상태로</button></div>`;
}

/* ---------- 일정 대화상자 ---------- */
function openEvent(id, date) {
  const ev = id ? byId(state.events, id) : null;
  const v = ev || { title: '', date: date || ui.date, start: '', end: '', memo: '', sync: wantSync() };
  const f = $('#evForm');
  f.dataset.id = ev ? ev.id : '';
  $('#evTitle').textContent = ev ? '일정 고치기' : '새 일정';
  $('#evBody').innerHTML = `
    <label class="field">이름<input name="title" value="${e(v.title)}" required maxlength="80"></label>
    <div class="add">
      <label class="field">날짜<input type="date" name="date" value="${v.date}" required></label>
      <label class="field">시작<input type="time" name="start" value="${v.start}"></label>
      <label class="field">끝<input type="time" name="end" value="${v.end}"></label>
    </div>
    <p class="muted small">시간을 비우면 종일 일정이에요.</p>
    <label class="field">메모<textarea name="memo" rows="3" maxlength="500">${e(v.memo)}</textarea></label>
    <label class="opt"><input type="checkbox" name="sync" ${v.sync ? 'checked' : ''}> 구글 캘린더에도 올리기${meta.connected ? '' : ' <small class="muted">(구글 연결 뒤 올라가요)</small>'}</label>`;
  $('#evDel').hidden = !ev;
  $('#evDlg').showModal();
  setTimeout(() => f.querySelector('input[name=title]').focus());
}

function researchBox() {
  if (!research.ready()) return '<p class="muted small">학교 연구 데이터 수집은 아직 준비 중이에요.</p>';
  const live = sync.isLive(), sent = meta.researchSent;
  return `<p class="small">동의서를 낸 학생만 켜 주세요. 켜면 <b>학교 계정(@guam.dge.hs.kr)</b>으로 하루에 한 줄, 아래 <b>숫자만</b> 학교로 보내요.</p>
    <ul class="bul small"><li>접속 횟수, 할 일·매일 루틴의 전체/완료 개수, 일정 개수</li><li>공부 시간(분)과 공부한 과목 수, 스마트 기기 학습용·여가용 시간(분)</li><li>외운 영어 단어 수, 메모 글자 수, 시간표 입력 칸 수</li></ul>
    <p class="small"><b>메모·할 일·일정의 내용은 보내지 않아요.</b> 언제든 끌 수 있어요.</p>
    <label class="opt"><input type="checkbox" data-change="research" ${state.settings.research ? 'checked' : ''} ${live || state.settings.research ? '' : 'disabled'}> 연구에 참여하고 위 숫자를 보내기</label>
    ${!live ? '<p class="muted small">학교 계정으로 구글에 연결해야 켤 수 있어요.</p>' : ''}
    ${state.settings.research && sent ? `<p class="muted small">마지막으로 보낸 시각: ${new Date(sent).toLocaleString('ko-KR')}</p>` : ''}`;
}

/* ---------- 시작 ---------- */
addEventListener('hashchange', () => { render(); scrollTo({ top: 0 }); $('#view').focus({ preventScroll: true }); });
research.countOpen();
// 공부 타이머: 화면 전체를 다시 그리지 않고 시계 글자만 1초마다
setInterval(() => { const el = document.getElementById('timerClock'); if (el && state.timer) el.textContent = clock(Date.now() - state.timer.start); }, 1000);
render();
