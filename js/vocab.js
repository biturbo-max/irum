// 오늘의 영어 단어: 날짜로 섞어 하루 동안 같은 30개를 보여 준다.
import { COMMON, ELECTIVE } from './vocab-data.js';
import KO_C from './vocab-ko-c.js';
import KO_E from './vocab-ko-e.js';

export const SIZE = 30;
export const SUBJECT = { c: '공통영어 1·2', e: '일반·진로·융합 선택' };
export const ALL = [...COMMON.map(w => [w, 'c']), ...ELECTIVE.map(w => [w, 'e'])];
export const COUNT = { all: ALL.length, c: COMMON.length, e: ELECTIVE.length };

// 문자열 → 같은 값이면 늘 같은 난수열 (mulberry32)
function rng(seedStr) {
  let a = [...seedStr].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 1779033703);
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 아직 안 외운 단어 중에서 30개. 같은 (날짜, 필터, 회차)면 같은 결과.
export function pick(date, filter, round, known) {
  const pool = ALL.filter(([w, k]) => (filter === 'all' || filter === k) && !known[w]);
  const r = rng(`${date}|${filter}|${round}`);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, SIZE);
}

// 단어 → 한국어 뜻
export const KO = Object.fromEntries((KO_C + '\n' + KO_E).split('\n').map(l => l.split('=')));

// 외운 날짜 (예전 기록의 값 1은 아주 오래전으로)
const when = v => (typeof v === 'string' ? v : '2000-01-01');

// 복습: 외운 단어 중 마지막으로 외운(복습한) 지 오래된 것부터 30개. 같은 날짜끼리는 섞는다.
export function pickReview(date, round, known) {
  const r = rng(`review|${date}|${round}`);
  const list = ALL.filter(([w]) => known[w]).map(x => [...x, when(known[x[0]]), r()]);
  list.sort((a, b) => (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : a[3] - b[3]));
  return list.slice(round * SIZE % Math.max(list.length, 1)).concat(list).slice(0, Math.min(SIZE, list.length)).map(([w, k]) => [w, k]);
}
