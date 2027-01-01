/* gb-school.js — 첫 화면 학교 순위 카드 · 우리 학교 정하기 · 문제 풀고 이용권 받기 · 판 시작 관문.
 * 키트 정본 = ~/.claude/skills/game-builder/kit/school-hub/client (원본 비트:온 meta-ui.js 2026-10-10).
 * 화면은 엔진과 무관한 DOM 층(#gb-layer)에 그린다 — 캔버스·Phaser·Three 어느 게임에도 그대로 붙는다.
 *
 * 🔴 관문 규칙(gbGate): ① 자동 전체화면(제스처 안 동기) ② 허브가 죽었으면 그냥 한다(학교 점수만 없음)
 *    ③ 학교를 안 정했으면 학교부터(«목록에 없어요»를 고른 기기만 예외) ④ 이용권 없으면 문제부터 ⑤ 이용권 1장 쓰고 시작.
 * 🔴 학교는 공식 목록(NEIS)에서 고르기만 — 자유 입력 0. 서버가 NEIS 에 다시 물어 확인한 이름만 저장된다.
 * 🔴 첫 화면 학교 순위는 «맨 위·접지 않음·상위 5 + 우리 학교»(2026-10-10 사용자 «학교랭킹은 첫화면에 잘 보여줘 접지마»).
 * 🔴 1.4.0(2026-10-16 사용자 «5위까지만 … 더보기로 나머지 학교 순위도 다 · 참여학교 수·참여학생 수·하루 이용자수 등등을 첫화면에»):
 *    6개 이상이면 «더보기» → 전체 순위 창(오늘/이번 주) · 카드 맨 위 통계 줄 [data-gb=hub-stats](참여 학교·참여 기기·오늘 이용·오늘 판).
 *    «학생»이 아니라 «기기»라고 쓴다 — 계정이 없어 학생을 셀 수 없다(한 태블릿을 여럿이 쓰면 1). 게이트 = gate-baseline B11.
 */
import { hubState, hubLoad, hubSave, refreshMe, searchSchool, selectSchool, topSchools, newPack, gradePack,
  newRef, spendTicket, refundTicket, reportResult, onHub, hubKey, countPlay } from './hubnet.js';
import { autoEnterFullscreen } from './gb-fullscreen.js';
import { gbIcon } from './gb-icons.js';
// 🔴 분수는 위아래로 쌓아 그린다 — 문항은 허브 «서버»가 만들어 보내서 게임 쪽 분수 게이트가 못 봤다(2026-10-12 티샷 사용자 제보 «2/3 + 2/4»).
//    gb-frac.js = kit/frac/frac.js 사본(install.sh 가 복사 — 정본은 하나)
import { fracHTML } from './gb-frac.js';
import { rotHTML, shapeSVG, markMask } from './gb-rot.js';   // 도형 돌리기 그림(1.39)
import { playSemSteps } from './gb-sem.js';
// 🏅 개인 티어·칭호(1.30 · 2026-11-15 사용자 «전체 게임 개인별 칭호·티어 · 학교에서 한 티어가 집에서도») — 판 시작·끝을 여기서 부르니 게임 코드는 그대로다
import { tierStart, tierEnd, tierPillHTML, bindTierPill, tierHomeSeen } from './gb-tier.js';

const SIDO = { B10: '서울', C10: '부산', D10: '대구', E10: '인천', F10: '광주', G10: '대전', H10: '울산', I10: '세종', J10: '경기',
  K10: '강원', M10: '충북', N10: '충남', P10: '전북', Q10: '전남', R10: '경북', S10: '경남', T10: '제주' };
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const shortSchool = (n) => String(n || '').replace(/초등학교$/, '초');

const opt = { playWord: '게임', sfx: null };
/* ♻ 이용권 1장 = 여러 판(1.44 · 2026-12-16 콩콩 구름계단: 한 판이 30초~1분인 «죽자마자 다시» 게임은 둘째 판마다 문제 화면이 떠 다섯째 판까지 가는 아이가 19%였다)
 *  configureSchool({ runsPerTix: 3 }) — 이용권 판을 끝내면 이어서 2판은 문제 없이(학교 점수는 이용권 판 하나만 · 티어는 판마다). 판 시작 바로 나가면 되돌려 준다. 기본 1 = 예전 그대로 */
const moreKey = () => hubKey('more');
export function gbMoreLeft() { try { return opt.runsPerTix > 1 ? Math.max(0, Math.min(9, Number(localStorage.getItem(moreKey())) || 0)) : 0; } catch { return 0; } }
const moreAdd = (n) => { if (!(opt.runsPerTix > 1)) return; try { localStorage.setItem(moreKey(), String(Math.max(0, gbMoreLeft() + n))); } catch { /* 사생활 모드 */ } };
const MORE_BACK_MS = 15_000; let liveMore = 0;   // 문제 없이 연 판의 시작 시각 — 곧바로 나가면(gbLeave(null)) 한 판을 되돌려 준다
const perTixText = () => (opt.runsPerTix > 1 ? `1장에 ${opt.runsPerTix}${opt.playWord}` : `1장에 한 ${opt.playWord}`);
/** 게임마다 한 번: playWord = «판»/«곡»/«경기» 등 안내 문구에 들어갈 낱말, sfx = { tick(), win() } (선택)
 *  🪜 이용권 문제 = 주제 하나 · 실력대로 자동(1.48) — 기본 셈 사다리. quizSubject: 'kor'|'eng'|'rot'|'sci'… = 그 과목 하나로(학년도 자동)
 *  quizStyle: 'sem' = 이용권 문제를 셈 직접 입력으로만 · freeRuns: n = 하루 n판은 문제 없이(결과 화면 «다시 도전»도 같이 센다 — 넘으면 문제 화면) */
/*  schoolHint: '어른은 졸업한 초등학교를 골라요' = 학교 창 안내 한 줄 더(1.45 · 2026-12-21 어휘왕국 «어른도 자기 출신 학교 선택») — 글자만(HTML 은 게임이 쓴다) */
export function configureSchool(o) { Object.assign(opt, o || {}); }
// 🔴 playWord 뒤 은/는 — 받침 있으면 은, 없으면 는(게임마다 낱말이 달라 고정 글자로 못 박으면 틀린다 · 2026-11-04 수학도구 조사 관문).
const playWordEun = () => { const c = String(opt.playWord || '').codePointAt(String(opt.playWord || '').length - 1) - 0xac00; return (c >= 0 && c <= 11171 && c % 28 > 0) ? '은' : '는'; };
// FREE_PLAY 게임 — 게임이 선언(configureSchool({ freePlay: true }))하거나 허브가 알려 주면(/me free) 이용권 화면·표시를 안 쓴다.
//   선언이 먼저다: 허브가 안 닿는 순간에도 «문제 풀고 이용권» 단추가 떠 있으면 안 된다.
const free = () => !!(opt.freePlay || hubState.free);
const freeQz = () => free();   // 문제 창 함수 안에는 같은 이름의 지역 변수가 있다
const isSem = () => opt.quizStyle === 'sem';
const ROT_HINT = { q: 3, pass: 2 };   // 허브 rot.js ROT_PACK 과 같게(시험 quiz-rot.test.mjs) — 보기 4개라 3문제 중 2개
/* 🪜 주제 하나 · 실력대로 자동(1.48 · 2026-12-27 사용자 «입장권 문제는 하나의 주제로 좁혀서 왕국시리즈처럼 실력에 맞는 문제 자동으로 · 접근성이 떨어지거든»)
 *   과목·학년 고르기를 없앴다 — 누구나 쉬운 것부터, 이 기기의 기록대로 오르내린다(허브 shared/auto.js). 옛 quizOnly 는 이제 늘 켜진 것과 같다. */
