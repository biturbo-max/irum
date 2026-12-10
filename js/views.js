// 화면 그리기. 모든 사용자 입력은 esc()로 감싼다.
import { state, meta } from './store.js';
import { ui } from './ui.js';
import { status, isLive } from './sync.js';
import { HOLIDAYS } from './holidays.js';
import { TT_YEAR, PERIODS, subjectAt, lessonsOn } from './timetable.js';
import * as U from './util.js';
import { mealsOn } from './meal.js';
import * as V from './vocab.js';
import { schoolOn, schoolStarts, schoolLabel } from './school.js';
import { cheerFor } from './cheer.js';
import { artFor } from './art.js';
import { SCHOOL } from './config.js';

const e = U.esc;

export const TABS = [['today', '오늘'], ['vocab', '오늘의 영어 단어'], ['upcoming', '다가오는 일정'], ['calendar', '캘린더'], ['notes', '노트'], ['money', '용돈'], ['shopping', '준비물']];

export const CATS = [['식비', '#C2653F'], ['주거', '#7A5C45'], ['교통', '#6E8B5E'], ['통신·구독', '#D8A23E'], ['카드·대출', '#8E6C8A'], ['쇼핑', '#D98E73'], ['여가', '#5F8A8B'], ['의료·건강', '#9DAF7E'], ['기타', '#B8A894']];
export const catColor = c => (CATS.find(x => x[0] === c) || CATS[CATS.length - 1])[1];
const catSelect = (name = 'cat', sel = '식비') => `<select name="${name}" aria-label="분류">${CATS.map(([c]) => `<option ${c === sel ? 'selected' : ''}>${c}</option>`).join('')}</select>`;

/* ---------- 작은 조각 ---------- */
const ck = (on, act, attrs, label = '완료') => `<button type="button" class="ck ${on ? 'on' : ''}" data-act="${act}" ${attrs} aria-pressed="${on}" aria-label="${label}"></button>`;
const xb = (act, attrs, label = '삭제') => `<button type="button" class="x" data-act="${act}" ${attrs} aria-label="${label}">×</button>`;
const timeLabel = (s, t) => (s ? (t ? `${s}–${t}` : s) : '종일');
const empty = msg => `<p class="empty">${msg}</p>`;
const dayNum = d => U.parseYmd(d).getDate();
const dayClass = d => (HOLIDAYS[d] || U.dow(d) === 0 ? 'sun' : U.dow(d) === 6 ? 'sat' : '');
const gTag = ev => ev.sync ? `<span class="tag g" title="${ev.gid ? '구글 캘린더에 올라감' : '구글에 연결하면 캘린더에 올라가요'}">${ev.gid ? '구글 ✓' : '구글 대기'}</span>` : '';

export function eventsOn(d) {
  const mine = state.events.filter(x => x.date === d).map(x => ({ src: 'me', ...x }));
  const g = (status.gByDate.get(d) || []).map(x => ({ src: 'g', ...x }));
  return [...mine, ...g].sort((a, b) => (a.start || '').localeCompare(b.start || ''));
}

export function billsOn(d) {
  const mk = d.slice(0, 7), dim = U.daysInMonth(mk), day = dayNum(d);
  return state.money.bills.filter(b => Math.min(b.due, dim) === day);
}

function upcoming(n) {
  const T = U.today(), out = [];
  for (let i = 0; i < n; i++) {
    const d = U.addDays(T, i), items = [];
    if (HOLIDAYS[d]) items.push({ type: 'hol', title: HOLIDAYS[d] });
    schoolStarts(d, i === 0).forEach(x => items.push({ type: 'sch', title: schoolLabel(x), grades: x.grades }));
    eventsOn(d).forEach(x => items.push({ ...x, type: x.src }));
    const paid = state.money.paid[d.slice(0, 7)] || {};
    billsOn(d).forEach(b => items.push({ type: 'bill', title: `${b.name} 납부`, amount: b.amount, paid: !!paid[b.id] }));
    if (i > 0) state.todos.filter(t => t.date === d && !t.done).forEach(t => items.push({ type: 'todo', title: t.title }));
    if (items.length) out.push([d, items]);
  }
  return out;
}

function upItem(x) {
  if (x.type === 'hol') return `<li class="up hol"><span class="mark"></span><span class="up-t">${e(x.title)}</span><span class="tag hol">공휴일</span></li>`;
  if (x.type === 'sch') return `<li class="up sch"><span class="mark"></span><span class="up-t">${e(x.title)}${x.grades ? ` <small>${x.grades}</small>` : ''}</span><span class="tag sch">학사</span></li>`;
  if (x.type === 'bill') return `<li class="up bill ${x.paid ? 'done' : ''}"><span class="mark"></span><span class="up-t">${e(x.title)}</span><span class="amt">${U.won(x.amount)}</span></li>`;
  if (x.type === 'todo') return `<li class="up todo"><span class="mark"></span><span class="up-t">${e(x.title)}</span><span class="tag">할 일</span></li>`;
  if (x.type === 'g') return `<li class="up g"><span class="mark"></span><span class="tm">${timeLabel(x.start, x.end)}</span><a class="up-t" href="${e(x.link)}" target="_blank" rel="noopener">${e(x.title)}</a><span class="tag g">구글</span></li>`;
  return `<li class="up me"><span class="mark"></span><span class="tm">${timeLabel(x.start, x.end)}</span><button class="up-t linkish" data-act="edit-event" data-id="${x.id}">${e(x.title)}</button>${gTag(x)}</li>`;
}

const googleHint = () => (!meta.connected
  ? `<p class="hint-line">설정에서 구글 계정을 연결하면 구글 캘린더 일정도 함께 보여요.</p>`
  : !isLive() ? `<p class="hint-line"><button class="linkish" data-act="connect">구글 다시 연결</button>하면 구글 캘린더 일정이 함께 보여요.</p>` : '');

