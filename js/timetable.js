// 수업 시간표 (2026학년도). 하루 일정에는 TT_END 까지만 수업이 보인다.
import { HOLIDAYS } from './holidays.js';
import * as U from './util.js';
import { state } from './store.js';

export const TT_YEAR = '2026학년도';
export const TT_START = '2026-03-02';
export const TT_END = '2027-02-28';

export const PERIODS = [
  ['08:30', '09:20'], ['09:30', '10:20'], ['10:30', '11:20'], ['11:30', '12:20'],
  ['13:20', '14:10'], ['14:20', '15:10'], ['15:20', '16:10']
];

// 학생이 오늘 탭에서 직접 입력한 과목: state.tt = { '요일-교시': '과목' } (월=1…금=5)
export const subjectAt = (day, p) => state.tt[`${day}-${p}`] || '';

// 그 날짜의 수업 (학년도 기간 밖이거나 공휴일이면 없음)
export function lessonsOn(d) {
  if (d < TT_START || d > TT_END || HOLIDAYS[d]) return [];
  const day = U.dow(d);
  return PERIODS.map(([start, end], i) => ({ p: i + 1, subj: subjectAt(day, i + 1), cls: '', start, end })).filter(x => x.subj);
}
