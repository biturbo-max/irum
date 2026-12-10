// 수업 시간표 (2026학년도). 하루 일정에는 TT_END 까지만 수업이 보인다.
import { HOLIDAYS } from './holidays.js';
import * as U from './util.js';

export const TT_YEAR = '2026학년도';
export const TT_START = '2026-03-02';
export const TT_END = '2027-02-28';

export const PERIODS = [
  ['08:30', '09:20'], ['09:30', '10:20'], ['10:30', '11:20'], ['11:30', '12:20'],
  ['13:20', '14:10'], ['14:20', '15:10'], ['15:20', '16:10']
];

// [요일(월=1…금=5), 교시, 과목, 비고]  예: [1, 1, '국어', '']
// 비워 두면 오늘 탭에 시간표 카드가 나오지 않는다.
export const LESSONS = [];

export const lessonAt = (day, p) => LESSONS.find(l => l[0] === day && l[1] === p);

// 그 날짜의 수업 (학년도 기간 밖이거나 공휴일이면 없음)
export function lessonsOn(d) {
  if (d < TT_START || d > TT_END || HOLIDAYS[d]) return [];
  const day = U.dow(d);
  return LESSONS.filter(l => l[0] === day).map(([, p, subj, cls]) => ({
    p, subj, cls, start: PERIODS[p - 1][0], end: PERIODS[p - 1][1]
  }));
}