const quizSubj = () => (isSem() ? 'sem' : opt.quizSubject && opt.quizSubject !== 'math' ? opt.quizSubject : 'lad');
const ladAll = () => { try { const o = JSON.parse(localStorage.getItem(hubKey('lad'))); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const ladNow = () => ladAll()[quizSubj()] || {};
const ladSave = (subj, lad) => { try { localStorage.setItem(hubKey('lad'), JSON.stringify({ ...ladAll(), [subj]: lad })); } catch { /* 사생활 모드 = 매번 쉬운 것부터 */ } };
const SUBJ_NAME = { lad: '셈', sem: '셈', kor: '한국어 어휘', math: '수학', eng: '영어', music: '음악', sci: '과학', phy: '과학', body: '과학', rot: '도형 돌리기' };
const SEM_HINT = { q: 3, pass: 2 };   // 허브 sempack.js SEM_Q·SEM_PASS 와 같게(시험 sem-pack.test.mjs)

/* ── 공용 층 ─────────────────────────────────────────────── */
let layer = null;
function show(html) {
  if (!layer) { layer = document.createElement('div'); layer.id = 'gb-layer'; document.body.appendChild(layer); }
  layer.innerHTML = `<div class="gb-sheet" role="dialog" aria-modal="true">${html}</div>`;
  layer.hidden = false;
  return layer;
}
export const QUIZ_ARM_MS = 600;
function hide() { qGen++; semCur?.stop(); semCur = null; if (layer) { layer.hidden = true; layer.innerHTML = ''; } }
/** 덮개 세대 — 닫은 뒤 늦게 온 문제·채점 응답이 덮개를 게임 위에 다시 띄우지 않게(교차검증 codex) */
let qGen = 0;
const $ = (s) => layer.querySelector(s);
const $$ = (s) => layer.querySelectorAll(s);

/* ── 첫 화면 학교 순위 카드 ─────────────────────────────── */
let rankEl = null, rankData = null, rankBusy = false, rankAgain = false;
/** 첫 화면 «맨 위» 요소를 넘긴다. 접지 않는다. 다시 그릴 땐 refreshSchoolRank() */
export function mountSchoolRank(el) {
  rankEl = el; el.classList.add('gb-rank'); el.dataset.gb = 'school-rank';
  ensureSiteLink(); requestAnimationFrame(ensureSiteLink);   // 화면에 붙이기 전에 불러도 다음 그림·다음 칠하기에서 붙는다(1.14.1 · 축구 실측)
  rankData ||= lastRank();   // 지난번에 받은 순위를 먼저 — 새 순위가 오면 바뀐다(1.50.5)
  paintRank();
  onHub(() => paintRank());
  refreshSchoolRank();
  // 첫 화면이 다시 보이면 판이 끝난 것 — gbFinish 를 건너뛰는 게임의 티어 기록(1.30.3)
  try { new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) tierHomeSeen(); }).observe(el); } catch { /* 옛 브라우저 — 다음 판 시작·탭 닫기에서 보낸다 */ }
}
export async function refreshSchoolRank() {
  if (!rankEl) return;
  tierHomeSeen();   // 게임이 부른 것 = 첫 화면으로 돌아왔다(판 끝)
  return pullRank();
}
/** 순위만 다시 받는다 — 스스로 다시 받기(retryRank)는 판 중에도 울린다. 여기서 tierHomeSeen 을 부르면 하던 판이 «진 판»으로 먼저 가고 이긴 점수가 사라진다(1.52.1 · 2026-12-29 문구 전쟁 실측 · 🔒 tests/tier.test.mjs TR-RETRY) */
async function pullRank() {
  if (rankBusy) { rankAgain = true; return; }   // 🔴 바쁠 때 버리면 방금 낸 점수가 화면에 안 붙는다(교차검증 grok) — 끝나고 한 번 더
  rankBusy = true;
  try {
    // /me 와 /schools 를 같이 보낸다 — 차례로 기다리면 폰(느린 망·첫 깨움)에서 «불러오는 중»이 두 배로 길었다(2026-11-09 골든 휘슬 «왜 이용 수가 없어? … 아 늦게 떴네»). 순위는 기기 id 만 쓰므로 /me 를 안 기다려도 된다
    // 순위는 /me 를 기다리지 않고 오는 대로 그린다(/me 는 오면 onHub 가 다시 그린다) · 끊기면 스스로 다시(1.50.4 · 2026-12-28 안드로이드 네이버 앱 «여기서 멈춘다») 🔒 tests/rank-stuck-live.mjs
    if (hubState.online === null) void refreshMe();
    rankData = await topSchools(); rankTry = 0; keepRank(rankData);
  } catch { rankData = rankData || { failed: true, today: [], weekly: [] }; retryRank(); }
  finally { rankBusy = false; paintRank(); if (rankAgain) { rankAgain = false; void pullRank(); } }
}
/** 오늘 받은 순위만 기기에 둔다(위 20곳) — 날이 바뀌면 안 쓴다: 어제 점수를 «오늘»로 보이지 않게 */
const kstToday = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
function lastRank() { const r = hubLoad().rank; return r && r.day === kstToday() && Array.isArray(r.today) && Array.isArray(r.weekly) ? { ...r, old: true } : null; }
function keepRank(d) { if (d && d.day && Array.isArray(d.today) && Array.isArray(d.weekly)) hubSave({ rank: { day: d.day, today: d.today.slice(0, 20), weekly: d.weekly.slice(0, 20), mine: d.mine || null, stats: d.stats || null } }); }
/** 못 받은 순위만 2·5·10·20초 뒤 다시 — 네 번이면 그만(허브가 죽은 날 요청이 쌓이지 않게). 받은 순위가 있으면 안 부른다 */
let rankTry = 0, rankTimer = 0;
function retryRank() {
  if (!(rankData.failed || rankData.old) || rankTimer || rankTry >= 4) return;
  rankTimer = setTimeout(() => { rankTimer = 0; if (rankData && (rankData.failed || rankData.old)) void pullRank(); }, [2000, 5000, 10000, 20000][rankTry++]);
}
function paintRank() {
  if (!rankEl) return;
  ensureSiteLink();
  const d = rankData;
  const useToday = d && d.today && d.today.length;
  const rows = d ? (useToday ? d.today : d.weekly || []) : [];
  const period = useToday ? '오늘' : '이번 주';
  const mine = d && d.mine ? (useToday ? d.mine.today : d.mine.weekly) : null;
  const myCode = hubState.school && hubState.school.code;
  const top = rows.slice(0, 5);
  const st = d && d.stats;
  const n = (v) => (typeof v === 'number' ? v.toLocaleString('ko-KR') : '–');
  const stats = `<div class="gb-stats" data-gb="hub-stats">${[['참여 학교', st?.schools], ['참여 기기', st?.players], ['오늘 이용', st?.today], [`오늘 ${opt.playWord}`, st?.playsToday]]
    .map(([k, v]) => `<span><b>${n(v)}</b><small>${esc(k)}</small></span>`).join('')}</div>`;
  const li = (r, i, me) => `<li class="${me ? 'me' : ''}${i < 3 ? ' medal' : ''}"><span class="pos${i < 3 ? ` m${i + 1}` : ''}">${i + 1}</span><span class="nm">${esc(r.name)}${r.sido ? ` <small>${esc(r.sido)}</small>` : ''}</span><b class="pt">${r.s}</b></li>`;
  let body;
  if (!d) body = '<li class="dim">불러오는 중…</li>';
  else if (d.failed && !rows.length) body = '<li class="dim">순위를 불러오지 못했어요 — 인터넷을 확인해 주세요</li>';
  else if (!rows.length) body = '<li class="dim">아직 점수가 없어요 — 우리 학교가 첫 점수를 올려요!</li>';
  else {
    body = top.map((r, i) => li(r, i, r.code === myCode)).join('');
    if (myCode && mine && mine.rank > 5) body += `<li class="sep me"><span class="pos">${mine.rank}</span><span class="nm">${esc(shortSchool(hubState.school.name))}</span><b class="pt">${mine.s}</b></li>`;
  }
  const me = !hubState.school
    ? `<button class="gb-link" data-gb-act="school">${gbIcon('school')} 우리 학교 정하기</button>`
    : mine ? `<span class="gb-mine">${esc(shortSchool(hubState.school.name))} <b>${mine.rank}위</b>${mine.gap ? ` · 위 학교까지 ${mine.gap}점` : ' · 1등!'}</span>`
      : `<span class="gb-mine">${esc(shortSchool(hubState.school.name))} — 첫 점수를 올려요!</span>`;
  rankEl.dataset.gbV = '1.5'; rankEl.dataset.gbN = String(rows.length); rankEl.dataset.gbTier = '1';   // B18 표지(개인 티어 배지 · 1.30)   // 게이트 B11 이 «통계 줄·더보기»를 판정할 표지
  const html = `
    <div class="gb-rank-head"><b>${gbIcon('trophy')} 학교 순위</b><small>${period}</small>${tierPillHTML()}${free() ? '' : `<span class="gb-tix" title="이용권">${gbIcon('ticket')} ${hubState.online === false ? '–' : hubState.tix}</span>`}</div>
    ${stats}
    <ol class="gb-rank-list">${body}</ol>
    ${rows.length > 5 && !d.old ? `<button class="gb-link gb-more" data-gb-act="more">전체 순위 보기 · ${rows.length.toLocaleString('ko-KR')}개 학교</button>` : ''}
    <div class="gb-rank-foot">${me}${free() ? '' : `<button class="gb-link" data-gb-act="quiz">${gbIcon('ticket')} 문제 풀고 이용권</button>`}</div>`;
  /* 그릴 것이 그대로면 갈아 끼우지 않는다(1.42.1 · 2026-12-11 타자왕국·셈왕국 «처음 들어갈 때 렉» — 첫 화면 0.6초 안에 같은 카드를 세 번 새로 끼워
     머리줄 맞추기(강제 배치)를 세 번 했다). 게임이 카드를 지웠으면 머리줄 알약이 없으니 다시 그린다 */
  if (rankEl._gbHtml === html && rankEl.querySelector(':scope > .gb-rank-head > [data-gb="tier"]')) return;
  rankEl._gbHtml = html; rankEl.innerHTML = html;
  bindTierPill(rankEl);
  rankEl.querySelector('[data-gb-act="school"]')?.addEventListener('click', () => openSchool(() => hide())   /* 순위는 저장 직후 한 번 이미 다시 받는다 — 여기서 또 부르면 /schools 두 번(1.12.0) */);
  rankEl.querySelector('[data-gb-act="quiz"]')?.addEventListener('click', () => openQuiz(null));
  rankEl.querySelector('[data-gb-act="more"]')?.addEventListener('click', () => openRankAll(useToday ? 'd' : 'w'));
}

