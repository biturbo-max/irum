// 오늘의 영어 단어: 날짜로 섞어 하루 동안 같은 30개를 보여 준다.
import { COMMON, ELECTIVE } from './vocab-data.js';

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
