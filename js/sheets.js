// 구글 시트로 내보내기: 노트 / 하루 메모를 각각 시트 파일 하나에 저장
// 시트 API 대신 드라이브 API로 CSV를 올려 구글 시트로 변환한다 → 새 API·새 권한 없이 drive.file 범위로 동작
import { gfetch } from './google-auth.js';
import * as U from './util.js';

const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3';
const SHEET = 'application/vnd.google-apps.spreadsheet';
// 데이터 파일(app=irumPlanner)과 섞이지 않도록 다른 app 값을 쓴다
const APP = 'irumPlannerSheet';

export const KINDS = {
  notes: { name: '이룸 학습 플래너 노트', label: '노트' },
  memos: { name: '이룸 학습 플래너 하루 메모', label: '하루 메모' },
};

/* 수식으로 해석되지 않게 막고, CSV 규칙대로 감싼다 */
const cell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = ' ' + s;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = rows => '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
const stamp = t => { const d = new Date(t); return `${U.ymd(d)} ${U.hm(d)}`; };

export function rowsFor(kind, state) {
  if (kind === 'notes') {
    const pages = [...state.pages].sort((a, b) => b.updatedAt - a.updatedAt);
    return [['제목', '내용', '마지막 수정'], ...pages.map(p => [p.title || '제목 없음', p.body || '', stamp(p.updatedAt)])];
  }
  const days = Object.entries(state.dayNotes).filter(([, v]) => v.trim()).sort((a, b) => b[0].localeCompare(a[0]));
  return [['날짜', '요일', '메모'], ...days.map(([d, v]) => [d, U.WEEK[U.dow(d)], v])];
}

async function find(kind) {
  const q = encodeURIComponent(`appProperties has { key='app' and value='${APP}' } and appProperties has { key='kind' and value='${kind}' } and trashed=false`);
  const r = await gfetch(`${API}/files?q=${q}&spaces=drive&orderBy=modifiedTime desc&fields=files(id)`);
  return r.files?.[0]?.id || '';
}

function create(kind, csv) {
  const b = 'irum' + Math.random().toString(36).slice(2);
  const meta = { name: KINDS[kind].name, mimeType: SHEET, appProperties: { app: APP, kind }, description: '이룸 학습 플래너에서 "구글 시트로 저장"을 누를 때마다 새 내용으로 바뀌어요.' };
  const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${b}\r\nContent-Type: text/csv; charset=UTF-8\r\n\r\n${csv}\r\n--${b}--`;
  return gfetch(`${UP}/files?uploadType=multipart&fields=id`, {
    method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body
  });
}

const replace = (id, csv) => gfetch(`${UP}/files/${id}?uploadType=media&fields=id`, {
  method: 'PATCH', headers: { 'Content-Type': 'text/csv; charset=UTF-8' }, body: csv
});

/* 저장: 있던 시트는 내용을 통째로 바꾸고, 없으면(지웠으면) 새로 만든다 */
export async function save(kind, state, knownId) {
  const csv = toCsv(rowsFor(kind, state));
  let id = knownId;
  if (id) {
    const m = await gfetch(`${API}/files/${id}?fields=id,trashed`).catch(() => null);
    if (!m || m.trashed) id = '';
  }
  if (!id) id = await find(kind);
  const r = id ? await replace(id, csv) : await create(kind, csv);
  return r.id;
}

export const sheetUrl = id => `https://docs.google.com/spreadsheets/d/${id}/edit`;
