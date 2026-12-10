// 연구 참여: 학생이 켠 경우에만, 하루 요약 숫자(내용 아님)를 학교 Apps Script로 보낸다.
import { RESEARCH_URL } from './config.js';
import { state, meta, onCommit, saveMeta } from './store.js';
import * as auth from './google-auth.js';
import * as U from './util.js';

export const ready = () => !!RESEARCH_URL;
export const on = () => ready() && !!state.settings.research;

// 하루 요약. 메모·할 일·일정의 '내용'은 절대 넣지 않는다.
export function summary(d) {
  const todos = state.todos.filter(t => t.date === d);
  const done = state.done[d] || {};
  return {
    date: d,
    opens: usage[d] || 0,
    todoTotal: todos.length, todoDone: todos.filter(t => t.done).length,
    routineTotal: state.routine.length, routineDone: state.routine.filter(r => done[r.id]).length,
    events: state.events.filter(e => e.date === d).length,
    memoChars: (state.dayNotes[d] || '').length,
    ttCells: Object.keys(state.tt).length,
    studyMin: (state.study[d] || []).reduce((t, x) => t + x.min, 0),
    studySubjects: new Set((state.study[d] || []).map(x => x.subj)).size,
    deviceLearnMin: state.device[d]?.learn || 0,
    deviceFunMin: state.device[d]?.fun || 0,
    vocabKnown: Object.keys(state.vocab).length
  };
}

let t;
export async function send() {
  clearTimeout(t);
  if (!on() || !auth.hasToken()) return;
  const T = U.today();
  const days = [U.addDays(T, -1), T].map(summary);   // 어제 것까지 보내 밤늦게 고친 기록도 반영
  try {
    // text/plain 이라 브라우저가 사전 요청(preflight)을 보내지 않는다 (Apps Script는 preflight를 못 받음)
    const r = await fetch(RESEARCH_URL, { method: 'POST', body: JSON.stringify({ token: auth.currentToken(), days }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
    const j = await r.json();
    if (j.ok) { meta.researchSent = Date.now(); saveMeta(); }
    else console.warn('연구 데이터 전송 거부:', j.error);
  } catch (err) { console.warn('연구 데이터 전송 실패', err); }
}

// 고칠 때마다 보내지 않고, 마지막으로 고친 뒤 30초 지나서 한 번
onCommit(() => { if (on()) { clearTimeout(t); t = setTimeout(send, 30000); } });
addEventListener('visibilitychange', () => { if (document.hidden && t) send(); });

// 접속 횟수: 동기화 데이터에 넣으면 열 때마다 '고침'으로 잡혀 드라이브 충돌 창이 잦아지므로 이 기기에만 따로 센다.
// ponytail: 기기별 횟수라 휴대폰+PC를 같이 쓰면 마지막에 보낸 기기 값만 남음. 합계가 필요하면 Apps Script에서 기기별로 저장.
const UKEY = 'irum-planner.usage';
let usage = {};
try { usage = JSON.parse(localStorage.getItem(UKEY)) || {}; } catch { /* 없음 */ }
export function countOpen() {
  const T = U.today();
  usage[T] = (usage[T] || 0) + 1;
  for (const k of Object.keys(usage)) if (k < U.addDays(T, -7)) delete usage[k];   // 일주일치만 보관
  try { localStorage.setItem(UKEY, JSON.stringify(usage)); } catch { /* 저장 공간 없음 */ }
}
