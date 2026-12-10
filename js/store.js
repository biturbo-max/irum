// 앱 데이터: 이 기기의 localStorage에 먼저 저장하고, 구글 연결 시 sync.js가 드라이브와 맞춘다.
import { uid, today, addDays } from './util.js';

const KEY = 'irum-planner.v1';
const META_KEY = 'irum-planner.meta';

export function blank() {
  const T = today();
  return {
    v: 1, updatedAt: 0, name: '',
    // 매일 반복하는 일정
    routine: [
      { id: uid(), time: '07:00', title: '기상 · 물 한 잔' },
      { id: uid(), time: '19:00', title: '오늘 배운 것 30분 복습' },
      { id: uid(), time: '22:00', title: '내일 준비물 챙기고 공부 돌아보기' }
    ],
    // 날짜가 있는 일정. sync=true면 구글 캘린더에 올린다 (gid: 구글 일정 id, gcal: 올린 캘린더)
    events: [
      { id: uid(), date: addDays(T, 1), start: '15:00', end: '16:00', title: '예시 일정 — 눌러서 고쳐 보세요', memo: '', sync: false, gid: '', gcal: '', gDirty: false }
    ],
    gDeleted: [],                 // 구글 캘린더에서 지워야 할 일정 (오프라인일 때 쌓아 둠)
    todos: [
      { id: uid(), date: T, title: '플래너 둘러보기', done: false },
      { id: uid(), date: T, title: '오늘 복습할 과목 정하기', done: false }
    ],
    done: {},                     // { 날짜: { routineId: 1 } }
    dayNotes: {},                 // { 날짜: '메모' }
    pages: [{ id: uid(), title: '이번 학기 목표', body: '1. 공부:\n2. 생활:\n3. 진로:', updatedAt: Date.now() }],
    money: {
      incomes: [{ id: uid(), name: '용돈', amount: 50000 }],
      bills: [],
      paid: {},                   // { 'YYYY-MM': { billId: 1 } }
      expenses: []
    },
    shopping: [{ id: uid(), title: '내일 준비물', items: [
      { id: uid(), title: '체육복', qty: '', done: false },
      { id: uid(), title: '수행평가 보고서', qty: '1부', done: false }
    ] }],
    tt: {},                       // 수업 시간표 { '요일-교시': '과목' }
    vocab: {},                    // 외운 영어 단어 { word: 외운(복습한) 날짜 'YYYY-MM-DD' } (예전 값 1 = 오래전)
    study: {},                    // 공부 시간 { 날짜: [{ id, subj, min }] }
    timer: null,                  // 공부 타이머 { subj, start(ms), date }
    device: {},                   // 스마트 기기 사용 시간 { 날짜: { learn: 분, fun: 분 } }
    settings: { calendarId: 'primary', defaultSync: true, research: false }
  };
}

export function normalize(s) {
  const b = blank();
  if (!s || typeof s !== 'object' || s.v !== 1) return b;
  const o = { ...b, ...s };
  o.money = { ...b.money, ...(s.money || {}) };
  o.settings = { ...b.settings, ...(s.settings || {}) };
  for (const k of ['routine', 'events', 'gDeleted', 'todos', 'pages', 'shopping']) if (!Array.isArray(o[k])) o[k] = [];
  for (const k of ['incomes', 'bills', 'expenses']) if (!Array.isArray(o.money[k])) o.money[k] = [];
  for (const k of ['done', 'dayNotes', 'tt', 'vocab', 'study', 'device']) if (!o[k] || typeof o[k] !== 'object') o[k] = {};
  if (!o.timer || typeof o.timer !== 'object' || !o.timer.start) o.timer = null;
  if (!o.money.paid || typeof o.money.paid !== 'object') o.money.paid = {};
  return o;
}

const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

export let state = normalize(read(KEY));
// fileId: 드라이브 파일, remoteModified: 마지막으로 맞춘 드라이브 수정 시각, dirty: 그 뒤로 이 기기에서 고침
export const meta = { fileId: '', remoteModified: '', dirty: false, seq: 0, connected: false, ...(read(META_KEY) || {}) };

const subs = new Set();
export const onCommit = f => subs.add(f);

export function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* 저장 공간 없음 */ } }
function saveLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveMeta(); return true; }
  catch { return false; }
}

let t;
export function flushLocal() { clearTimeout(t); return saveLocal(); }

// 사용자가 무언가를 바꿀 때마다 호출
export function commit() {
  touch();
  subs.forEach(f => f());
}
// 바뀐 것으로 표시만 하고 자동 동기화는 부르지 않음 (sync.js 내부용)
export function touch() {
  state.updatedAt = Date.now();
  meta.dirty = true; meta.seq++;
  clearTimeout(t); t = setTimeout(saveLocal, 150);
}
export function replaceState(s) { state = normalize(s); flushLocal(); }

addEventListener('pagehide', flushLocal);
