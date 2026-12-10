// 나이스 학사일정: 학년도(3월~이듬해 2월)를 한 번에 받아 메모리에 둔다.
import { NEIS_KEY, SCHOOL } from './config.js';
import { addDays } from './util.js';

const years = {};            // { 2026: 'loading' | 'error' | 'ok' }
const byDate = new Map();    // 'YYYY-MM-DD' → [{ name, start, end, grades, off }]
let onLoad = () => {};
export const onSchool = f => { onLoad = f; };

const ayOf = d => (+d.slice(5, 7) >= 3 ? +d.slice(0, 4) : +d.slice(0, 4) - 1);
const ymd = s => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;

async function load(ay) {
  years[ay] = 'loading';
  const q = new URLSearchParams({ KEY: NEIS_KEY, Type: 'json', pSize: '1000', ATPT_OFCDC_SC_CODE: SCHOOL.office, SD_SCHUL_CODE: SCHOOL.code, AA_FROM_YMD: `${ay}0301`, AA_TO_YMD: `${ay + 1}0228` });
  try {
    const j = await (await fetch('https://open.neis.go.kr/hub/SchoolSchedule?' + q)).json();
    const rows = (j.SchoolSchedule?.[1]?.row || [])
      // 매주 토요휴업일과 공휴일(플래너가 이미 보여 줌)은 빼고 학교 행사만
      .filter(r => r.EVENT_NM && r.EVENT_NM !== '토요휴업일' && r.SBTR_DD_SC_NM !== '공휴일');
    const names = {};
    for (const r of rows) (names[r.EVENT_NM] ||= new Map()).set(ymd(r.AA_YMD), r);
    // 같은 이름이 날마다 이어지면(겨울방학 등) 한 덩어리로
    for (const [name, m] of Object.entries(names)) {
      const days = [...m.keys()].sort();
      let run = [days[0]];
      const flush = () => {
        const r = m.get(run[0]);
        const g = [['1', r.ONE_GRADE_EVENT_YN], ['2', r.TW_GRADE_EVENT_YN], ['3', r.THREE_GRADE_EVENT_YN]].filter(([, y]) => y === 'Y').map(([n]) => n);
        const ev = { name, start: run[0], end: run.at(-1), grades: g.length && g.length < 3 ? g.join('·') + '학년' : '', off: r.SBTR_DD_SC_NM === '휴업일' };
        run.forEach(d => { const a = byDate.get(d) || []; if (!a.some(x => x.name === name)) byDate.set(d, [...a, ev]); });
      };
      for (const d of days.slice(1)) { if (d === addDays(run.at(-1), 1)) run.push(d); else { flush(); run = [d]; } }
      flush();
    }
    years[ay] = 'ok';
  } catch { years[ay] = 'error'; }
  onLoad();
}

// 그날 걸쳐 있는 학사일정 (불러오는 중이거나 실패면 빈 배열)
export function schoolOn(d) {
  const ay = ayOf(d);
  if (!(ay in years)) load(ay);
  return byDate.get(d) || [];
}
// 목록용: 그날 시작하는 것만 (first면 이어지는 것도)
export const schoolStarts = (d, first = false) => schoolOn(d).filter(x => first || x.start === d);
export const schoolLabel = x => x.name + (x.end !== x.start ? ` (~${+x.end.slice(5, 7)}/${+x.end.slice(8)})` : '');
