/**
 * 이룸 학습 플래너 — 연구 데이터 수집기
 * guam@guam.dge.hs.kr 계정으로 script.google.com에서 새 프로젝트를 만들어 붙여 넣고 SPREADSHEET_ID를 채운 뒤
 * (시트의 [확장 프로그램 → Apps Script]로 열었다면 SPREADSHEET_ID는 비워 둬도 됨)
 * [배포 → 새 배포 → 웹 앱], 실행 계정: 나, 액세스 권한: 모든 사용자 로 배포한다.
 *
 * 받는 것: { token, days: [{ date, opens, todoTotal, todoDone, routineTotal, routineDone, events, memoChars, ttCells,
 *                         studyMin, studySubjects, deviceLearnMin, deviceFunMin, vocabKnown }] }
 * - token(구글 로그인 토큰)으로 구글에 직접 물어 '진짜 누구인지' 확인하고, 학교 계정만 받는다. 토큰은 저장하지 않는다.
 * - 같은 학생·같은 날짜는 새 줄을 쌓지 않고 덮어쓴다.
 */
const DOMAIN = 'guam.dge.hs.kr';
// 플래너 js/config.js 의 GOOGLE_CLIENT_ID 와 같아야 한다 (다른 앱의 토큰으로 위장하는 것을 막음)
const CLIENT_ID = '327751531099-1645shao88ar2sgutdfc1sb8gmdacc49.apps.googleusercontent.com';
// 저장할 구글 시트 주소의 /d/ 와 /edit 사이 값. 시트에 붙은 스크립트면 비워 둔다.
const SPREADSHEET_ID = '';
const SHEET = 'daily';
const HEAD = ['받은 시각', '이메일', '학번', '학년', '반', '번호', '날짜', '접속', '할일 전체', '할일 완료', '루틴 전체', '루틴 완료', '일정 수', '메모 글자수', '시간표 칸수', '공부 시간(분)', '공부 과목 수', '기기 학습용(분)', '기기 여가용(분)', '외운 단어 수'];
const NUMS = ['opens', 'todoTotal', 'todoDone', 'routineTotal', 'routineDone', 'events', 'memoChars', 'ttCells', 'studyMin', 'studySubjects', 'deviceLearnMin', 'deviceFunMin', 'vocabKnown'];

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const email = whoIs(body.token);
    const days = (body.days || []).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d.date)).slice(0, 2);
    if (!days.length) return out({ ok: false, error: 'no-days' });

    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try {
      const sh = sheet();
      const last = sh.getLastRow();
      const keys = last > 1 ? sh.getRange(2, 2, last - 1, 6).getValues().map(r => r[0] + '|' + Utilities.formatDate(new Date(r[5]), 'Asia/Seoul', 'yyyy-MM-dd')) : [];
      // ponytail: 매번 전체 키를 읽는 O(n) 검색. 학생 수 × 날짜가 수만 줄을 넘으면 학생별 시트나 캐시로 바꿀 것.
      const id = parseId(email), now = new Date();
      days.forEach(d => {
        const row = [now, email, id.no, id.grade, id.cls, id.num, d.date].concat(NUMS.map(k => Math.max(0, Math.min(100000, Number(d[k]) || 0))));
        const i = keys.indexOf(email + '|' + d.date);
        if (i >= 0) sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
        else { sh.appendRow(row); keys.push(email + '|' + d.date); }
      });
    } finally { lock.releaseLock(); }
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err.message || err) });
  }
}

// 토큰 → 확인된 학교 이메일. 아니면 오류.
function whoIs(token) {
  if (!token) throw new Error('no-token');
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('bad-token');
  const t = JSON.parse(r.getContentText());
  if (t.aud !== CLIENT_ID) throw new Error('wrong-app');
  if (String(t.email_verified) !== 'true') throw new Error('unverified');
  const email = String(t.email || '').toLowerCase();
  if (!email.endsWith('@' + DOMAIN)) throw new Error('not-school-account');
  return email;
}

// 27-10101@guam.dge.hs.kr → 학번 27-10101, 1학년 01반 01번. 형식이 다르면(교사 등) 빈칸.
function parseId(email) {
  const local = email.split('@')[0];
  const m = local.match(/^(\d{2})-(\d)(\d{2})(\d{2})$/);
  return m ? { no: local, grade: +m[2], cls: +m[3], num: +m[4] } : { no: '', grade: '', cls: '', num: '' };
}

function sheet() {
  const ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(HEAD); sh.setFrozenRows(1); sh.getRange('G:G').setNumberFormat('yyyy-mm-dd'); }
  // 열이 늘어난 버전으로 바꾸면 머리글만 새로 씀 (기존 열 순서는 그대로, 새 열은 뒤에 붙음)
  else if (sh.getLastColumn() < HEAD.length) sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);
  return sh;
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// 배포 전 편집기에서 실행해 보는 자체 점검 (시트에 쓰지 않음)
function selfTest() {
  const a = parseId('27-10101@guam.dge.hs.kr');
  if (a.no !== '27-10101' || a.grade !== 1 || a.cls !== 1 || a.num !== 1) throw new Error('parseId 1 실패');
  const b = parseId('27-31207@guam.dge.hs.kr');
  if (b.grade !== 3 || b.cls !== 12 || b.num !== 7) throw new Error('parseId 2 실패');
  if (parseId('guam@guam.dge.hs.kr').no !== '') throw new Error('parseId 3 실패');
  try { whoIs('nope'); throw new Error('whoIs가 가짜 토큰을 통과시킴'); } catch (e) { if (e.message !== 'bad-token') throw e; }
  Logger.log('selfTest 통과');
}