/* ---------- 오늘 ---------- */
function vToday() {
  const d = ui.date, T = U.today(), isT = d === T;
  const dn = state.done[d] || {};
  const routine = [...state.routine].sort((a, b) => a.time.localeCompare(b.time));
  const todos = state.todos.filter(t => t.date === d);
  const overdue = isT ? state.todos.filter(t => t.date < T && !t.done) : [];
  const total = routine.length + todos.length;
  const fin = routine.filter(r => dn[r.id]).length + todos.filter(t => t.done).length;
  const pct = total ? Math.round(fin / total * 100) : 0;
  const hr = new Date().getHours();
  const greet = !isT ? `${U.relDay(d)}의 페이지` : hr < 6 ? '고요한 새벽이에요' : hr < 12 ? '좋은 아침이에요' : hr < 18 ? '좋은 오후예요' : '오늘도 수고했어요';

  const tl = [
    ...routine.map(r => ({ k: 'r', t: r.time, o: r })),
    ...eventsOn(d).map(x => ({ k: x.src, t: x.start || '', o: x })),
    ...lessonsOn(d).map(x => ({ k: 'cls', t: x.start, o: x }))
  ].sort((a, b) => a.t.localeCompare(b.t));
  const tlRow = ({ k, o }) => {
    if (k === 'r') { const on = !!dn[o.id]; return `<li class="tl ${on ? 'done' : ''}">${ck(on, 'toggle-routine', `data-id="${o.id}" data-d="${d}"`)}<span class="tm">${e(o.time)}</span><span class="tt">${e(o.title)}</span><span class="tag">매일</span>${xb('del-routine', `data-id="${o.id}"`, '매일 일정 삭제')}</li>`; }
    if (k === 'cls') return `<li class="tl cls"><span class="pin"></span><span class="tm">${o.start}–${o.end}</span><span class="tt">${o.p}교시 ${e(o.subj)}${o.cls ? ` <small>${e(o.cls)}</small>` : ''}</span><span class="tag cls">수업</span></li>`;
    if (k === 'g') return `<li class="tl g"><span class="pin"></span><span class="tm">${timeLabel(o.start, o.end)}</span><a class="tt" href="${e(o.link)}" target="_blank" rel="noopener">${e(o.title)}</a><span class="tag g">구글</span></li>`;
    return `<li class="tl me"><span class="pin"></span><span class="tm">${timeLabel(o.start, o.end)}</span><button class="tt linkish" data-act="edit-event" data-id="${o.id}">${e(o.title)}</button>${gTag(o)}</li>`;
  };

  const ws = U.weekStart(d);
  const week = [...Array(7)].map((_, i) => {
    const dd = U.addDays(ws, i), has = eventsOn(dd).length || HOLIDAYS[dd] || schoolStarts(dd).length;
    return `<button class="wd ${dd === d ? 'sel' : ''} ${dd === T ? 'now' : ''}" data-act="day" data-d="${dd}" aria-label="${U.fmtFull(dd)}" ${dd === d ? 'aria-current="date"' : ''}>
      <span class="w ${dayClass(dd)}">${U.WEEK[i]}</span><span class="n">${dayNum(dd)}</span><i class="${has ? 'on' : ''}"></i></button>`;
  }).join('');

  const todoRow = t => `<li class="row ${t.done ? 'done' : ''}">${ck(t.done, 'toggle-todo', `data-id="${t.id}"`)}<span class="tt">${e(t.title)}</span>${xb('del-todo', `data-id="${t.id}"`)}</li>`;
  const up = upcoming(8).filter(([dd]) => dd !== d).slice(0, 4);

  return `
  <section class="hero card">
    <div class="hero-date">
      <span class="stamp">${U.parseYmd(d).getMonth() + 1}.${dayNum(d)}</span>
      <div><p class="eyebrow">${U.fmtFull(d)}${HOLIDAYS[d] ? ` · <span class="sun">${e(HOLIDAYS[d])}</span>` : ''}${schoolOn(d).map(x => ` · <span class="sch-t">${e(x.name)}</span>`).join('')}</p>
      <h1>${greet}${state.name && isT ? `, <span class="name">${e(state.name)}</span>님` : ''}</h1>${cheerLine(d)}</div>
    </div>
    ${heroArt(d)}
    <div class="hero-prog" style="--p:${pct}">
      <div class="ring"><b>${pct}<small>%</small></b></div>
      <p>${fin} / ${total} 완료</p>
    </div>
  </section>

  <div class="weekbar">
    <button class="nav" data-act="week" data-n="-1" aria-label="지난주">‹</button>
    <div class="week">${week}</div>
    <button class="nav" data-act="week" data-n="1" aria-label="다음 주">›</button>
    ${!isT ? '<button class="pill" data-act="to-today">오늘로</button>' : ''}
  </div>

  <div class="grid">
    <div class="col">
    ${timetable(d)}
    <section class="card tape">
      <div class="ch"><h2>하루 일정</h2><button class="pill" data-act="new-event" data-d="${d}">+ 자세히 추가</button></div>
      <ul class="timeline">${tl.map(tlRow).join('') || `<li>${empty('아직 일정이 없어요.')}</li>`}</ul>
      <form class="add" data-form="today-item">
        <input type="time" name="time" aria-label="시간">
        <input name="title" placeholder="일정 추가" required maxlength="80" aria-label="일정 이름">
        <label class="opt"><input type="checkbox" name="repeat"> 매일</label>
        <button class="btn">추가</button>
      </form>
      ${googleHint()}
    </section>
    ${studyCard(d)}
    ${deviceCard(d)}
      <section class="card">
        <div class="ch"><h2>할 일</h2><span class="cnt">${todos.filter(t => t.done).length}/${todos.length}</span></div>
        <ul class="list">${todos.map(todoRow).join('') || `<li>${empty('오늘 꼭 할 일을 적어 보세요.')}</li>`}</ul>
        <form class="add" data-form="todo"><input name="title" placeholder="할 일 추가" required maxlength="80" aria-label="할 일"><button class="btn">추가</button></form>
        ${overdue.length ? `<div class="sub-h">밀린 할 일</div><ul class="list">${overdue.map(t => `<li class="row late"><span class="when">${U.fmtMD(t.date)}</span><span class="tt">${e(t.title)}</span><button class="pill sm" data-act="todo-today" data-id="${t.id}">오늘로</button>${xb('del-todo', `data-id="${t.id}"`)}</li>`).join('')}</ul>` : ''}
      </section>
      <section class="card">
        <div class="ch"><h2>다가오는 일정</h2><a class="pill" href="#upcoming">모두 보기</a></div>
        ${up.length ? up.map(([dd, items]) => `<div class="up-mini"><b class="${dayClass(dd)}">${U.fmtMD(dd)} <small>${U.relDay(dd)}</small></b><ul>${items.slice(0, 3).map(upItem).join('')}</ul></div>`).join('') : empty('일주일 안에 잡힌 일정이 없어요.')}
      </section>
    </div>

    <div class="col">
      ${vocabCard()}
    </div>

    <div class="col col-wide">
    ${riroBanner()}
    ${mealCard(d)}
    <section class="card memo">
      <div class="ch"><h2>${U.fmtMD(d)}의 메모</h2></div>
      <textarea class="lined" data-input="day-note" placeholder="오늘 배운 것, 어려웠던 것, 내일 할 것" aria-label="하루 메모">${e(state.dayNotes[d] || '')}</textarea>
    </section>
    ${miniMonth()}
    </div>
  </div>`;
}

