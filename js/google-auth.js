// Google Identity Services 토큰 방식 로그인 + 인증된 fetch
import { GOOGLE_CLIENT_ID } from './config.js';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive.file',                    // 이 앱이 만든 파일만
  'https://www.googleapis.com/auth/calendar.events',               // 일정 읽기·쓰기
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly', // 캘린더 목록
  'https://www.googleapis.com/auth/userinfo.email'                 // 연구 참여 시 학교 계정 확인
];

export class AuthError extends Error {}
export class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

let client = null, token = null, expiry = 0;

export const configured = () => !!GOOGLE_CLIENT_ID;
export const hasToken = () => !!token && Date.now() < expiry;
export const currentToken = () => token;

function gisReady() {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function wait() {
      if (window.google?.accounts?.oauth2) return resolve();
      if (Date.now() - t0 > 10000) return reject(new Error('구글 로그인 스크립트를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'));
      setTimeout(wait, 100);
    })();
  });
}

// 반드시 버튼 클릭 같은 사용자 동작 안에서 불러야 팝업이 막히지 않는다
export async function requestToken(prompt = '') {
  await gisReady();
  const oauth2 = window.google.accounts.oauth2;
  if (!client) client = oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: SCOPES.join(' '), callback: () => {} });
  return new Promise((resolve, reject) => {
    client.callback = r => {
      if (r.error) return reject(new AuthError(r.error_description || r.error));
      if (!oauth2.hasGrantedAllScopes(r, ...SCOPES)) return reject(new AuthError('드라이브·캘린더·이메일 권한을 모두 허용해야 동기화할 수 있어요.'));
      token = r.access_token;
      expiry = Date.now() + (Number(r.expires_in) - 60) * 1000;
      resolve(token);
    };
    client.error_callback = e => reject(new AuthError(
      e.type === 'popup_closed' ? '로그인 창이 닫혔어요.' :
      e.type === 'popup_failed_to_open' ? '팝업이 차단됐어요. 브라우저에서 팝업을 허용해 주세요.' : (e.message || '로그인하지 못했어요.')));
    client.requestAccessToken({ prompt });
  });
}

export function revoke() {
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  token = null; expiry = 0;
}

export async function gfetch(url, opts = {}) {
  if (!hasToken()) throw new AuthError('구글 연결 시간이 지났어요. 다시 연결해 주세요.');
  const res = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${token}` } });
  if (res.status === 401) { token = null; throw new AuthError('구글 연결 시간이 지났어요. 다시 연결해 주세요.'); }
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).error?.message || msg; } catch { /* 본문 없음 */ }
    throw new ApiError(`구글 API 오류 (${res.status}): ${msg}`, res.status);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
