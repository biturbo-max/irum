// 오늘의 응원: 날짜마다 다른 문구. 학사일정에 시험이 7일 안에 있으면 시험 기간 문구로.
import { MONTHS, EXAM } from './cheer-data.js';
import { schoolOn } from './school.js';
import * as U from './util.js';

const EXAM_RE = /고사|시험|평가|수능/;
export const examSoon = d => [...Array(7)].some((_, i) => schoolOn(U.addDays(d, i)).some(x => EXAM_RE.test(x.name)));

// { exam: 시험 기간인지, en: 영어 문장(없으면 ''), ko: 한국어 문장 또는 번역 }
export function cheerFor(d) {
  const exam = examSoon(d);
  const raw = exam ? EXAM[U.diffDays(`${d.slice(0, 4)}-01-01`, d) % EXAM.length] : MONTHS[+d.slice(5, 7)][+d.slice(8) - 1];
  const [a, b] = raw.split('|');
  return { exam, en: b ? a : '', ko: b || a };
}