/* ── 첫 화면 선행쌤 배너(1.14.0 맨 아래 → 1.15.0 순위 카드 바로 밑·화려하게) ──
 * 2026-10-22 «모든게임 대시보드 첫화면 아래에 선행쌤 사이트 링크 걸자» → 2026-10-23 «첫화면에 링크 위쪽에 잘보이게 화려하게 눈길끌게 · 모든 앱»
 * (자리 = 사용자 선택 «순위 카드 바로 아래» — 학교 순위는 맨 위 그대로).
 * 순위 카드 «바로 다음 형제»로 저절로 붙는다 — 게임마다 따로 안 고쳐도 된다. 첫 화면을 다시 그려 지워져도 다음 칠하기에서 돌아온다.
 * mountSiteLink(요소) 는 순위 카드가 없는 화면에서만 자리로 쓴다(1.15.0 — 모든 앱이 같은 자리에 둔다).
 * body 에는 붙이지 않는다(게임 중에도 보인다). 게이트 = gate-baseline B12 · site-link-check(순위 바로 밑·첫 화면 안·움직이는 배너). */
// 1.15.1 — 학교 망이 새 도메인 ssamzip.com 을 막아(2026-10-26) 배너를 눌러도 빈 화면 → «두 문» 주소.
//   🔴 2026-10-28 바뀜: 두 문은 이제 ssamzip.com 으로 **넘기지 않고 제자리에 머문다**(simteacher src/lib/oldHostRedirect.ts).
//   넘기면 검색엔진이 따라가 두 문을 색인하지 않아, 막힌 망에서는 검색으로 들어갈 길이 사라지기 때문이다.
//   그래서 배너는 어느 망에서나 열리는 이 주소 하나만 쓴다 — 내용은 본 주소와 같다. 🔒 tests/site-link.test.mjs
// 1.18.1 (2026-11-04) — 배너는 선행쌤 본 주소 ssamzip.kr 로(학교 와이파이 10.244.32.1 에서 열림 실측 · 같은 망에서 kkeutjinhwa 는 127.0.0.1). 링크만 — 게임을 .kr 아래 두지 않는다(B13).
// 1.21.2 (2026-11-05) — 학교 와이파이가 ssamzip.kr 도 막음(같은 망에서 전날 열림 → 11-05 08:40 127.0.0.1) · 사용자 «다 일단 web app 으로» → 두 문 주소.
export const SITE_LINK = 'https://sunhaengssam.web.app';
// 1.45.0 (2026-12-17) — 고른 학교를 #sch=코드 로 실어 보낸다: 선행쌤이 그 학교 «오늘 급식·방학까지 며칠»을 바로 보여 준다(주소가 달라 저장소를 못 나눠 쓴다).
//   해시라 서버 기록에 안 남고, 학교 코드(공개 목록)뿐이다. 받는 쪽 = simteacher src/lib/school-today.ts. 🔒 tests/site-link.test.mjs SL-7
const siteHref = () => { const c = hubState.school && hubState.school.code; return /^\d{7}$/.test(c || '') ? `${SITE_LINK}/#sch=${c}` : SITE_LINK; };
let siteHost = null;   // 순위 카드가 없는 화면에서 게임이 mountSiteLink(요소)로 정한 자리
/** 순위 카드가 화면에 붙어 있는데 링크가 없으면 붙인다 — 첫 화면을 다시 그려 링크가 지워져도 다음 칠하기에서 돌아온다 */
function ensureSiteLink() {
  if (!rankEl || !rankEl.isConnected) return;
  const a = document.querySelector('[data-gb="site-link"]');
  // 2026-11-04 — 자리가 맞아도 그냥 돌아가면 href 를 못 본다(numrush: 옛 스캐폴드가 순위 카드
  // 바로 다음에 옛 주소 앵커를 이미 박아 둔 경우). 자리만 맞으면 재배치는 생략하되 주소는 맞춘다.
  if (a && a.isConnected && a.previousElementSibling === rankEl) { a.href = siteHref(); a.target = '_blank'; a.rel = 'noopener'; wrapSide(a); return; }
  const host = rankEl.parentElement;
  if (!host || host === document.body || host === document.documentElement) return;
  const link = siteLinkEl(); rankEl.after(link); wrapSide(link);
}
/* 1.34.0 (2026-11-18) — 순위 카드 + 선행쌤 배너를 .gb-side 로 묶는다. 평소엔 display: contents 라 자리·모양이 그대로고,
 * 키 낮은 가로 화면(폰 가로 844×390)에서만 왼쪽 칸이 된다 — 묶지 않으면 순위 218px + 배너 60px 가 시작 단추를 화면 밖으로 민다
 * (반딧불 캠프 «모바일 pc 테블릿 모두» · 실측 43/56 게임 · 🔒 gate-baseline B20 · tests/side-wrap.test.mjs).
 * 순위 카드가 .gb-home 의 바로 아래 자식일 때만 감싼다 — 게임이 제 칸 나누기를 해 둔 첫 화면(.gw-cols·.home-grid 등)은 건드리지 않는다. */
export function wrapSide(link, rank = rankEl) {
  if (!rank || !link || link.previousElementSibling !== rank) return null;
  const host = rank.parentElement;
  if (host && host.classList.contains('gb-side')) return host;
  if (!host || !host.classList.contains('gb-home')) return null;
  const side = rank.ownerDocument.createElement('div'); side.className = 'gb-side';
  host.insertBefore(side, rank); side.append(rank, link); return side;
}
function siteLinkEl() {
  let a = document.querySelector('[data-gb="site-link"]');
  if (!a) {
    a = document.createElement('a'); a.dataset.gb = 'site-link'; a.className = 'gb-site';
    a.innerHTML = `<span class="gb-site-ic">${gbIcon('sparkle')}</span><span class="gb-site-tx"><b>선행쌤</b><small>선생님이 만든 수업 놀이 더 보기</small></span><span class="gb-site-go">가 보기${gbIcon('out')}</span>`;
  }
  // 2026-11-04 — 옛 스캐폴드가 index.html 에 이 앵커를 그대로 박아 둔 게임(numrush 등)은
  // 여기까지 와도 a 가 이미 있어 href 를 한 번도 안 씀 → SITE_LINK 를 바꿔도 안 바뀌는 배너.
  // 새로 만들었든 이미 있었든 매번 현재 SITE_LINK 로 맞춘다(🔒 site-link.test.mjs SL-6).
  a.href = siteHref(); a.target = '_blank'; a.rel = 'noopener';
  return a;
}
export function mountSiteLink(host) {
  if (!host || host === document.body || host === document.documentElement) return null;
  siteHost = host;
  if (rankEl && rankEl.isConnected) { ensureSiteLink(); return document.querySelector('[data-gb="site-link"]'); }   // 순위 카드가 있으면 그 바로 밑이 자리다
  const a = siteLinkEl(); host.appendChild(a); return a;
}

