// 나이스 급식 식단: 한 달치를 한 번에 받아 메모리에 둔다.
import { NEIS_KEY, SCHOOL } from './config.js';

const months = {};            // { 'YYYY-MM': 'loading' | 'error' | { 'YYYY-MM-DD': [{ name, dishes, cal }] } }
let onLoad = () => {};
export const onMeal = f => { onLoad = f; };

async function load(mk) {
  months[mk] = 'loading';
  const ym = mk.replace('-', '');
  const q = new URLSearchParams({ KEY: NEIS_KEY, Type: 'json', pSize: '100', ATPT_OFCDC_SC_CODE: SCHOOL.office, SD_SCHUL_CODE: SCHOOL.code, MLSV_FROM_YMD: ym + '01', MLSV_TO_YMD: ym + '31' });
  try {
    const j = await (await fetch('https://open.neis.go.kr/hub/mealServiceDietInfo?' + q)).json();
    const rows = j.mealServiceDietInfo?.[1]?.row || [];   // 급식 없는 달은 { RESULT: INFO-200 }
    const by = {};
    for (const r of rows) {
      const d = `${r.MLSV_YMD.slice(0, 4)}-${r.MLSV_YMD.slice(4, 6)}-${r.MLSV_YMD.slice(6)}`;
      const dishes = r.DDISH_NM.split(/<br\s*\/?>/).map(s => s.trim()).filter(Boolean).map(s => {
        const m = s.match(/^(.*?)\s*\(([\d.]+)\)$/);      // '깍두기 (9)' → 이름 + 알레르기 번호
        return m ? { name: m[1], allergy: m[2] } : { name: s, allergy: '' };
      });
      (by[d] ||= []).push({ code: r.MMEAL_SC_CODE, name: r.MMEAL_SC_NM, dishes, cal: r.CAL_INFO });
    }
    Object.values(by).forEach(a => a.sort((x, y) => x.code - y.code));
    months[mk] = by;
  } catch { months[mk] = 'error'; }
  onLoad();
}

// undefined: 불러오는 중, null: 불러오기 실패, []: 급식 없음
export function mealsOn(d) {
  const mk = d.slice(0, 7);
  if (!(mk in months)) load(mk);
  const m = months[mk];
  if (m === 'loading') return undefined;
  if (m === 'error') return null;
  return m[d] || [];
}