/* ---------- 공부 시간 기록 ---------- */
export const hm = min => (min >= 60 ? `${Math.floor(min / 60)}시간 ${min % 60 ? `${min % 60}분` : ''}` : `${min}분`).trim();
export const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const SUBJECTS = ['국어', '수학', '영어', '한국사', '통합사회', '통합과학', '과학탐구실험', '정보', '제2외국어', '독서', '기타'];
const studyMin = d => (state.study[d] || []).reduce((t, x) => t + x.min, 0);
function studyCard(d) {
  const recs = state.study[d] || [], total = studyMin(d), T = state.timer;
  const by = {}; recs.forEach(x => { by[x.subj] = (by[x.subj] || 0) + x.min; });
  const subs = [...new Set([...Object.values(state.tt), ...SUBJECTS])].filter(Boolean);
  const week = [...Array(7)].map((_, i) => U.addDays(d, i - 6)), wmax = Math.max(60, ...week.map(studyMin));
  return `<section class="card study">
      <div class="ch"><h2>공부 시간</h2><span class="cnt">${U.fmtMD(d)} · <b>${hm(total)}</b></span></div>
      ${T ? `<div class="timer on"><span class="t-subj">${e(T.subj)}</span><b id="timerClock" class="t-clock">${clock(Date.now() - T.start)}</b>
          <button class="btn" data-act="study-stop">■ 멈추고 기록</button><button class="linkish" data-act="study-cancel">취소</button></div>`
        : `<div class="timer"><input id="studySubj" list="subjList" placeholder="과목 (예: 수학)" maxlength="12" aria-label="공부할 과목"><datalist id="subjList">${subs.map(s => `<option value="${e(s)}">`).join('')}</datalist>
          <button class="btn" data-act="study-start">▶ 타이머 시작</button></div>`}
      <ul class="list">${recs.map(x => `<li class="row"><span class="tt">${e(x.subj)}</span><span class="amt">${hm(x.min)}</span>${xb('del-study', `data-id="${x.id}"`)}</li>`).join('') || `<li>${empty('타이머를 켜거나 아래에 직접 적어 보세요.')}</li>`}</ul>
      <form class="add" data-form="study"><input name="subj" list="subjList" placeholder="과목" required maxlength="12" aria-label="과목"><input name="min" type="number" min="1" max="720" placeholder="분" required class="w-day" aria-label="공부한 시간(분)"><button class="btn">추가</button></form>
      ${Object.keys(by).length > 1 ? `<div class="sbar" aria-label="과목별 비율">${Object.entries(by).map(([s, m], i) => `<i style="flex:${m};--h:${(i * 47) % 360}" title="${e(s)} ${hm(m)}"></i>`).join('')}</div>` : ''}
      <div class="week" aria-label="최근 7일 공부 시간">${week.map(w => `<div class="wk ${w === d ? 'on' : ''}"><span style="height:${Math.round(studyMin(w) / wmax * 100)}%"></span><small>${U.WEEK[U.dow(w)]}</small></div>`).join('')}</div>
      <p class="hint-line">최근 7일 ${hm(week.reduce((t, w) => t + studyMin(w), 0))}</p>
    </section>`;
}

/* ---------- 스마트 기기 사용 시간 기록 ---------- */
function deviceCard(d) {
  const v = { learn: 0, fun: 0, ...(state.device[d] || {}) }, total = v.learn + v.fun;
  const row = (k, icon, name, ex) => `<div class="dev-row ${k}"><div class="dev-name"><b>${icon} ${name}</b><small>${ex}</small></div>
      <div class="dev-ctl"><button class="pill sm" data-act="dev-add" data-k="${k}" data-n="-10" aria-label="${name} 10분 빼기">−10</button>
      <input type="number" min="0" max="1440" value="${v[k] || ''}" placeholder="0" data-input="dev" data-k="${k}" aria-label="${name} 사용 시간(분)"><span>분</span>
      <button class="pill sm" data-act="dev-add" data-k="${k}" data-n="10">+10</button><button class="pill sm" data-act="dev-add" data-k="${k}" data-n="30">+30</button></div></div>`;
  return `<section class="card device">
      <div class="ch"><h2>스마트 기기 사용 시간</h2><span class="cnt">${U.fmtMD(d)} · <b>${hm(total)}</b></span></div>
      ${row('learn', '📚', '학습용', '인강·검색·학습 앱')}
      ${row('fun', '🎮', '여가용', 'SNS·게임·영상')}
      ${total ? `<div class="dbar"><i class="learn" style="flex:${v.learn}"></i><i class="fun" style="flex:${v.fun}"></i></div><p class="hint-line">학습용 ${Math.round(v.learn / total * 100)}% · 여가용 ${Math.round(v.fun / total * 100)}%</p>` : ''}
      <p class="hint-line">휴대폰 설정의 <b>스크린 타임 / 디지털 웰빙</b>에서 본 시간을 적으면 더 정확해요.</p>
    </section>`;
}

