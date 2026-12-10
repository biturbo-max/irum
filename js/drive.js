// 구글 드라이브: 플래너 데이터를 JSON 파일 하나로 보관 (drive.file 권한 → 이 앱이 만든 파일만 접근)
import { gfetch } from './google-auth.js';

const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3';
const NAME = '이룸 학습 플래너 데이터.json';
const APP = 'irumPlanner';

export async function findFile() {
  const q = encodeURIComponent(`appProperties has { key='app' and value='${APP}' } and trashed=false`);
  const r = await gfetch(`${API}/files?q=${q}&spaces=drive&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime)`);
  return r.files?.[0] || null;
}

export const getMeta = id => gfetch(`${API}/files/${id}?fields=id,modifiedTime,trashed`);
export const download = id => gfetch(`${API}/files/${id}?alt=media`);

export function create(data) {
  const boundary = 'irum' + Math.random().toString(36).slice(2);
  const meta = { name: NAME, mimeType: 'application/json', appProperties: { app: APP }, description: '이룸 학습 플래너가 자동으로 저장하는 파일이에요. 지우면 동기화 기록이 사라져요.' };
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(data)}\r\n--${boundary}--`;
  return gfetch(`${UP}/files?uploadType=multipart&fields=id,modifiedTime`, {
    method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body
  });
}

export const update = (id, data) => gfetch(`${UP}/files/${id}?uploadType=media&fields=id,modifiedTime`, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(data)
});

export const fileUrl = id => `https://drive.google.com/file/d/${id}/view`;
