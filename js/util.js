// 날짜·문자열 도우미. 날짜는 항상 로컬 기준 'YYYY-MM-DD' 문자열로 다룬다.
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const today = () => ymd(new Date());
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const dow = s => parseYmd(s).getDay();                 // 일=0 … 토=6
export const weekStart = s => addDays(s, -dow(s));
export const fmtMD = s => { const d = parseYmd(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const fmtFull = s => `${fmtMD(s)} ${WEEK[dow(s)]}요일`;
export const shiftMonth = (mk, n) => ymd(new Date(+mk.slice(0, 4), +mk.slice(5, 7) - 1 + n, 1)).slice(0, 7);
export const daysInMonth = mk => new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate();
export const diffDays = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
export const minDate = (a, b) => (a < b ? a : b);
export const maxDate = (a, b) => (a > b ? a : b);
export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

// date + 'HH:MM' 에 분을 더한 결과 (자정을 넘기면 날짜도 바뀜)
export function addMinutes(date, time, mins) {
  const [h, m] = time.split(':').map(Number);
  const d = parseYmd(date); d.setHours(h, m + mins, 0, 0);
  return { date: ymd(d), time: hm(d) };
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 12);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const won = n => (Math.round(+n) || 0).toLocaleString('ko-KR') + '원';
export const num = v => Number(String(v).replace(/[^\d]/g, '')) || 0;
export const sum = (arr, f = 'amount') => arr.reduce((t, o) => t + (+o[f] || 0), 0);
export const relDay = d => { const n = diffDays(today(), d); return n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : n > 0 ? `${n}일 후` : `${-n}일 전`; };