/* ── 전체 순위(더보기) ───────────────────────────────────── */
export function openRankAll(which = 'd') {
  const d = rankData || {};
  const tabs = [['d', '오늘', d.today || []], ['w', '이번 주', d.weekly || []]];
  const myCode = hubState.school && hubState.school.code;
  const paint = (w) => {
    const [, label, rows] = tabs.find((t) => t[0] === w) || tabs[0];
    const mine = d.mine ? (w === 'd' ? d.mine.today : d.mine.weekly) : null;
    const list = rows.length ? rows.map((r, i) => `<li class="${r.code === myCode ? 'me' : ''}${i < 3 ? ' medal' : ''}"${r.code === myCode ? ' data-gb-me' : ''}><span class="pos${i < 3 ? ` m${i + 1}` : ''}">${i + 1}</span><span class="nm">${esc(r.name)}${r.sido ? ` <small>${esc(r.sido)}</small>` : ''}</span><b class="pt">${r.s}</b></li>`).join('')
      : `<li class="dim">${label} 점수가 아직 없어요</li>`;
    const extra = myCode && mine && !rows.some((r) => r.code === myCode) ? `<li class="sep me"><span class="pos">${mine.rank}</span><span class="nm">${esc(shortSchool(hubState.school.name))}</span><b class="pt">${mine.s}</b></li>` : '';
    show(`
      <div class="gb-rank-all" data-gb="rank-all">
        <h2>${gbIcon('trophy')} 학교 순위</h2>
        <div class="gb-tabs" role="tablist">${tabs.map(([k, l, r]) => `<button class="gb-tab${k === w ? ' on' : ''}" role="tab" aria-selected="${k === w}" data-tab="${k}">${l} · ${r.length}</button>`).join('')}</div>
        <ol class="gb-rank-list gb-rank-scroll">${list}${extra}</ol>
        <div class="gb-btns"><button class="gb-btn ghost" data-gb-back>닫기</button></div>
      </div>`);
    $$('[data-tab]').forEach((b) => b.addEventListener('click', () => paint(b.dataset.tab)));
    $('[data-gb-back]').addEventListener('click', hide);
    $('[data-gb-me]')?.scrollIntoView({ block: 'center' });
  };
  paint(which);
}

/* ── 우리 학교 정하기 ─────────────────────────────────────── */
let schoolThen = null;
export function openSchool(then = null) {
  schoolThen = then;
  show(`
    <div class="gb-school" data-gb="school-pick">
      <h2>${gbIcon('school')} 우리 학교 정하기</h2>
      <p class="gb-hint">학교 이름만 골라요 — 순위에는 <b>학교별 합계</b>만 보여요. 이름·반은 받지 않아요.</p>${opt.schoolHint ? `<p class="gb-hint">${opt.schoolHint}</p>` : ''}
      <div class="gb-row">
        <select data-gb-sido aria-label="시도"><option value="">전국</option>${Object.entries(SIDO).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <input data-gb-q type="search" inputmode="search" maxlength="12" placeholder="학교 이름 (예: 한빛)" aria-label="학교 이름" />
        <button class="gb-btn" data-gb-find>찾기</button>
      </div>
      <ul class="gb-list" data-gb-results></ul>
      <p class="gb-msg" data-gb-msg></p>
      <div class="gb-btns">
        ${then ? '<button class="gb-link" data-gb-none>우리 학교가 목록에 없어요 (학교 점수 없이 할게요)</button>' : ''}
        <button class="gb-btn ghost" data-gb-back>${then ? '취소' : '닫기'}</button>
      </div>
    </div>`);
  const find = () => { clearTimeout(liveT); findSchool(); };
  $('[data-gb-find]').onclick = find;
  $('[data-gb-q]').onkeydown = (e) => { if (e.key === 'Enter') find(); };
  /* 1.24.0 치기만 해도 찾는다 — 아이들이 «찾기»를 몰라 학교를 못 골랐다(2026-11-08 사용자 «못 찾는 애들이 있어 병목») */
  $('[data-gb-q]').oninput = () => { clearTimeout(liveT); liveT = setTimeout(() => findSchool(true), 220); };
  $('[data-gb-sido]').onchange = () => { if ($('[data-gb-q]').value.trim()) find(); };
  $('[data-gb-back]').onclick = () => { schoolThen = null; hide(); };
  const none = $('[data-gb-none]');
  if (none) none.onclick = () => { hubSave({ noSchool: true }); const go = schoolThen; schoolThen = null; hide(); go && go(); };
  setTimeout(() => $('[data-gb-q]')?.focus(), 50);
}
let schoolSearchMod = null;   // 학교 목록 모듈(한 번만 받는다)
let liveT = 0, findGen = 0;   // 치는 중 찾기 — 늦게 온 옛 결과가 새 결과를 덮지 않게 차례 번호
async function findSchool(live = false) {
  const q = $('[data-gb-q]').value.trim(), sido = $('[data-gb-sido]').value;
  const msg = $('[data-gb-msg]'), out = $('[data-gb-results]'); const gen = ++findGen;
  if (!q) { out.innerHTML = ''; msg.textContent = live ? '' : '학교 이름을 한 글자 이상 써 주세요'; return; }
  if (!live || !out.children.length) msg.textContent = '찾는 중…';
  try {
    /* 기기에서 먼저 찾는다(1.12.0) — 전국 초등학교 목록(정적 파일 · 처음 한 번 받고 캐시)이라 찾기마다 서버 요청 0.
       목록에 없을 때만(새로 연 학교) 허브에 묻는다(허브가 나이스로) */
    let j = null;
    try { const m = await (schoolSearchMod ||= import('./gb-school-search.js')); const list = m.searchSchools(q, sido); if (list.length) j = { list }; } catch { schoolSearchMod = null; }
    if (!j && live) { if (gen === findGen) { out.innerHTML = ''; msg.textContent = '기기 목록에 없어요 — 이름을 다 쓰고 «찾기»를 눌러 보세요'; } return; }   // 치는 중엔 서버에 묻지 않는다(서버비 · 새로 연 학교만 «찾기»로 허브에)
    j ||= await searchSchool(q, sido);
    if (gen !== findGen) return;   // 그사이 더 쳤다 — 이 결과는 버린다
    const list = j.list || [];
    msg.innerHTML = list.length ? `<b class="gb-tapcue">${gbIcon('school')} 아래에서 우리 학교를 눌러요!</b>` : esc(j.error ? '학교 목록 서버가 잠시 대답이 없어요' : '찾는 학교가 없어요 — 시도를 고르거나 이름을 줄여 보세요');
    /* 1.24.0 결과가 반짝인다 · 첫 학교에 «눌러요» — 찾고도 안 누르는 아이가 있었다(2026-11-08 사용자 «반짝반짝 누르고 싶게») */
    out.innerHTML = list.map((s, i) => `<li><button class="gb-pick${i === 0 ? ' hot' : ''}" data-i="${i}">${esc(s.name)} <small>${esc(s.region || SIDO[s.sido] || '')}</small>${i === 0 ? '<span class="gb-tapme" data-gb-tapme>눌러요</span>' : ''}</button></li>`).join('');
    out.querySelectorAll('[data-i]').forEach((b) => b.style.setProperty('--gb-i', String(Math.min(Number(b.dataset.i), 8))));   // CSSOM 은 엄격한 CSP(style-src 'self')에서도 된다 — innerHTML 의 style 속성은 막힌다(매쓰스텝 D15 · SP-5)
    out.querySelectorAll('[data-i]').forEach((b) => b.onclick = async () => {
      const sc = list[Number(b.dataset.i)];
      if (schoolThen) autoEnterFullscreen();   // 저장(await) 뒤엔 제스처가 끝난다 — 고르는 클릭 순간에
      msg.textContent = '저장 중…';
      try {
        const r = await selectSchool(sc.code, sc.sido);
        if (r.ok) { hubSave({ noSchool: false }); const go = schoolThen; schoolThen = null; hide(); refreshSchoolRank(); go && go(); return; }
        msg.textContent = r.error === 'today' ? (r.per > 1 ? `학교는 하루에 ${r.per}번까지 바꿀 수 있어요 — 내일 다시 바꿀 수 있어요` : '학교는 하루에 한 번만 바꿀 수 있어요') : '저장하지 못했어요 — 다시 해 주세요';
      } catch { msg.textContent = '서버가 잠시 대답이 없어요 — 다시 해 주세요'; }
    });
  } catch { msg.textContent = '서버가 잠시 대답이 없어요 — 인터넷을 확인해 주세요'; }
}