/* ---------- 오늘 탭의 영어 단어 30 (공부 / 복습) ---------- */
function vocabCard() {
  const T = U.today(), f = ui.vocabFilter, known = state.vocab, rev = ui.vocabMode === 'review';
  const nKnown = Object.keys(known).length;
  const key = rev ? `R|${T}|${ui.vocabRound}` : `${T}|${f}|${ui.vocabRound}`;
  if (ui.vocabKey !== key) { ui.vocabSet = rev ? V.pickReview(T, ui.vocabRound, known) : V.pick(T, f, ui.vocabRound, known); ui.vocabKey = key; ui.vocabShow = {}; }   // 표시를 바꿔도 지금 30개는 그대로
  const set = ui.vocabSet, show = ui.vocabShow || {};
  const done = rev ? set.filter(([w]) => show[w] === 'ok' || show[w] === 'again').length : set.filter(([w]) => known[w]).length;
  const knownIn = k => Object.keys(known).filter(w => k === 'all' || V.ALL.some(([x, c]) => x === w && c === k)).length;
  const F = [['all', '전체'], ['c', '공통'], ['e', '선택']];
  const tile = ([w, k]) => {
    const hidden = rev ? !show[w] : ui.vocabHide, mark = rev ? show[w] : known[w] ? 'on' : '';
    const meaning = `<span class="vko ${hidden ? 'hide' : ''}">${e(V.KO[w] || '')}</span>`;
    return `<li class="vword ${k} ${mark === 'on' || mark === 'ok' ? 'on' : ''} ${mark === 'again' ? 'again' : ''}">
      <button type="button" class="vbtn" data-act="${rev ? 'vocab-reveal' : 'vocab-known'}" data-w="${e(w)}" aria-label="${rev ? `${e(w)} 뜻 보기` : `${e(w)} 외움 표시`}"><b>${e(w)}</b>${meaning}<small class="vtag">${V.SUBJECT[k]}</small></button>
      ${rev && show[w] === 'shown' ? `<span class="vrev"><button class="pill sm" data-act="vocab-ok" data-w="${e(w)}">✓ 기억나요</button><button class="pill sm" data-act="vocab-again" data-w="${e(w)}">↺ 다시</button></span>` : ''}
      <a class="vdict" href="https://en.dict.naver.com/#/search?query=${encodeURIComponent(w)}" target="_blank" rel="noopener" aria-label="${e(w)} 사전에서 보기">사전</a>
    </li>`;
  };
  return `<section class="card vocab">
      <div class="ch"><h2>오늘의 영어 단어</h2><span class="cnt">${done}/${set.length}</span></div>
      <div class="chips vmode" role="group" aria-label="공부·복습"><button class="chip ${rev ? '' : 'on'}" data-act="vocab-mode" data-m="learn" aria-pressed="${!rev}">📖 오늘의 30</button><button class="chip ${rev ? 'on' : ''}" data-act="vocab-mode" data-m="review" aria-pressed="${rev}">🔁 복습 ${nKnown}</button></div>
      <div class="vocab-bar">
        ${rev ? '<span class="hint-line">외운 지 오래된 단어부터 나와요. 단어를 눌러 뜻을 확인하세요.</span>'
          : `<div class="chips" role="group" aria-label="과목 고르기">${F.map(([k, n]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="vocab-filter" data-f="${k}" aria-pressed="${f === k}">${n}</button>`).join('')}<button class="chip ${ui.vocabHide ? 'on' : ''}" data-act="vocab-hide" aria-pressed="${!!ui.vocabHide}">뜻 가리기</button></div>`}
        <button class="pill sm" data-act="vocab-next">↻ 다른 30개</button>
      </div>
      ${set.length ? `<ul class="vgrid">${set.map(tile).join('')}</ul>` : empty(rev ? '아직 외운 단어가 없어요. 오늘의 30에서 단어를 눌러 외움으로 표시해 보세요.' : '이 과목 단어를 모두 외웠어요! 🎉')}
      <p class="hint-line">${rev ? '<b>✓ 기억나요</b>는 뒤로 미루고, <b>↺ 다시</b>는 외울 단어로 돌려보내요.' : '단어를 누르면 <b>외움</b>으로 표시돼요. 외운 단어는 <b>복습</b>에서 다시 만나요.'} · 외운 단어 ${knownIn(rev ? 'all' : f)} / ${V.COUNT[rev ? 'all' : f]}</p>
    </section>`;
}

/* ---------- 영어 단어 탭 ---------- */
function vVocab() {
  return `
  <div class="page-head"><div><p class="eyebrow">2022 개정 교육과정 기본 어휘 · 고등학교</p><h1>오늘의 영어 단어</h1></div></div>
  <div class="vocab-page">${vocabCard()}</div>`;
}

/* ---------- 오늘 탭 오른쪽: 구암 리로스쿨 배너 ---------- */
function riroBanner() {
  return `<a class="riro" href="https://guam.riroschool.kr" target="_blank" rel="noopener" aria-label="구암 리로스쿨 새 창으로 열기">
      <span class="riro-mark" aria-hidden="true">리로<br>스쿨</span>
      <span class="riro-txt"><small>가정통신문 · 교내활동 공지 · 진로진학</small><b>구암 리로스쿨</b><em>guam.riroschool.kr</em></span>
      <span class="riro-go" aria-hidden="true">↗</span>
    </a>`;
}

/* ---------- 오늘 탭의 급식 ---------- */
function mealCard(d) {
  const m = mealsOn(d);
  const body = m === undefined ? empty('급식 메뉴를 불러오는 중…')
    : m === null ? empty('급식 메뉴를 불러오지 못했어요. 잠시 뒤 다시 열어 보세요.')
    : !m.length ? empty('이날은 급식이 없어요.')
    : m.map(x => `<div class="meal"><div class="sub-h">${e(x.name)} <small>${e(x.cal)}</small></div>
        <ul>${x.dishes.map(s => `<li>${e(s.name)}${s.allergy ? ` <small title="알레르기 유발 식품 번호">${e(s.allergy)}</small>` : ''}</li>`).join('')}</ul></div>`).join('');
  return `<section class="card meals">
      <div class="ch"><h2>${d === U.today() ? '오늘의' : U.fmtMD(d) + '의'} 학교급식</h2><span class="cnt">${e(SCHOOL.name)}</span></div>
      ${body}
    </section>`;
}

/* ---------- 오늘 카드 일러스트 (계절·명절·기념일·학사일정) ---------- */
function heroArt(d) {
  const a = artFor(d);
  return `<figure class="hero-art">${a.svg}<figcaption>${a.label}</figcaption></figure>`;
}

/* ---------- 오늘의 응원 (히어로 카드) ---------- */
function cheerLine(d) {
  const c = cheerFor(d);
  return `<p class="cheer" lang="${c.en ? 'en' : 'ko'}">${c.exam ? '<span class="cheer-tag">시험 기간 응원</span>' : ''}${c.en
    ? `<span class="cheer-en">${e(c.en)}</span><span class="cheer-ko" lang="ko">${e(c.ko)}</span>`
    : `<span class="cheer-main">${e(c.ko)}</span>`}</p>`;
}

/* ---------- 오늘 탭의 수업 시간표 ---------- */
function timetable(d) {
  const edit = ui.ttEdit, blank = !Object.keys(state.tt).length;
  const today = U.dow(d), hasClass = lessonsOn(d).length > 0;
  const head = ['월', '화', '수', '목', '금'].map((w, i) => `<th scope="col" class="${hasClass && today === i + 1 ? 'now' : ''}">${w}</th>`).join('');
  const rows = PERIODS.map(([s, t], i) => `<tr><th scope="row"><b>${i + 1}</b><small>${s}</small></th>${[1, 2, 3, 4, 5].map(day => {
    const s = subjectAt(day, i + 1), cls = [hasClass && day === today && 'now', s && 'has'].filter(Boolean).join(' ');
    if (edit) return `<td class="${cls}"><input data-input="tt" data-k="${day}-${i + 1}" value="${e(s)}" maxlength="8" aria-label="${'월화수목금'[day - 1]}요일 ${i + 1}교시 과목"></td>`;
    return `<td class="${cls}">${s ? `<span>${e(s)}</span>` : ''}</td>`;
  }).join('')}</tr>`).join('');
  return `<section class="card ttable">
      <div class="ch"><h2>수업 시간표</h2><span class="cnt">${TT_YEAR}</span><button class="pill" data-act="tt-edit">${edit ? '다 됐어요' : '✏️ 고치기'}</button></div>
      ${edit ? '<p class="hint">칸을 눌러 과목을 적으세요. 비우면 그 시간은 지워져요.</p>' : blank ? '<p class="hint"><b>✏️ 고치기</b>를 눌러 내 시간표를 채워 보세요. 하루 일정에도 수업이 보여요.</p>' : ''}
      <table><thead><tr><th scope="col"><span class="sr">교시</span></th>${head}</tr></thead><tbody>${rows}</tbody></table>
    </section>`;
}

/* ---------- 오늘 탭의 월간 달력 ---------- */
function miniMonth() {
  const mk = ui.cal, [y, m] = mk.split('-').map(Number), first = `${mk}-01`, T = U.today();
  const start = U.weekStart(first), weeks = Math.ceil((U.dow(first) + U.daysInMonth(mk)) / 7);
  const cells = [...Array(weeks * 7)].map((_, i) => {
    const d = U.addDays(start, i), evs = eventsOn(d), bills = billsOn(d);
    const cls = [d.slice(0, 7) !== mk && 'out', d === T && 'today', d === ui.date && 'sel'].filter(Boolean).join(' ');
    return `<button class="mcell ${cls}" data-act="day" data-d="${d}" aria-label="${U.fmtFull(d)}${HOLIDAYS[d] ? ` ${e(HOLIDAYS[d])}` : ''}${evs.length ? `, 일정 ${evs.length}개` : ''}">
      <span class="n ${dayClass(d)}">${dayNum(d)}</span>
      <span class="dots">${schoolOn(d).length ? '<i class="sch"></i>' : ''}${evs.slice(0, 3).map(x => `<i class="${x.src}"></i>`).join('')}${bills.length ? '<i class="bill"></i>' : ''}</span>
    </button>`;
  }).join('');
  // 이달 일정 목록 (공휴일·학사일정·내 일정·구글 일정·납부일)
  const list = [];
  for (let d = first; d.startsWith(mk); d = U.addDays(d, 1)) {
    if (HOLIDAYS[d]) list.push({ d, type: 'hol', title: HOLIDAYS[d] });
    schoolStarts(d, d === first).forEach(x => list.push({ d, type: 'sch', title: schoolLabel(x) }));
    eventsOn(d).forEach(x => list.push({ d, ...x, type: x.src }));
    billsOn(d).forEach(b => list.push({ d, type: 'bill', title: `${b.name} 납부`, amount: b.amount, paid: !!(state.money.paid[mk] || {})[b.id] }));
  }
  const MAX = 8;
  return `
  <section class="card month-card">
    <div class="ch">
      <button class="nav sm" data-act="cal-month" data-n="-1" aria-label="이전 달">‹</button>
      <h2>${y}년 <span class="hand">${m}월</span></h2>
      <button class="nav sm" data-act="cal-month" data-n="1" aria-label="다음 달">›</button>
      <span class="cnt">일정 ${list.filter(x => x.type === 'me' || x.type === 'g').length}개</span>
    </div>
    <div class="mini">${U.WEEK.map((w, i) => `<div class="dow ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells}</div>
    <ul class="mlist">${list.slice(0, MAX).map(x => `<li class="up ${x.type} ${x.paid ? 'done' : ''}"><button class="md linkish" data-act="day" data-d="${x.d}">${+x.d.slice(8)}일</button><span class="mark"></span>${x.type === 'me' || x.type === 'g' ? `<span class="tm">${timeLabel(x.start, x.end)}</span>` : ''}${
      x.type === 'me' ? `<button class="up-t linkish" data-act="edit-event" data-id="${x.id}">${e(x.title)}</button>` :
      x.type === 'g' ? `<a class="up-t" href="${e(x.link)}" target="_blank" rel="noopener">${e(x.title)}</a>` :
      `<span class="up-t">${e(x.title)}</span>`}${x.type === 'bill' ? `<span class="amt">${U.won(x.amount)}</span>` : ''}</li>`).join('') || `<li>${empty('이달에는 일정이 없어요.')}</li>`}</ul>
    ${list.length > MAX ? `<div class="right"><a class="pill" href="#calendar">${list.length - MAX}개 더 · 캘린더에서 보기</a></div>` : ''}
  </section>`;
}

/* ---------- 다가오는 일정 ---------- */
function vUpcoming() {
  const all = upcoming(31);
  const F = [['all', '전체'], ['me', '내 일정'], ['g', '구글'], ['sch', '학사일정'], ['bill', '납부'], ['hol', '공휴일']];
  const filtered = all.map(([d, items]) => [d, ui.upFilter === 'all' ? items : items.filter(x => x.type === ui.upFilter)]).filter(([, items]) => items.length);
  return `
  <div class="page-head">
    <div><p class="eyebrow">앞으로 한 달</p><h1>다가오는 일정</h1></div>
    <div class="chips" role="group" aria-label="보기">${F.map(([k, n]) => `<button class="chip ${ui.upFilter === k ? 'on' : ''}" data-act="up-filter" data-f="${k}" aria-pressed="${ui.upFilter === k}">${n}</button>`).join('')}</div>
  </div>
  ${googleHint()}
  <div class="agenda">
    ${filtered.map(([d, items]) => `
      <section class="agenda-day card ${d === U.today() ? 'is-today' : ''}">
        <button class="agenda-date" data-act="goto-day" data-d="${d}" aria-label="${U.fmtFull(d)} 페이지 열기">
          <span class="big ${dayClass(d)}">${dayNum(d)}</span>
          <span class="meta"><b>${U.WEEK[U.dow(d)]}요일</b><small>${U.parseYmd(d).getMonth() + 1}월 · ${U.relDay(d)}</small></span>
        </button>
        <ul class="agenda-list">${items.map(upItem).join('')}</ul>
      </section>`).join('') || `<div class="card">${empty('한 달 안에 표시할 일정이 없어요.')}</div>`}
  </div>
  <div class="center"><button class="btn line" data-act="new-event" data-d="${U.today()}">+ 새 일정</button></div>`;
}

/* ---------- 캘린더 ---------- */
function vCalendar() {
  const mk = ui.cal, [y, m] = mk.split('-').map(Number), first = `${mk}-01`;
  const start = U.weekStart(first), weeks = Math.ceil((U.dow(first) + U.daysInMonth(mk)) / 7), T = U.today();
  const cells = [...Array(weeks * 7)].map((_, i) => {
    const d = U.addDays(start, i), evs = eventsOn(d), bills = billsOn(d);
    const cls = [d.slice(0, 7) !== mk && 'out', d === T && 'today', d === ui.date && 'sel'].filter(Boolean).join(' ');
    return `<button class="cell ${cls}" data-act="day" data-d="${d}" aria-label="${U.fmtFull(d)}${evs.length ? `, 일정 ${evs.length}개` : ''}">
      <span class="n ${dayClass(d)}">${dayNum(d)}</span>
      ${HOLIDAYS[d] ? `<span class="hol">${e(HOLIDAYS[d])}</span>` : ''}
      ${schoolOn(d).filter(x => x.start === d || d === first || U.dow(d) === 0).map(x => `<span class="sch">${e(x.name)}</span>`).join('')}
      ${evs.slice(0, 3).map(x => `<span class="ev ${x.src}">${e(x.title)}</span>`).join('')}
      ${evs.length > 3 ? `<span class="more">+${evs.length - 3}</span>` : ''}
      ${bills.length ? '<span class="billdot" title="납부일">₩</span>' : ''}
      <span class="dots">${schoolOn(d).length ? '<i class="sch"></i>' : ''}${evs.slice(0, 4).map(x => `<i class="${x.src}"></i>`).join('')}</span>
    </button>`;
  }).join('');
  const d = ui.date, evs = eventsOn(d), bills = billsOn(d);
  const canSync = meta.connected;
  return `
  <div class="page-head">
    <div class="calnav">
      <button class="nav" data-act="cal-month" data-n="-1" aria-label="이전 달">‹</button>
      <h1>${y}년 <span class="hand">${m}월</span></h1>
      <button class="nav" data-act="cal-month" data-n="1" aria-label="다음 달">›</button>
    </div>
    <div class="chips">
      <button class="pill" data-act="to-today">이번 달</button>
      ${isLive() ? '<button class="pill" data-act="refresh-g">구글 일정 새로고침</button>' : ''}
    </div>
  </div>
  <div class="grid cal-grid">
    <section class="card">
      <div class="cal" role="grid">${U.WEEK.map((w, i) => `<div class="dow ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells}</div>
      <p class="legend"><i class="me"></i>내 일정 <i class="g"></i>구글 캘린더 <i class="sch"></i>학사일정 <span class="sun">●</span> 공휴일 <span class="billdot">₩</span> 납부일</p>
    </section>
    <section class="card tape">
      <div class="ch"><h2>${U.fmtFull(d)}</h2><button class="pill dark" data-act="goto-day" data-d="${d}">이날 페이지</button></div>
      ${HOLIDAYS[d] ? `<p class="sun strong">${e(HOLIDAYS[d])}</p>` : ''}
      ${schoolOn(d).map(x => `<p class="sch-t strong">🏫 ${e(schoolLabel(x))}${x.grades ? ` · ${x.grades}` : ''}</p>`).join('')}
      <ul class="timeline">${evs.map(x => x.src === 'g'
        ? `<li class="tl g"><span class="pin"></span><span class="tm">${timeLabel(x.start, x.end)}</span><a class="tt" href="${e(x.link)}" target="_blank" rel="noopener">${e(x.title)}</a><span class="tag g">구글</span></li>`
        : `<li class="tl me"><span class="pin"></span><span class="tm">${timeLabel(x.start, x.end)}</span><button class="tt linkish" data-act="edit-event" data-id="${x.id}">${e(x.title)}</button>${gTag(x)}</li>`).join('') || `<li>${empty('일정이 없어요.')}</li>`}
        ${bills.map(b => `<li class="tl bill"><span class="pin"></span><span class="tm">납부</span><span class="tt">${e(b.name)}</span><span class="amt">${U.won(b.amount)}</span></li>`).join('')}
      </ul>
      <form class="add stack" data-form="quick-event">
        <input name="title" placeholder="일정 이름" required maxlength="80" aria-label="일정 이름">
        <div class="add">
          <input type="date" name="date" value="${d}" required aria-label="날짜">
          <input type="time" name="start" aria-label="시작 시간">
          <span class="muted">~</span>
          <input type="time" name="end" aria-label="끝 시간">
        </div>
        <div class="add between">
          <label class="opt"><input type="checkbox" name="sync" ${canSync && state.settings.defaultSync ? 'checked' : ''}> 구글 캘린더에도 추가</label>
          <button class="btn">일정 추가</button>
        </div>
      </form>
      ${googleHint()}
    </section>
  </div>`;
}

/* ---------- 노트 ---------- */
// 구글 시트로 저장 버튼 + 마지막 저장 시각·시트 열기 링크
function sheetBar(kind, count) {
  const s = (meta.sheets || {})[kind], busy = ui.sheetBusy === kind;
  const at = s?.at ? new Date(s.at) : null;
  return `<div class="sheetbar">
    <button class="pill" data-act="save-sheet" data-kind="${kind}" ${busy || !count ? 'disabled' : ''}>${busy ? '저장하는 중…' : '📊 구글 시트로 저장'}</button>
    ${s?.id ? `<a class="linkish sm" href="https://docs.google.com/spreadsheets/d/${e(s.id)}/edit" target="_blank" rel="noopener">시트 열기${at ? ` · ${at.getMonth() + 1}/${at.getDate()} ${U.hm(at)} 저장` : ''}</a>` : ''}
  </div>`;
}

function vNotes() {
  const pages = [...state.pages].sort((a, b) => b.updatedAt - a.updatedAt);
  const p = state.pages.find(x => x.id === ui.pageId) || pages[0];
  const all = Object.entries(state.dayNotes).filter(([, v]) => v.trim()).sort((a, b) => b[0].localeCompare(a[0]));
  const days = all.slice(0, 30), allDays = all.length;
  const when = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${U.hm(d)}`; };
  return `
  <div class="page-head"><div><p class="eyebrow">생각을 적어 두는 곳</p><h1>노트</h1></div><button class="btn" data-act="new-page">+ 새 노트</button></div>
  <div class="grid notes-grid">
    <aside class="card">
      <div class="ch"><h2>노트 목록</h2><span class="cnt">${pages.length}</span></div>
      <div class="plist">${pages.map(o => `<button class="pbtn ${p && o.id === p.id ? 'on' : ''}" data-act="page" data-id="${o.id}"><b>${e(o.title || '제목 없음')}</b><small>${when(o.updatedAt)} · ${e((o.body || '').replace(/\s+/g, ' ').slice(0, 26)) || '비어 있음'}</small></button>`).join('') || empty('노트가 없어요.')}</div>
      ${sheetBar('notes', pages.length)}
    </aside>
    ${p ? `<section class="card paper">
      <input class="ptitle" data-input="page-title" data-id="${p.id}" value="${e(p.title)}" placeholder="제목" maxlength="80" aria-label="노트 제목">
      <textarea class="lined big" data-input="page-body" data-id="${p.id}" placeholder="자유롭게 적어 보세요" aria-label="노트 내용">${e(p.body)}</textarea>
      <div class="right"><button class="pill" data-act="del-page" data-id="${p.id}">이 노트 삭제</button></div>
    </section>` : `<section class="card">${empty('왼쪽에서 노트를 고르거나 새로 만들어 보세요.')}</section>`}
    <aside class="card">
      <div class="ch"><h2>하루 메모 모음</h2><span class="cnt">${days.length}</span></div>
      ${days.map(([d, v]) => `<button class="daynote" data-act="goto-day" data-d="${d}"><b>${U.fmtFull(d)}</b><span>${e(v.replace(/\s+/g, ' ').slice(0, 70))}</span></button>`).join('') || empty('오늘 페이지에 적은 메모가 여기에 모여요.')}
      ${sheetBar('memos', allDays)}
    </aside>
  </div>`;
}

/* ---------- 가계부 ---------- */
function vMoney() {
  const mk = ui.money, M = state.money, paid = M.paid[mk] || {};
  const inc = U.sum(M.incomes), fixed = U.sum(M.bills);
  const exps = M.expenses.filter(x => x.date.startsWith(mk)).sort((a, b) => b.date.localeCompare(a.date));
  const vsum = U.sum(exps), left = inc - fixed - vsum, paidSum = U.sum(M.bills.filter(b => paid[b.id]));
  const byCat = {};
  [...M.bills, ...exps].forEach(x => { byCat[x.cat] = (byCat[x.cat] || 0) + (+x.amount || 0); });
  const tot = fixed + vsum;
  const cats = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const T = U.today(), defDate = T.startsWith(mk) ? T : `${mk}-01`;
  return `
  <div class="page-head">
    <div class="calnav"><button class="nav" data-act="money-month" data-n="-1" aria-label="이전 달">‹</button><h1>${+mk.slice(5)}월 <span class="hand">용돈 기록</span></h1><button class="nav" data-act="money-month" data-n="1" aria-label="다음 달">›</button></div>
  </div>
  <div class="stats">
    <div class="stat card"><small>수입</small><b>${U.won(inc)}</b></div>
    <div class="stat card"><small>고정 지출</small><b>${U.won(fixed)}</b><span>${U.won(paidSum)} 냄</span></div>
    <div class="stat card"><small>지출</small><b>${U.won(vsum)}</b><span>${exps.length}건</span></div>
    <div class="stat card ${left < 0 ? 'minus' : 'plus'}"><small>남은 돈</small><b>${U.won(left)}</b></div>
  </div>
  ${tot ? `<section class="card"><div class="ch"><h2>어디에 썼나</h2><span class="cnt">${U.won(tot)}</span></div>
    <div class="bar" role="img" aria-label="분류별 지출 비율">${cats.map(([c, v]) => `<i style="flex:${v};background:${catColor(c)}" title="${e(c)} ${U.won(v)}"></i>`).join('')}</div>
    <ul class="catlist">${cats.map(([c, v]) => `<li><i style="background:${catColor(c)}"></i>${e(c)}<b>${U.won(v)}</b><small>${Math.round(v / tot * 100)}%</small></li>`).join('')}</ul></section>` : ''}
  <div class="grid">
    <section class="card">
      <div class="ch"><h2>지출 기록</h2><span class="cnt">${U.won(vsum)}</span></div>
      <form class="add" data-form="expense">
        <input type="date" name="date" value="${defDate}" required aria-label="날짜">
        <input name="amount" inputmode="numeric" placeholder="금액" required aria-label="금액">
        ${catSelect()}
        <input name="memo" placeholder="메모 (선택)" maxlength="40" aria-label="메모">
        <button class="btn">기록</button>
      </form>
      <ul class="list">${exps.map(x => `<li class="row"><span class="when">${+x.date.slice(8)}일</span><span class="dotc" style="background:${catColor(x.cat)}"></span><span class="tt">${e(x.cat)}${x.memo ? ` · ${e(x.memo)}` : ''}</span><span class="amt">${U.won(x.amount)}</span>${xb('del-expense', `data-id="${x.id}"`)}</li>`).join('') || `<li>${empty('이번 달 기록이 없어요.')}</li>`}</ul>
    </section>
    <section class="card">
      <div class="ch"><h2>매달 나가는 돈</h2><span class="cnt">${Object.keys(paid).filter(id => M.bills.some(b => b.id === id)).length}/${M.bills.length} 냄</span></div>
      <ul class="list">${[...M.bills].sort((a, b) => a.due - b.due).map(b => `<li class="row ${paid[b.id] ? 'done' : ''}">${ck(!!paid[b.id], 'toggle-paid', `data-id="${b.id}"`, '냈음')}<span class="tt">${e(b.name)}<small><span class="dotc" style="background:${catColor(b.cat)}"></span>${e(b.cat)} · 매달 ${b.due}일</small></span><span class="amt">${U.won(b.amount)}</span>${xb('del-bill', `data-id="${b.id}"`)}</li>`).join('') || `<li>${empty('월세, 통신비 같은 고정 지출을 적어 두세요.')}</li>`}</ul>
      <form class="add" data-form="bill">
        <input name="name" placeholder="이름" required maxlength="30" aria-label="이름">
        <input name="amount" inputmode="numeric" placeholder="금액" required aria-label="금액">
        <input name="due" type="number" min="1" max="31" placeholder="일" required aria-label="납부일" class="w-day">
        ${catSelect('cat', '주거')}
        <button class="btn">추가</button>
      </form>
    </section>
    <section class="card">
      <div class="ch"><h2>수입</h2><span class="cnt">${U.won(inc)}</span></div>
      <ul class="list">${M.incomes.map(x => `<li class="row"><span class="tt">${e(x.name)}</span><span class="amt">${U.won(x.amount)}</span>${xb('del-income', `data-id="${x.id}"`)}</li>`).join('') || `<li>${empty('용돈, 받은 돈을 적어 두세요.')}</li>`}</ul>
      <form class="add" data-form="income"><input name="name" placeholder="이름" required maxlength="30" aria-label="이름"><input name="amount" inputmode="numeric" placeholder="금액" required aria-label="금액"><button class="btn">추가</button></form>
    </section>
    ${moneyReset(mk, exps, paid, defDate)}
  </div>`;
}

/* 가계부 초기화: 하루치 지출 / 한 달치 기록 */
function moneyReset(mk, exps, paid, defDate) {
  const M = state.money, paidN = Object.keys(paid).length, U2 = ui.moneyUndo;
  return `
    <section class="card reset-card">
      <div class="ch"><h2>초기화</h2>${U2 ? `<button class="pill dark" data-act="money-undo">↶ 되돌리기 · ${e(U2.label)}</button>` : ''}</div>
      <div class="reset-row">
        <b>하루</b>
        <input type="date" id="resetDay" value="${defDate}" min="${mk}-01" max="${mk}-${String(U.daysInMonth(mk)).padStart(2, '0')}" aria-label="지울 날짜">
        <button class="pill danger" data-act="reset-day">그날 지출 지우기</button>
      </div>
      <div class="reset-row">
        <b>${+mk.slice(5)}월</b>
        <label class="opt"><input type="checkbox" id="rsExp" checked> 지출 기록 ${exps.length}건</label>
        <label class="opt"><input type="checkbox" id="rsPaid" checked> 납부 체크 ${paidN}개</label>
        <button class="pill danger" data-act="reset-month">이번 달 초기화</button>
      </div>
      <div class="reset-row">
        <b>목록</b>
        <label class="opt"><input type="checkbox" id="rsBills"> 매달 나가는 돈 ${M.bills.length}개</label>
        <label class="opt"><input type="checkbox" id="rsInc"> 수입 ${M.incomes.length}개</label>
        <button class="pill danger" data-act="reset-lists">목록 비우기</button>
      </div>
      <p class="hint">매달 나가는 돈과 수입 목록은 모든 달이 함께 써요. 지운 직후에는 <b>되돌리기</b>로 되살릴 수 있어요.</p>
    </section>`;
}

/* ---------- 장보기 ---------- */
function vShopping() {
  const L = state.shopping.find(l => l.id === ui.listId) || state.shopping[0];
  const items = L ? [...L.items].sort((a, b) => a.done - b.done) : [];
  return `
  <div class="page-head"><div><p class="eyebrow">잊지 말고 챙기기</p><h1>준비물</h1></div></div>
  <div class="grid shop-grid">
    <aside class="card">
      <div class="ch"><h2>목록</h2></div>
      <div class="plist">${state.shopping.map(o => `<button class="pbtn ${L && o.id === L.id ? 'on' : ''}" data-act="list" data-id="${o.id}"><b>${e(o.title)}</b><small>${o.items.filter(i => i.done).length}/${o.items.length} 챙김</small></button>`).join('')}</div>
      <form class="add" data-form="new-list"><input name="title" placeholder="새 목록 (예: 수학여행)" required maxlength="30" aria-label="새 목록 이름"><button class="btn">만들기</button></form>
    </aside>
    ${L ? `<section class="card tape">
      <div class="ch"><input class="ptitle sm" data-input="list-title" data-id="${L.id}" value="${e(L.title)}" maxlength="30" aria-label="목록 이름"><span class="cnt">${L.items.filter(i => i.done).length}/${L.items.length}</span></div>
      <ul class="list checklist">${items.map(i => `<li class="row ${i.done ? 'done' : ''}">${ck(i.done, 'toggle-item', `data-id="${i.id}"`, '챙김')}<span class="tt">${e(i.title)}</span>${i.qty ? `<span class="qty">${e(i.qty)}</span>` : ''}${xb('del-item', `data-id="${i.id}"`)}</li>`).join('') || `<li>${empty('챙길 것을 추가해 보세요.')}</li>`}</ul>
      <form class="add" data-form="item"><input name="title" placeholder="챙길 것" required maxlength="40" aria-label="챙길 것"><input name="qty" placeholder="수량" maxlength="12" class="w-qty" aria-label="수량"><button class="btn">추가</button></form>
      <div class="right gap"><button class="pill" data-act="clear-done">챙긴 것 지우기</button><button class="pill" data-act="del-list" data-id="${L.id}">목록 삭제</button></div>
    </section>` : `<section class="card">${empty('목록을 만들어 보세요.')}</section>`}
  </div>`;
}

export const views = { today: vToday, vocab: vVocab, upcoming: vUpcoming, calendar: vCalendar, notes: vNotes, money: vMoney, shopping: vShopping };
