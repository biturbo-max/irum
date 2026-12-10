// 구글 캘린더 API 래퍼와 일정 변환
import { gfetch } from './google-auth.js';
import { addDays, addMinutes, ymd, hm, parseYmd, timeZone } from './util.js';

const API = 'https://www.googleapis.com/calendar/v3';
const enc = encodeURIComponent;
const JSON_H = { 'Content-Type': 'application/json' };

export async function listCalendars() {
  const r = await gfetch(`${API}/users/me/calendarList?minAccessRole=writer&fields=items(id,summary,primary,backgroundColor)`);
  return (r.items || []).sort((a, b) => (b.primary ? 1 : 0) - (a.primary ? 1 : 0));
}

// [from, to) 범위 일정. 반복 일정은 하나하나 펼쳐서 받는다.
export async function listEvents(calId, from, to) {
  const out = [];
  let pageToken = '';
  do {
    const p = new URLSearchParams({
      timeMin: parseYmd(from).toISOString(), timeMax: parseYmd(to).toISOString(),
      singleEvents: 'true', orderBy: 'startTime', maxResults: '250',
      fields: 'nextPageToken,items(id,summary,start,end,htmlLink,extendedProperties,status)'
    });
    if (pageToken) p.set('pageToken', pageToken);
    const r = await gfetch(`${API}/calendars/${enc(calId)}/events?${p}`);
    out.push(...(r.items || []));
    pageToken = r.nextPageToken || '';
  } while (pageToken);
  return out.filter(e => e.status !== 'cancelled');
}

// 플래너 일정 → 구글 일정 본문
export function toGoogle(ev) {
  const body = {
    summary: ev.title,
    description: ev.memo || '',
    extendedProperties: { private: { irumId: ev.id } }
  };
  if (!ev.start) {
    body.start = { date: ev.date };
    body.end = { date: addDays(ev.date, 1) };
  } else {
    const end = ev.end && ev.end > ev.start ? { date: ev.date, time: ev.end } : addMinutes(ev.date, ev.start, 60);
    body.start = { dateTime: `${ev.date}T${ev.start}:00`, timeZone };
    body.end = { dateTime: `${end.date}T${end.time}:00`, timeZone };
  }
  return body;
}

// 구글 일정 → 날짜별 표시 항목 (종일 여러 날 일정은 날마다 하나씩)
export function fromGoogle(item) {
  const base = { gid: item.id, title: item.summary || '(제목 없음)', link: item.htmlLink };
  if (item.start?.date) {
    const out = [];
    for (let d = item.start.date, i = 0; d < item.end.date && i < 62; d = addDays(d, 1), i++) out.push({ ...base, date: d, start: '', end: '' });
    return out;
  }
  if (!item.start?.dateTime) return [];
  const s = new Date(item.start.dateTime), e = new Date(item.end.dateTime);
  return [{ ...base, date: ymd(s), start: hm(s), end: ymd(e) === ymd(s) ? hm(e) : '' }];
}

export const insertEvent = (cal, ev) => gfetch(`${API}/calendars/${enc(cal)}/events`, { method: 'POST', headers: JSON_H, body: JSON.stringify(toGoogle(ev)) });
export const patchEvent = (cal, gid, ev) => gfetch(`${API}/calendars/${enc(cal)}/events/${enc(gid)}`, { method: 'PATCH', headers: JSON_H, body: JSON.stringify(toGoogle(ev)) });
export const deleteEvent = (cal, gid) => gfetch(`${API}/calendars/${enc(cal)}/events/${enc(gid)}`, { method: 'DELETE' });