/* ── 문제 풀고 이용권 받기 ───────────────────────────────── */
const qz = { pack: null, i: 0, answers: [], busy: false, passed: false, msg: '', review: '', why: '' };
let quizThen = null;
let quizRoom = null;   // 방 안에서 푸는 문제(gbRoomWait) — { onClose, text, startLabel, onStart }
let semCur = null;   // 지금 도는 셈 조각 화면(닫을 때 키패드 키 입력을 끊는다)

export function openQuiz(then = null, why = '', room = null) {
  qGen++; semCur?.stop(); semCur = null;
  quizThen = then;
  quizRoom = room;
  Object.assign(qz, { pack: null, i: 0, answers: [], busy: false, passed: false, review: '', msg: why, why });
  renderQuiz();
  startPack();   // 고를 것이 없다 — 바로 첫 문제
}
function renderQuiz() {
  const subj = quizSubj(), topic = SUBJ_NAME[subj] || '문제', step = qz.pack?.lad?.name || '';
  const q = qz.pack && qz.pack.qs[qz.i];
  const semOn = !!(qz.pack && qz.pack.sem);
  const body = qz.review ? `<div class="gb-review">${qz.review}</div>`
    : semOn ? (q ? `<div class="gb-qprog" data-sem-prog></div><div class="gb-sem-play"><div><p class="gb-sem-q" data-sem-q></p><ol class="gb-sem-list" data-sem-list></ol></div><div class="gb-sem-pad" data-sem-pad></div></div>` : '')
    : q ? `<div class="gb-qprog">${qz.pack.qs.map((_, k) => `<i class="${k < qz.i ? 'done' : k === qz.i ? 'now' : ''}"></i>`).join('')}</div>
           <p class="gb-qtext${q.kind ? ' gb-rotq' : ''}">${rotHTML(fracHTML(q.text))}</p>
           ${q.kind === 'turn' ? `<div class="gb-turn"><button class="gb-turn-shape" data-turn aria-label="톡 치면 시계 방향으로 90도 돌아요">${shapeSVG(markMask(q.shape))}</button><p class="gb-turn-n" data-turn-n>톡 0번 — 도형을 톡 치면 돌아요</p><button class="gb-btn" data-turn-done>다 됐어요</button></div>`
             : `<div class="gb-choices${q.kind ? ' gb-rotc' : ''}">${q.choices.map((c, k) => `<button class="gb-choice" data-pick="${k}">${rotHTML(fracHTML(c))}</button>`).join('')}</div>`}`
      : '';
  const goLabel = qz.passed ? (quizThen ? `${gbIcon('play')} ${opt.playWord} 시작` : '한 묶음 더 풀기') : qz.pack ? '처음부터 다시' : qz.review ? '다시 도전' : '문제 시작';
  show(`
    <div class="gb-quiz" data-gb="quiz">
      ${quizRoom ? `<div class="gb-qroom" data-gb="qroom" role="status"><span data-qroom-text></span><button class="gb-btn" data-qroom-start hidden></button></div>` : ''}
      ${semOn ? '' : `<h2>${gbIcon('ticket')} ${freeQz() ? `문제 풀고 시작하기` : `${isSem() ? '셈 풀고' : '문제 풀고'} 이용권 받기`}</h2>`}
      ${semOn ? '' : isSem() ? `<p class="gb-hint">${SEM_HINT.q}문제 중 <b>${SEM_HINT.pass}개</b>를 답 안 보고 풀면 <b>이용권 ${hubState.per}장</b> · ${perTixText()} · 지금 <b>${hubState.tix}장</b></p>` : `<p class="gb-hint"><b data-qstep>${topic}${step ? ` · ${esc(step)}` : ''}</b> ${subj === 'rot' ? ROT_HINT.q : hubState.q}문제 중 <b>${subj === 'rot' ? ROT_HINT.pass : hubState.pass}개</b> 맞히면 ${freeQz() ? '<b>시작</b>!' : `<b>이용권 ${hubState.per}장</b> · ${opt.runsPerTix > 1 ? perTixText() : `${opt.playWord === '판' ? '한 판' : `${opt.playWord} 한 판`} = 이용권 1장`} · 지금 <b>${hubState.tix}장</b>`}</p>`}
      ${body}
      <p class="gb-msg" data-frac-ok>${qz.msg}</p>
      <div class="gb-btns">
        ${semOn ? '' : `<button class="gb-btn" data-qgo ${qz.busy ? 'disabled' : ''}>${goLabel}</button>`}
        <button class="gb-btn ghost" data-qback>${quizRoom ? '방 화면 보기' : quizThen ? '취소' : '닫기'}</button>
      </div>
    </div>`);
  /* 👆 막 그린 창의 «취소·학년 바꾸기»는 0.6초 동안 안 받는다(1.26.1 · 2026-11-10 콩콩 구름계단 배포본 B15 5번에 2번 실패 — 마지막 «확인»을 뗄 때 오는 클릭이
     통과 화면의 «취소»에 떨어져 이용권을 받고도 창이 닫혔다. 키패드의 유령 클릭 막기는 700ms 안·그 키 밖만 먹어 «화면이 바뀐 뒤 늦게 온 클릭»을 못 잡았다) */
  const shownAt = performance.now(), fresh = () => performance.now() - shownAt < QUIZ_ARM_MS;
  $$('[data-pick]').forEach((b) => b.onclick = () => { if (performance.now() - shownAt < 250) return; pickAnswer(Number(b.dataset.pick)); });   // 막 그린 문제는 0.25초 안 받는다 — «시작»을 뗀 유령 클릭 · 두 번 톡톡 누른 둘째 톡이 다음 문제의 답이 되던 것
  // 톡 돌리기(1.39) — 답 = 시계 방향 톡 수 mod 4(보기 '0'~'3' 의 번호). 막 그린 창의 유령 클릭은 안 받는다
  const turnBtn = $('[data-turn]');
  if (turnBtn) { let n = 0; const svg = turnBtn.firstElementChild;
    turnBtn.onclick = () => { if (fresh()) return; n += 1; if (svg) svg.style.transform = `rotate(${n * 90}deg)`; $('[data-turn-n]').textContent = `톡 ${n}번 · 시계 방향 ${n * 90}°`; opt.sfx?.tick?.(); };
    $('[data-turn-done]').onclick = () => { if (fresh()) return; pickAnswer(n % 4); }; }
  const goBtn = $('[data-qgo]'); if (goBtn) goBtn.onclick = () => { if (performance.now() - shownAt < 250) return; startPack(); };
  $('[data-qback]').onclick = () => { if (fresh()) return; const r = quizRoom; quizRoom = null; quizThen = null; hide(); paintRank(); r?.onClose?.(); };
  paintQuizRoom();
  const free = $('[data-qfree]');
  // «그냥 하기» = 이번 판만 학교 점수 없이(허브 전체를 오프라인으로 찍지 않는다 — 교차검증 grok)
  if (free) free.onclick = () => { autoEnterFullscreen(); const go = quizThen; quizThen = null; hide(); go && go(true); };
  if (semOn && q) playSemQuestion();
}
/** 셈 한 문제 — 조각을 다 치면 다음 문제, 마지막이면 채점 */
function playSemQuestion() {
  const gen = qGen, pack = qz.pack, q = pack.qs[qz.i];
  $('[data-sem-prog]').innerHTML = pack.qs.map((_, k) => `<i class="${k < qz.i ? 'done' : k === qz.i ? 'now' : ''}"></i>`).join('');
  $('[data-sem-q]').innerHTML = fracHTML(q.q);
  semCur = playSemSteps({ list: $('[data-sem-list]'), padHost: $('[data-sem-pad]'), steps: q.steps, decimal: q.dec, onRight: () => opt.sfx?.tick?.() });
  semCur.done.then(({ vals, stopped }) => {
    if (stopped || gen !== qGen) return;
    semCur = null; qz.answers[qz.i] = vals; qz.i += 1; opt.sfx?.tick?.();
    if (qz.i < pack.qs.length) playSemQuestion(); else submitPack();
  });
}
function pickAnswer(k) {
  if (!qz.pack || qz.busy) return;
  qz.answers[qz.i] = k; qz.i += 1;
  opt.sfx?.tick?.();
  if (qz.i < qz.pack.qs.length) renderQuiz(); else submitPack();
}
async function submitPack() {
  qz.busy = true; qz.msg = '채점 중…'; renderQuiz();
  const pack = qz.pack, gen = qGen, sent = [...qz.answers];   // 낸 답을 떠 둔다 — 기다리는 사이 창을 닫고 새 묶음을 열면 새 답이 옛 묶음으로 갔다
  try {
    let j = await gradePack(pack.pid, sent);
    if (j.tooFast) { await new Promise((r) => setTimeout(r, Math.min(8000, j.waitMs + 200))); if (gen !== qGen) return; j = await gradePack(pack.pid, sent); }
    if (j.lad) ladSave(pack.subj, j.lad);   // 창을 닫았어도 이용권은 이미 받았다 — 자리도 남긴다
    if (gen !== qGen) return;
    if (j.error) throw new Error(j.error);
    qz.review = pack.sem ? pack.qs.map((q, k) => `<div class="${j.right[k] ? 'ok' : 'no'}">${gbIcon(j.right[k] ? 'check' : 'x', j.right[k] ? 'gb-ic-ok' : 'gb-ic-no')} ${fracHTML(q.q)} = <b>${fracHTML(q.final)}</b></div>`).join('') : pack.qs.map((q, k) => `<div class="${j.right[k] ? 'ok' : 'no'}">${gbIcon(j.right[k] ? 'check' : 'x', j.right[k] ? 'gb-ic-ok' : 'gb-ic-no')} ${rotHTML(fracHTML(q.text.replace('= ?', '=').replace('→ ?', '→')))} <b>${q.kind === 'turn' ? (j.answers[k] ? `톡 ${j.answers[k]}번` : '톡 0번(4번)') : rotHTML(fracHTML(q.choices[j.answers[k]]))}</b></div>`).join('');
    if (j.ticket) { qz.passed = true; qz.msg = `${gbIcon('sparkle')} ${j.total}문제 중 ${j.correct}문제 정답! ${freeQz() ? '<b>이제 시작해요</b>' : `<b>이용권 +${j.ticket}</b> (지금 ${j.tix}장)`}`; opt.sfx?.win?.(); }
    else { qz.passed = false; qz.msg = `${j.total}문제 중 ${j.correct}문제 — <b>${j.pass}개</b> 이상 ${pack.sem ? '답 안 보고 풀면' : '맞히면'} ${freeQz() ? '시작' : '이용권'}! 다시 도전해요`; }
    if (j.step?.move > 0) qz.msg += ` <span class="gb-step">실력이 올랐어요${j.step.name ? ` — 다음은 «${esc(j.step.name)}»` : '!'}</span>`;
    else if (j.step?.move < 0) qz.msg += ` <span class="gb-step">다음엔 조금 쉬운 문제로 바꿨어요</span>`;
  } catch {
    if (gen !== qGen) return;   // 이미 닫은 창의 실패 — 새 창 글을 바꾸지 않는다
    // 🔴 채점 서버만 죽어도 이용권 0 인 아이가 갇힌다 — 시작 관문에서 왔으면 «그냥 하기» 출구(교차검증 codex)
    qz.msg = quizThen ? '채점 서버가 잠시 대답이 없어요. <button class="gb-link" data-qfree>학교 점수 없이 그냥 하기</button>' : '채점 서버가 잠시 대답이 없어요. 조금 뒤에 다시 해 주세요.';
  } finally { if (gen === qGen) { qz.pack = null; qz.busy = false; renderQuiz(); } }
}
// 최근 본 문항 지문 50개(1.38) — 다음 묶음을 낼 때 허브가 피한다(같은 문항 되풀이 ≤ 5% · 지문 = 문항 글의 FNV 8자리, 개인정보 아님)
const SEEN_Q = 50;
const seenQ = () => { try { const a = JSON.parse(localStorage.getItem(hubKey('seenQ')) || '[]'); return Array.isArray(a) ? a.filter((h) => /^[0-9a-f]{8}$/.test(h)).slice(-SEEN_Q) : []; } catch { return []; } };
const qHashC = (text) => { let h = 0x811c9dc5; const s = String(text); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
function rememberQ(qs) { try { localStorage.setItem(hubKey('seenQ'), JSON.stringify([...seenQ(), ...qs.map((q) => qHashC(q.text))].slice(-SEEN_Q))); } catch { /* 저장 막힘 = 피하기 없이 */ } }
async function startPack() {
  if (qz.busy) return;
  if (qz.passed && quizThen) { const go = quizThen; quizThen = null; qz.passed = false; hide(); go(); return; }
  qz.busy = true; qz.passed = false; qz.review = ''; qz.msg = '문제 가져오는 중…'; renderQuiz();
  const gen = qGen;
  try {
    const subj = quizSubj(), p = await newPack(subj, ['lad', 'sem', 'kor', 'body'].includes(subj) ? 1 : 3, seenQ(), ladNow());   // 학년은 옛 허브(auto 를 모른다)가 받았을 때만 쓴다
    if (gen !== qGen) return;
    if (!p || !p.qs || !p.qs.length) throw new Error('pack');
    p.subj = subj;
    if (!p.sem) rememberQ(p.qs);
    Object.assign(qz, { pack: p, i: 0, answers: [], msg: isSem() ? `${SEM_HINT.q}문제 중 <b>${SEM_HINT.pass}개</b>를 답 안 보고 풀면 이용권 ${hubState.per}장` : qz.why });
  } catch {
    if (gen !== qGen) return;
    // 🔴 문제 서버가 죽었는데 이용권이 0이면 아이가 이 화면에 갇힌다 — «그냥 하기»로 빠져나갈 문을 연다(교차검증 codex)
    qz.msg = quizThen ? `문제 서버에 닿지 않아요. <button class="gb-link" data-qfree>학교 점수 없이 그냥 하기</button>` : '문제 서버에 닿지 않아요. 인터넷을 확인해 주세요.';
  } finally { if (gen === qGen) { qz.busy = false; renderQuiz(); } }
}

/* ── 판 시작 관문 · 정산 ──────────────────────────────────── */
/**
 * 시작 단추 클릭 핸들러에서 «바로» 부른다: gbGate((ref) => startGame(ref), { kind: 'level' }).
 * ref = 이번 판 영수증(허브가 죽었으면 null). 판이 끝나면 gbFinish(ref, cleared), 중간에 나가면 gbLeave(ref).
 */
let gating = false;
export async function gbGate(go0, { kind = 'play', chain = false } = {}) {
  autoEnterFullscreen();   // 🔴 맨 첫 줄 — await 전(제스처 안)이어야 브라우저가 받아 준다
  const go = (ref) => { const r = go0(ref); tierStart(); return r; };   // 판이 실제로 시작된 뒤 티어 시계(점수 없는 판·연습판도 센다 · 시작이 던지면 안 센다 — 교차검증 grok)
  // 🔴 시작 단추 두 번 누름(아이들은 자주 그런다) = 이용권 2장·게임 두 번 시작 — 관문 하나가 도는 동안 다음 것은 버린다
  if (gating) return;
  gating = true; liveMore = 0;
  if (gbMoreLeft() > 0) { moreAdd(-1); liveMore = Date.now(); gating = false; countPlay(); go(null); return; }
  // freeRuns 게임은 «다시 도전»도 첫 화면 시작과 같이 센다(4판째부터 문제 — 2026-11-05 사용자 «공부는 언제하니?»: 이어 하기만 누르면 문제를 한 번도 안 풀었다)
  try { await (chain && !(opt.freeRuns > 0) ? chainOnce(go, kind) : gateOnce(go, kind)); } finally { gating = false; }
}
/**
 * 🔗 이어 하기(1.13 · 2026-10-22 보카웜 사용자 «게임할 때는 문제 빼라» — 결과 화면 «다음 단계·다시 도전»에서 문제 창이 떠
 * 게임 도중처럼 느껴졌다). 결과 화면에서 바로 다음 판으로 갈 땐 **문제 창을 절대 띄우지 않는다**:
 * 이용권이 있으면 조용히 1장 쓰고(학교 점수 그대로), 없거나 허브가 안 닿으면 점수 없이 바로 시작한다.
 * 첫 화면의 시작 단추는 그대로 gbGate(go) — 문제는 판 «밖»에서만 푼다.
 */
async function chainOnce(go, kind) {
  if (hubState.online === false || !hubState.school || (hubState.tix <= 0 && !free())) { go(null); return; }   // 무료판은 늘 0장이라 free() 를 안 보면 «한 판 더»가 전부 점수 없이 열렸다(1.49.1)
  const ref = newRef(kind);
  const r = await spendTicket(ref, kind);
  if (r.ok || r.why === 'offline') { liveRef = { ref, at: Date.now() }; go(ref); return; }
  go(null);
}
/* 🎁 하루 첫 판은 문제 없이(2026-11-03 사용자 «시작할 때부터 문제를 풀면 거부감 · 한 판은 하게 해 주자»).
 *  이용권이 없어도 그날 첫 판은 바로 시작한다 — 연습판(학교 점수 없음). 둘째 판부터 «문제 풀고 이용권».
 *  🔴 첫 이용권(T.FIRST_TIX)은 0 그대로 — 공짜 표는 기기 토큰만 갈아 학교 점수를 찍는 뒷문이다(점수의 뿌리 = 푼 문제).
 *  게임이 끄려면 configureSchool({ dayFree: false }). */
const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export function takeDayFree(store = globalThis.localStorage, day = kstDay()) {
  if (opt.dayFree === false) return false;
  const max = opt.freeRuns > 0 ? opt.freeRuns : 1;
  try {
    const k = hubKey('dayFree'), [d, n] = String(store.getItem(k) || '').split('|'), used = d === day ? (Number(n) || 1) : 0;
    if (used >= max) return false;
    store.setItem(k, max > 1 ? `${day}|${used + 1}` : day);
    freeLeft = max - used - 1;
    return true;
  } catch { return false; }
}
let freeLeft = 0;
// 게임이 쪽지 자리를 정할 수 있다 — configureSchool({ onNote(html, ms) }) 면 화면 위 쪽지 대신 게임의 안내 줄로(판 밖).
//   21vh 쪽지가 판 시작 3초 동안 놀이 말(사장님·장난 물건)을 덮었다(2026-11-15 냥난장 카페 배포본 screen-live G6). 시험 tests/note-hook.test.mjs
function gbNote(html, ms = 3200) {
  if (typeof opt.onNote === 'function') { try { opt.onNote(html, ms); return; } catch { /* 게임 쪽 실패면 기본 쪽지로 */ } }
  try { const el = document.createElement('div'); el.className = 'gb-note'; el.setAttribute('role', 'status'); el.dataset.gbNote = ''; el.innerHTML = html; document.body.appendChild(el); setTimeout(() => el.remove(), ms); } catch { /* */ }
}
const dayFreeGo = (go) => { countPlay(); liveMore = Date.now(); gbNote(opt.freeRuns > 1 ? (freeLeft > 0 ? `${gbIcon('sparkle')} 문제 없이 ${freeLeft}${opt.playWord} 더 할 수 있어요! 문제를 풀면 학교 점수가 쌓여요` : `${gbIcon('sparkle')} 이번 ${opt.playWord}까지 문제 없이! 다음 ${opt.playWord}부터는 문제를 풀어요`) : `${gbIcon('sparkle')} 오늘 첫 ${opt.playWord}${playWordEun()} 문제 없이! 다음 ${opt.playWord}부터 문제를 풀면 학교 점수가 쌓여요`); go(null); };
async function gateOnce(go, kind) {
  // 모름이거나, «안 닿음» 판정이 1분 넘게 묵었으면 다시 본다 — 한 번 순단이 세션 끝까지 학교 점수를 끊지 않게(교차검증 grok)
  if (hubState.online === null || (hubState.online === false && Date.now() - (hubState.checkedAt || 0) > 60000)) await refreshMe();
  if (hubState.online === false) { go(null); return; }
  if (!hubState.school && !hubLoad().noSchool) {
    /* 🎮 학교는 판을 해 본 뒤에(1.27 · 2026-11-13 눈보라 마을 플레이 기록: 첫 화면에서 나간 방문이 1위 15/36 — 첫 «시작»에 학교 창이 먼저 떴다).
     *  configureSchool({ schoolAfter: n }) — 학교를 안 고른 기기는 처음 n판을 학교 창 없이 연다(점수 없는 연습판 · 그날 첫 판 무료 규칙 그대로).
     *  기본 1(1.43 · 2026-12-14 포털 실측: 킹수학 상위작은 1~2번 눌러 바로 놀고, 우리 게임 91개 중 74개가 첫 «시작»에 학교 창 — 0 을 적어야 예전대로). */
    const early = hubLoad().schoolEarly || 0;
    if ((opt.schoolAfter ?? 1) > early) hubSave({ schoolEarly: early + 1 });
    else { openSchool(() => gbGate(go, { kind })); return; }
  }
  // 문제 화면의 «그냥 하기»(free=true)면 이번 판만 점수 없이 바로 시작
  const retry = (free) => (free ? (countPlay(), go(null)) : gbGate(go, { kind }));
  // FREE_PLAY 허브면 이용권 화면을 건너뛴다(서버가 판마다 1장 넣고 바로 쓴다)
  if (hubState.tix <= 0 && !free()) { if (takeDayFree()) { dayFreeGo(go); return; } openQuiz(retry, `${gbIcon('ticket')} 이용권이 없어요 — 문제를 풀면 바로 ${opt.playWord}할 수 있어요!`); return; }
  const ref = newRef(kind);
  const r = await spendTicket(ref, kind);
  if (r.ok) { liveRef = { ref, at: Date.now() }; go(ref); return; }
  if (r.why === 'ticket' && !free()) { if (takeDayFree()) { dayFreeGo(go); return; } openQuiz(retry, `${gbIcon('ticket')} 이용권이 없어요 — 문제를 풀면 바로 시작해요!`); return; }
  // 🔴 순단 = 차감이 커밋됐는지 모른다 — ref 를 버리지 않고 넘긴다. 끝·이탈에서 같은 ref 로 result/refund(서버 멱등 · 안 깎였으면 조용히 거절)
  //    (교차검증 codex·grok: ref 를 버리면 «깎였는데 정산 길이 없는» 이용권이 생긴다)
  if (r.why === 'offline') { liveRef = { ref, at: Date.now() }; go(ref); return; }
  go(null);
}
let liveRef = null;

/* ── 방 먼저(1.23 · 2026-11-05 사용자 «누르면 무조건 방에 들어와서 문제 풀고 있다고 표시 · 사람 모으기가 어려워») ──
 * 문제를 다 풀어야 방에 들어가면 푸는 동안 아무에게도 안 보여 방이 늘 비어 보인다. 그래서 순서를 뒤집는다:
 *   방 소켓부터 잇는다 → const w = gbRoomWait({ onBusy: (on) => send({ t: 'busy', on }) }) → 방 안에서 문제 창이 열린다
 *   자리 정보가 올 때마다 w.room({ text: '3명 모였어요', startLabel: '시작', onStart })  ← 방장은 문제 창에서 바로 시작
 *   판이 시작되면 const ref = w.start() (문제 창을 닫고 표가 있으면 그때 1장 쓴다) · 방을 나가면 w.leave()
 * 이용권은 «판이 시작될 때» 쓴다 — 기다림엔 시계가 없어서 들어갈 때 쓰면 90초 환불 창을 넘겨 «끝까지 못 감»으로 닫힌다.
 * 표시는 진짜 사람만이다(사용자 결정 2026-11-05) — 봇을 «문제 푸는 중»으로 보이지 않는다. */
const paintQuizRoom = () => {
  if (!quizRoom) return;
  const t = $('[data-qroom-text]'), b = $('[data-qroom-start]');
  if (t) t.textContent = quizRoom.text || '방에 들어왔어요 — 문제를 풀며 친구를 기다려요';
  if (b) { b.hidden = !quizRoom.onStart; b.textContent = quizRoom.startLabel || '시작'; b.onclick = () => quizRoom?.onStart?.(); }
};
export function gbRoomWait({ kind = 'play', onBusy = () => {}, ask = true } = {}) {
  autoEnterFullscreen();   // 🔴 맨 첫 줄 — 제스처 안이어야 받아 준다(gbGate 와 같다)
  let busy = false, over = false, roomInfo = {}, picking = false;
  const setBusy = (v) => { if (busy === v) return; busy = v; try { onBusy(v); } catch { /* 소켓이 끊겼어도 게임은 간다 */ } };
  const closeQuiz = () => { if (picking || (quizRoom && quizRoom.owner === api)) { quizRoom = null; quizThen = null; picking = false; hide(); paintRank(); } setBusy(false); };
  const openIt = () => {
    picking = false;
    if (over) return;
    setBusy(true);
    openQuiz(null, `${gbIcon('users')} 방에 들어왔어요 — 문제를 풀고 있으면 친구들에게 «문제 푸는 중»으로 보여요`, { owner: api, onClose: () => setBusy(false), ...roomInfo });
  };
  const api = {
    /** 자리 정보가 바뀔 때 — 문제 창 위 띠를 고친다(다시 그리지 않아 푸는 중인 문제가 안 날아간다) */
    room(info) { roomInfo = info || {}; if (quizRoom && quizRoom.owner === api) { Object.assign(quizRoom, { text: '', startLabel: '', onStart: null }, roomInfo); paintQuizRoom(); } },
    /** 문제 창을 다시 연다(방 화면의 «문제 풀며 기다리기» 단추) */
    open: openIt,
    /** 판 시작 — 동기로 ref 를 돌려준다(시작을 네트워크가 붙잡지 않게). 표가 없으면 null = 학교 점수 없는 판 */
    start() {
      over = true; closeQuiz(); tierStart();
      if (!(hubState.online !== false && hubState.school && (hubState.tix > 0 || free()))) return null;
      const ref = newRef(kind);
      liveRef = { ref, at: Date.now() };
      void spendTicket(ref, kind).then((r) => { if (!r.ok && r.why !== 'offline' && liveRef?.ref === ref) liveRef = null; }).catch(() => {});   // 못 썼으면 정산은 서버가 멱등으로 거절한다
      return ref;
    },
    leave() { over = true; closeQuiz(); },
  };
  const begin = async () => {
    if (hubState.online === null) await refreshMe();
    if (over || !ask || hubState.online === false) return;   // 허브가 죽었으면 문제도 못 받는다 — 방 화면 그대로
    // 무료판(freePlay·FREE_PLAY — 바둑 같은 보드게임 · 2026-11-14 사용자 «문제 풀기는 없어도 되겠어 바둑과 같은 보드 게임은»): 방에서도 문제 창을 열지 않는다(학교만 고른다)
    /* 🎮 방 길도 혼자 하기 길(gateOnce)과 같은 규칙(1.47 · 2026-12-21 감염술래잡기 실측 «선행쌤 기기 첫 시작 = 학교 창 → 5문제 창이 방 기다림 30초를 덮음» ·
     *  실사용 연 기기 315 → 첫 판 끝 146): 학교는 처음 schoolAfter 판 뒤에, 그날 첫 판은 문제 창 없이(방 화면 그대로 — 판은 점수 없는 연습판). 🔒 tests/free-board.test.mjs RW */
    // 무료판은 방에서 학교 창도 안 띄운다(1.48.1 · 2026-12-27 사용자 «멀티플레이시 계단이 너무 많진 않은지») — 두 번째로 온 기기마다 학교 창이 대기실을 덮고 «시작» 단추까지 가렸다. 학교는 첫 화면 순위 카드·혼자 하기 길에서 고른다
    if (free()) return;
    if (!hubState.school && !hubLoad().noSchool) {
      const early = hubLoad().schoolEarly || 0;
      if ((opt.schoolAfter ?? 1) > early) { hubSave({ schoolEarly: early + 1 }); return; }
      picking = true; openSchool(openIt); return;
    }
    if (hubState.tix <= 0 && takeDayFree()) { gbNote(`${gbIcon('sparkle')} 오늘 첫 ${opt.playWord}${playWordEun()} 문제 없이! 다음 ${opt.playWord}부터 문제를 풀면 학교 점수가 쌓여요`); return; }
    openIt();
  };
  void begin();
  return api;
}
/** 판이 끝남(이김·짐 모두). 학교 점수 결과 {added, school} 를 돌려준다(없으면 null) */
export async function gbFinish(ref, cleared, out) {   // out = 승패제 결과 { res, vs }(1.53 · gb-tier.js configureTier({ wl }))
  tierEnd(!!cleared, out);   // 이용권 없는 판도 티어는 센다
  liveMore = 0; if (!ref) return null;
  if (liveRef && liveRef.ref === ref) { liveRef = null; moreAdd((opt.runsPerTix | 0) - 1); }   // 이용권 판을 끝까지 했다 → 이어 하기 판(같은 판이 두 번 끝나도 한 번 — 1.44.2 교차검증 4계열)
  const j = await reportResult(ref, cleared);
  if (j && j.ok && j.top && rankEl) { rankData = j.top; paintRank(); }   // 결과에 순위가 같이 온다(1.12.0) — /schools 를 또 부르지 않는다
  else refreshSchoolRank();
  return j && j.ok ? j : null;
}
/** 판 중간에 나감 — 90초 안이면 이용권 환불, 넘었으면 «끝까지 못 감»(1점)으로 정산 */
export async function gbLeave(ref, out) {
  if (out) tierEnd(false, out);   // 승패제 — 이용권을 돌려받는 길로 빠져도 결과는 남는다
  if (!ref) { if (liveMore && Date.now() - liveMore < MORE_BACK_MS) moreAdd(1); liveMore = 0; tierEnd(false); return null; }
  const fresh = liveRef && liveRef.ref === ref && Date.now() - liveRef.at < 85_000;
  if (fresh) {
    const held = liveRef; liveRef = null;   // 돌려주는 동안 pagehide 가 또 정산하지 않게
    const r = await refundTicket(ref);
    if (!(r && r.ok) && !liveRef) liveRef = held;   // 못 돌려줬다 = 쓴 이용권 → 아래 정산이 이어 하기 판을 준다
    if (r && r.ok) return null;   // 환불 = 점수 없음 → 순위가 안 바뀌니 다시 받지 않는다(1.12.0)
    // 환불 창(서버 90초)을 넘겼거나 거절 — «끝까지 못 감»으로 닫는다(교차검증 codex·grok: 이용권만 깎이고 정산 0)
  }
  return gbFinish(ref, false);
}

// 탭을 닫거나 다른 주소로 떠날 때 진행 중 판을 정산한다(keepalive — hubnet). 앱 전환(visibilitychange)엔 안 건다 — 돌아와 이어 할 수 있다
addEventListener('pagehide', (e) => { if (!e.persisted && liveRef) void gbLeave(liveRef.ref); });
export { gbNote as _gbNoteForTest };
