/* gb-tier.js — 모든 게임 공통 «개인 티어·칭호» 화면 + 판 기록 보내기. 키트 정본 = ~/.claude/skills/game-builder/kit/school-hub/client
 * 2026-11-15 사용자 «전체 게임 개인별 칭호나 티어 모두 넣도록 · 학교에서 한 티어가 집에서도 이어지도록 전수 적용 · 전역 코드에 박아»
 *
 * 게임 코드는 아무것도 안 고친다 — gb-school.js 가 판 시작(gbGate·방 시작)·끝(gbFinish·gbLeave)에서 부르고,
 * 첫 화면 학교 순위 카드 머리줄에 배지를 붙인다(첫 화면 높이 0 추가 — 79개 게임 «시작하기 첫 화면 안» 그대로).
 * 서버 = ssam-tier(korea 계정 워커) · 규칙 = gb-tier-core.js(서버와 같은 파일).
 * 학교↔집 = «내 코드»(8글자). 코드 넣기는 글자판 단추로(한글 자판 상태여도 된다). 선행쌤에서 들어오면 주소 #gbt=코드 로 따라온다.
 * 🔴 자동 시험 브라우저(navigator.webdriver)는 서버에 안 보낸다 — 시험이 진짜 기록 칸을 더럽히지 않게. 시험 서버는 ?tier=<주소>(로컬만).
 * 🔴 남이 실린 순위판 없음 — 남의 별명·학교·점수 목록은 만들지 않는다(gate-baseline B16).
 * 🏅 전국 순위(2026-12-10 사용자 «티어 옆에 전국 순위 · 게임 중에도 · 모든 게임») — «내» 순위 숫자만(전국 N위 / M명). 서버 응답 rank·total.
 *    보이는 곳 셋: 첫 화면 알약(티어 옆) · 내 티어 창 · 게임 중 작은 표(판 시작~끝, 누름을 막지 않는다 · 단추·글자를 피해 네 귀퉁이 중 빈 곳).
 *    게임이 자리를 정하려면 configureTier({ hud: 'bl'|'br'|'tl'|'tr' }) · 끄려면 hud: 'off'(gate-baseline B18 이 끈 까닭을 묻는다).
 * 🏅 게임별 등급(1.50 · 2026-12-27 사용자 «각각의 게임에서 자기만의 그 등급을 표시해줘 · 아이들에게는 동기가 되니») — 첫 화면 알약·판 중 표·판 끝 표·내 티어 창 맨 위는
 *    «이 게임» 등급(gp · gameTierOf)과 «이 게임 안 내 순위»(gRank)다. 모든 게임 합계 티어·전국 순위는 내 티어 창 아래 칸에 그대로 있다. 판이 끝나면 END_MS 동안 «+점수 · 다음까지 N점»을 빈 귀퉁이에 띄운다.
 */
import { tierOf, gameTierOf, gameTierKey, GAME_K, TITLES, TIERS, titleName, showCode, normCode, codeOk, CODE_ABC, XP, WL, wlRes } from './gb-tier-core.js';
/* 배지 그림은 첫 화면 뒤에 따로 받는다(1.33.1 — 하루셈 첫 화면 250KB 상한을 2.9KB 넘김). 받기 전엔 같은 크기 빈칸, 받으면 알약을 다시 그린다 */
let badgeFn = null, badgeP = null;
const tierBadgeSVG = (id, div = 0, cls = '') => (badgeFn ? badgeFn(id, div, cls) : `<i class="gb-tb gb-tb-ph ${cls}" data-tier="${id}" aria-hidden="true"></i>`);
/* 알약이 화면에 보일 때 받는다 — 첫 실행 환영 화면처럼 순위 카드가 안 보이는 첫 화면엔 싣지 않는다(하루셈 첫 화면 측정) · 관찰기 없으면 바로 */
function whenSeen(el) { if (badgeFn || badgeP) return; if (typeof IntersectionObserver === 'undefined') { void loadBadge(); return; }
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting && e.intersectionRect.width > 0)) { io.disconnect(); void loadBadge(); } }); io.observe(el); }
function loadBadge() { return (badgeP ||= import('./gb-tier-badge.js').then((m) => { badgeFn = m.tierBadgeSVG; paintPills(); paintHud(); }).catch(() => {})); }
const divIx = (t) => Math.max(0, ['IV', 'III', 'II', 'I'].indexOf(t.div));   /* IV=0 … I=3 → 배지 아래 별 1~4개 */
import { gbIcon } from './gb-icons.js';
import { hubKey } from './hubnet.js';
import { loadNick } from './gb-nick.js';

/* ── 모양(1.32) — 키트 CSS(gb-ui.css)를 안 읽는 게임(새벽등불)·게임 CSS 가 «.gb-rank button{min-height:0}» 로 덮는 게임(퐁당)에서도 같게.
 *   구성 스타일시트(adoptedStyleSheets)는 CSP style-src 'self' 에 막히지 않는다. 안 되는 옛 브라우저만 <style>. */
const TIER_CSS = `/* 🏅 개인 티어(1.30) — 배지는 학교 순위 머리줄 안(첫 화면 높이 0 추가), 누르면 내 티어 창 */
#gb-tier-layer { z-index: 1001; }
/* 누름 영역 44px(B5) · 겉모양은 28px 알약 — 위아래 −8px 여백으로 머리줄 높이는 거의 그대로 */
.gb-rank button.gb-tier-pill[data-gb="tier"] { display: inline-flex; align-items: center; min-height: 48px; margin: -10px 0; padding: 0; border: 0; background: none; color: var(--gb-text); font: 800 12.5px var(--gb-font); cursor: pointer; white-space: nowrap; position: relative; }
.gb-rank button.gb-tier-pill[data-gb="tier"] > b { display: inline-flex; align-items: center; gap: 4px; min-height: 28px; padding: 1px 10px 1px 7px; border-radius: 999px; border: 2px solid var(--tier); background: color-mix(in srgb, var(--tier) 22%, transparent); }
.gb-rank button.gb-tier-pill[data-gb="tier"] i { font-style: normal; font-size: 11.5px; color: var(--gb-accent); margin-left: 2px; }
button.gb-tier-pill[data-gb="tier"].gain { animation: gb-tier-pop 0.6s ease-out 2; }
button.gb-tier-pill[data-gb="tier"].up > b { background: var(--tier); color: #fff; } button.gb-tier-pill[data-gb="tier"].up .gb-ic { color: #fff; }
@keyframes gb-tier-pop { 50% { transform: scale(1.12); } }
@media (prefers-reduced-motion: reduce) { button.gb-tier-pill[data-gb="tier"].gain { animation: none; } }
.gb-rank-head { flex-wrap: wrap; align-items: center; }
/* 1.40.1 머리줄은 한 줄 — 넘치면 «이번 주»를 접고(data-tight) → 알약 안에서 티어 이름·순위를 두 줄로 쌓고(data-fold=stack) → 순위를 «12.3만위»로 → 그래도면 티어 이름을 접는다(배지 그림·읽어 주기 글에 남음) */
.gb-rank-head > b, .gb-rank-head small { white-space: nowrap; } .gb-rank-head[data-tight] small { display: none; }
button.gb-tier-pill[data-gb="tier"][data-fold] > b { display: inline-grid; grid-template-rows: auto auto; grid-auto-flow: column; column-gap: 4px; row-gap: 0; align-items: center; justify-items: start; }
button.gb-tier-pill[data-gb="tier"][data-fold] > b > .gb-tb, button.gb-tier-pill[data-gb="tier"][data-fold] > b > i:not(.gb-tb) { grid-row: 1 / span 2; }
button.gb-tier-pill[data-gb="tier"][data-fold] > b > span, button.gb-tier-pill[data-gb="tier"][data-fold] > b > em { font-size: 12px; line-height: 13px; margin-left: 0; }
button.gb-tier-pill[data-gb="tier"][data-fold="name"] > b > span { display: none; }
.gb-tier-sheet { max-width: 440px; }
.gb-tier-badge { width: 112px; height: 116px; margin: 0 auto 2px; display: grid; place-items: center; position: relative; }
.gb-tier-badge .gb-tb { width: 112px; height: 116px; filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45)); }
/* 🏅 배지(1.33 · gb-tier-badge.js) — 골드 위는 빛이 숨 쉬고, 전설은 더 세게 · 잠긴 배지는 흑백 */
.gb-tier-badge[data-tier="gold"] .gb-tb, .gb-tier-badge[data-tier="platinum"] .gb-tb, .gb-tier-badge[data-tier="diamond"] .gb-tb, .gb-tier-badge[data-tier="master"] .gb-tb, .gb-tier-badge[data-tier="legend"] .gb-tb { animation: gb-tb-glow 2.4s ease-in-out infinite; }
@keyframes gb-tb-glow { 50% { filter: drop-shadow(0 0 14px var(--tier)) drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45)); } }
.gb-tier-ladder { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; margin: 4px 0 8px; }
.gb-tier-ladder span { display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 4px 0 2px; border-radius: 10px; }
.gb-tier-ladder .gb-tb { width: 34px; height: 35px; } .gb-tier-ladder small { font-size: 10.5px; color: var(--gb-dim); white-space: nowrap; }
.gb-tier-ladder .lock .gb-tb { filter: grayscale(1) brightness(0.55); opacity: 0.7; } .gb-tier-ladder .lock small { opacity: 0.6; }
.gb-tier-ladder .now { background: color-mix(in srgb, var(--gb-gold) 22%, transparent); box-shadow: inset 0 0 0 2px var(--gb-gold); } .gb-tier-ladder .now small { color: var(--gb-text); font-weight: 800; }
.gb-tier-next { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 0 0 6px; font-size: 14px; } .gb-tier-next .gb-tb { width: 30px; height: 31px; filter: grayscale(0.6); } .gb-tier-next b { color: var(--gb-gold); }
.gb-rank button.gb-tier-pill[data-gb="tier"] .gb-tb { width: 22px; height: 23px; margin: -2px 0; } .gb-tb-ph { display: inline-block; }
.gb-tier-reveal { position: fixed; left: 50%; top: 42%; translate: -50% -50%; z-index: 1002; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 16px 30px 14px; border-radius: 22px; pointer-events: none;
  background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--tier) 55%, #10142e), #10142e 75%); box-shadow: 0 0 0 2px var(--tier), 0 0 50px color-mix(in srgb, var(--tier) 70%, transparent); color: #fff; animation: gb-tb-in 2.4s ease-out forwards; }
.gb-tier-reveal .gb-tb { width: 132px; height: 136px; filter: drop-shadow(0 0 16px var(--tier)); } .gb-tier-reveal b { font: 900 28px var(--gb-font); color: var(--gb-gold); } .gb-tier-reveal span { font: 800 16px var(--gb-font); }
@keyframes gb-tb-in { 0% { scale: 0.3; opacity: 0; rotate: -12deg; } 16% { scale: 1.1; opacity: 1; rotate: 4deg; } 26% { scale: 1; rotate: 0deg; } 82% { opacity: 1; } 100% { opacity: 0; scale: 1.05; } }
@media (prefers-reduced-motion: reduce) { .gb-tier-badge .gb-tb, .gb-tier-reveal { animation: none; } }
.gb-rank button.gb-tier-pill[data-gb="tier"] em, .gb-tier-hud em { font-style: normal; font-weight: 900; color: var(--gb-gold, #ffd166); margin-left: 3px; }
.gb-tier-hud em { color: #ffd166; }
.gb-tier-nat { margin: -2px 0 8px; font-size: 15px; } .gb-tier-nat b { color: var(--gb-gold, #ffd166); font-size: 18px; } .gb-tier-nat small { color: var(--gb-dim); font-size: 12.5px; }
/* 🏅 게임 중 티어·전국 순위(1.40) — 누름을 막지 않고(pointer-events none) 작게 · 귀퉁이는 스크립트가 빈 곳을 고른다 */
.gb-tier-hud { position: fixed; z-index: 950; pointer-events: none; display: inline-flex; align-items: center; gap: 3px; height: 26px; padding: 0 9px 0 3px; border-radius: 999px; background: rgba(8, 12, 28, 0.74); border: 1.5px solid var(--tier); color: #fff; font: 800 12px/1 var(--gb-font, system-ui, sans-serif); white-space: nowrap; }
.gb-tier-hud[data-end] { height: 46px; padding: 0 14px 0 6px; gap: 7px; border-width: 2px; border-radius: 16px; font-size: 14px; background: rgba(8, 12, 28, 0.9); animation: gb-tier-pop 0.5s ease-out 1; }
.gb-tier-hud[data-end] .gb-tb { width: 34px; height: 35px; } .gb-tier-hud[data-end] small { display: block; margin-top: 3px; font-size: 12px; font-weight: 700; opacity: 0.92; }
.gb-tier-hud[data-end] u { display: block; height: 4px; margin-top: 3px; border-radius: 3px; background: rgba(255, 255, 255, 0.22); overflow: hidden; text-decoration: none; } .gb-tier-hud[data-end] s { display: block; height: 100%; background: var(--tier); text-decoration: none; }
@media (prefers-reduced-motion: reduce) { .gb-tier-hud[data-end] { animation: none; } }
.gb-tier-game { margin: 0; color: var(--gb-dim); font-weight: 800; font-size: 14px; }
.gb-tier-all { display: flex; align-items: center; gap: 8px; margin: 8px 0; padding: 8px 10px; border-radius: 12px; background: var(--gb-panel); text-align: left; font-size: 14px; } .gb-tier-all .gb-tb { width: 34px; height: 35px; flex: none; } .gb-tier-all b { color: var(--gb-gold); } .gb-tier-all small { display: block; color: var(--gb-dim); font-size: 12.5px; }
.gb-tier-games { list-style: none; margin: 4px 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; } .gb-tier-games li { display: flex; align-items: center; gap: 6px; padding: 4px 8px 4px 4px; border-radius: 8px; background: var(--gb-panel); font-size: 13px; text-align: left; min-width: 0; }
.gb-tier-games .gb-tb { width: 24px; height: 25px; flex: none; } .gb-tier-games span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .gb-tier-games small { white-space: nowrap; color: var(--gb-dim); font-size: 12px; }
.gb-tier-hud .gb-tb { width: 20px; height: 21px; } .gb-tier-hud[hidden] { display: none; }
.gb-tier-hud[data-spot="bl"] { left: max(8px, env(safe-area-inset-left)); bottom: calc(max(8px, env(safe-area-inset-bottom)) + var(--gb-hud-lift, 0px)); }
.gb-tier-hud[data-spot="br"] { right: max(8px, env(safe-area-inset-right)); bottom: calc(max(8px, env(safe-area-inset-bottom)) + var(--gb-hud-lift, 0px)); }
.gb-tier-hud[data-spot="tl"] { left: max(8px, env(safe-area-inset-left)); top: calc(max(8px, env(safe-area-inset-top)) + var(--gb-hud-lift, 0px)); }
.gb-tier-hud[data-spot="tr"] { right: max(8px, env(safe-area-inset-right)); top: calc(max(8px, env(safe-area-inset-top)) + var(--gb-hud-lift, 0px)); }
.gb-tier-title { margin: 0 0 8px; font-weight: 800; color: var(--gb-gold); font-size: 15px; }
.gb-tier-bar { height: 10px; border-radius: 6px; background: var(--gb-panel-2); overflow: hidden; margin: 4px 0 6px; } .gb-tier-bar u { display: block; height: 100%; }
.gb-tier-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 6px 0 10px; }
.gb-tier-stats span { background: var(--gb-panel); border-radius: 10px; padding: 6px 2px; display: flex; flex-direction: column; } .gb-tier-stats b { font-size: 17px; } .gb-tier-stats small { color: var(--gb-dim); font-size: 12px; }
.gb-tier-mycode { display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap; background: var(--gb-panel); border: 1px dashed var(--gb-line); border-radius: 12px; padding: 8px; }
.gb-tier-mycode small { color: var(--gb-dim); } .gb-tier-mycode b { font: 900 22px ui-monospace, Menlo, Consolas, monospace; letter-spacing: 2px; }
.gb-tier-enter { width: 100%; margin: 6px 0; min-height: 48px; font-size: 16px; }
.gb-tier-titles { text-align: left; margin: 8px 0; } .gb-tier-titles summary { cursor: pointer; font-weight: 800; padding: 6px 0; min-height: 32px; }
.gb-tier-titles ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
.gb-tier-titles li { display: flex; align-items: center; gap: 5px; font-size: 13px; padding: 4px 6px; border-radius: 8px; background: var(--gb-panel); color: var(--gb-dim); }
.gb-tier-titles li.on { color: var(--gb-text); background: color-mix(in srgb, var(--gb-gold) 18%, transparent); }
.gb-tier-titles li b { flex: 1; font-size: 13px; } .gb-tier-titles li small { font-size: 12px; opacity: 0.85; } .gb-tier-titles .gb-ic { width: 14px; height: 14px; flex: none; }
.gb-tier-reset { display: block; margin: 6px auto 0; font-size: 12.5px; color: var(--gb-dim); }
.gb-tier-boxes { display: flex; justify-content: center; gap: 4px; margin: 6px 0 10px; }
.gb-tier-boxes b { width: 32px; height: 40px; border-radius: 8px; border: 2px solid var(--gb-line); display: grid; place-items: center; font: 900 20px ui-monospace, Menlo, monospace; background: var(--gb-panel); }
.gb-tier-boxes b:nth-child(4) { margin-right: 10px; }
.gb-tier-keys { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; margin-bottom: 8px; }
.gb-tier-keys button { min-height: 44px; border-radius: 8px; border: 1px solid var(--gb-line); background: var(--gb-panel-2); color: var(--gb-text); font: 800 16px ui-monospace, Menlo, monospace; cursor: pointer; padding: 0; }
.gb-tier-keys button.wide { grid-column: span 8; font-family: var(--gb-font); font-size: 14px; }
.gb-tier-msg { min-height: 20px; margin: 0 0 6px; font-size: 13.5px; color: var(--gb-danger); }
/* 티어 색 — 인라인 style 없이(CSP style-src 'self' 게임) · gb-tier-core.js TIERS 색과 같게 */
[data-tier], [data-tier="bronze"] { --tier: #b0754a; } [data-tier="silver"] { --tier: #9aa7b4; } [data-tier="gold"] { --tier: #e0a920; } [data-tier="platinum"] { --tier: #3fb8a8; }
[data-tier="diamond"] { --tier: #4a8cf0; } [data-tier="master"] { --tier: #9b5de5; } [data-tier="legend"] { --tier: #ff5d73; }
.gb-tier-bar u { background: var(--tier, var(--gb-accent)); }
`;
(function sheetOnce() {
  try {
    if (typeof document === 'undefined' || document.documentElement.dataset.gbTierCss) return;
    document.documentElement.dataset.gbTierCss = '1';
    if ('adoptedStyleSheets' in Document.prototype && typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype) {
      const sh = new CSSStyleSheet(); sh.replaceSync(TIER_CSS); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sh];
    } else { const st = document.createElement('style'); st.textContent = TIER_CSS; document.head.appendChild(st); }
  } catch { /* 모양 없이도 동작은 한다 */ }
})();

export const TIER_URL = 'https://ssam-tier.simssijjang-korea.workers.dev';
const KEY = 'gb.tier';
const MIN_ROUND_MS = 15_000;   // 15초 안에 끝난 판은 안 보낸다(서버 같은 게임 간격 15초와 같게 · 시작·나가기 마구 누르기)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opt = { url: '', game: '', name: '', minMs: MIN_ROUND_MS, hud: '', /** @type {null|{ onHide?: () => ({res:string, vs?:string}|null) }} */ wl: null };
/* ⚔️ 승패제(1.53) — configureTier({ wl: { onHide } }). 게임이 판마다 결과를 말한다: gbFinish(ref, won, { res: 'win'|'loss'|'draw'|'void', vs: 'man'|'bot' }) · 중간에 나감 = gbLeave(ref, { res })
 *   결과를 안 말한 판(res 없음)·무효(void)는 보내지 않는다 — 나간 까닭을 모르는데 «짐»으로 적지 않게. onHide = 탭이 닫힐 때의 결과(null·void 면 안 보냄) */
const outOf = (o) => (o && typeof o === 'object' && wlRes(o.res) ? { res: o.res, vs: o.vs === 'man' ? 'man' : 'bot' } : null);

/** 선택: configureTier({ game: 'id', name: '게임 이름' }) — 안 부르면 허브 키·문서 제목에서 읽는다 */
export function configureTier(o) { Object.assign(opt, o || {}); if (o?.wl && typeof document !== 'undefined') setTimeout(() => { if (wlq().length) void wlGo(); }, 1200); }

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장 막힘 — 이번 화면만 */ } };
export const tierState = load();   // { code, xp, plays, wins, games, days, streak, bestStreak, topGame, titles[], nick, at }
let pending = null, lastGain = null, pillEls = new Set(), endUntil = 0;
const END_MS = 9000;   // 판 끝 표가 떠 있는 시간
const myGp = () => (tierState.gpGame === gameId() ? tierState.gp : undefined);   // 같은 주소에 게임이 둘이면 앞 게임 점수를 이 게임 것으로 보이지 않게
const gt = () => gameTierOf(myGp() || 0);   // 이 게임 등급
const num = (v) => Math.max(0, Math.min(1e9, Math.floor(Number(v) || 0)));

function baseUrl() {
  if (opt.url) return opt.url;
  try {
    const q = new URLSearchParams(location.search).get('tier');
    if (q && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(q)) { sessionStorage.setItem('gb.tier.url', q); return q; }
    const s = sessionStorage.getItem('gb.tier.url'); if (s) return s;
  } catch { /* */ }
  if (typeof navigator !== 'undefined' && navigator.webdriver) return '';   // 자동 시험은 진짜 서버에 안 간다
  return TIER_URL;
}
function gameId() {
  if (opt.game) return opt.game;
  const k = String(hubKey('x')).split('.hub')[0];
  if (k && k !== 'gb' && /^[a-z0-9-]+$/.test(k)) return k;
  return String(location.hostname.split('.')[0] || 'game').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'game';
}
const gameName = () => opt.name || String(document.title || '').split(/\s[—–|-]\s|[:|]/)[0].trim().slice(0, 24);

async function call(path, body) {
  const u = baseUrl(); if (!u) return null;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch(u + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal, keepalive: true } : { signal: ctl.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}
let gen = 0;   // 상태 세대 — 조회를 기다리는 사이 판 정산·잇기가 먼저 반영됐으면 늦은 조회는 버린다
/** 사라진 코드(다른 코드로 합쳐짐) — 그 프로필의 등급·순위·목록도 함께 지운다 */
function forget() { for (const k of Object.keys(tierState)) delete tierState[k]; lastGain = null; gen++; save(tierState); paintPills(); paintHud(); }
function take(j) {
  if (!j || !j.ok) return false; gen++;
  for (const k of ['xp', 'plays', 'wins', 'games', 'days', 'streak', 'bestStreak', 'topGame']) if (k in j) tierState[k] = Math.max(0, Math.floor(Number(j[k]) || 0));
  if (Array.isArray(j.titles)) tierState.titles = j.titles.filter((t) => typeof t === 'string').slice(0, 40);
  if (typeof j.nick === 'string') tierState.nick = j.nick.slice(0, 24);
  if (j.code && codeOk(j.code)) tierState.code = j.code;
  if ('gp' in j && j.game === gameId()) { tierState.gp = num(j.gp); tierState.gpGame = j.game; if (rankOk(j.gRank, j.gTotal)) { tierState.gRank = Number(j.gRank); tierState.gTotal = Number(j.gTotal); } else { delete tierState.gRank; delete tierState.gTotal; } }
  if (Array.isArray(j.list)) tierState.list = j.list.slice(0, 30).map((g) => ({ game: String(g?.game || '').slice(0, 40), name: String(g?.name || '').slice(0, 24), gp: num(g?.gp), ...(rankOk(g?.gRank, g?.gTotal) ? { gRank: Number(g.gRank), gTotal: Number(g.gTotal) } : {}) }));
  // 숫자로만(응답 글자가 innerHTML 에 들어가지 않게) · 순위가 없거나 엉터리인 응답이면 옛 순위를 지운다(안 지우면 낡은 «전국 N위»가 계속 — 교차검증 codex·grok·meta)
  if (rankOk(j.rank, j.total)) { tierState.rank = Number(j.rank); tierState.total = Number(j.total); } else { delete tierState.rank; delete tierState.total; }
  tierState.at = Date.now(); save(tierState); paintPills(); paintHud(); return true;
}

/* ── 판 시작·끝 (gb-school 이 부른다) ─────────────────────────── */
export function tierStart() { flush(false); pending = { at: Date.now() }; endUntil = 0; hudSync(); paintHud(); }
export function tierEnd(won, o) { flush(!!won, o); }
/** 승패제 — 판 밖에서 뒤늦게 밝혀진 결과(창이 꺼져 못 보낸 판을 다음에 켰을 때) */
export function tierReport(o) { const r = outOf(o); if (r) { wlPut(r, false); return wlGo(); } return reportP; }
/** 첫 화면(순위 카드)이 다시 보였다 = 판이 끝났다. gbFinish 를 안 부르는 게임(이용권 없는 판은 정산을 건너뜀 — 냥장난 카페 2026-11-15 배포본 실측: 한 판 끝내도 요청 0)도 여기서 보낸다(이김 여부는 모름 → 기본 점수) */
export function tierHomeSeen() { if (pending && Date.now() - pending.at >= opt.minMs) flush(false); else hudSync(); }
/* 승패제 보낼 것 — 먼저 적어 두고, 서버가 받았다고 할 때 지운다: 창이 닫혀도·인터넷이 끊겨도·15초 간격에 걸려도 이긴 판·진 판이 안 사라진다. rid = 같은 판을 두 번 세지 않게(서버가 본다) */
const WLQ = () => `gb.tier.wlq.${gameId()}`;
const wlq = () => { try { const q = JSON.parse(localStorage.getItem(WLQ()) || '[]'); return Array.isArray(q) ? q.filter((x) => x && outOf(x) && typeof x.rid === 'string').slice(-20) : []; } catch { return []; } };
const wlqSave = (q) => { try { if (q.length) localStorage.setItem(WLQ(), JSON.stringify(q.slice(-20))); else localStorage.removeItem(WLQ()); } catch { /* 저장 막힘 */ } };
function wlPut(r, won) { wlqSave([...wlq(), { ...r, won: r.res === 'win' || (r.res === 'draw' && !!won), rid: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}` }]); }   // @allow-math-random (기록 번호 — 판 계산과 무관)
let wlT = 0;
async function wlDrain() {
  for (let k = 0; k < 20; k++) {
    const it = wlq()[0]; if (!it) return;
    const j = await report(it.won, { ...outOf(it), rid: it.rid }); if (!j) return;   // 못 보냈다 — 다음 판·다음에 켤 때 다시
    if (j.ok && j.why === 'fast') { clearTimeout(wlT); wlT = setTimeout(wlGo, XP.minGapSec * 1000 + 1000); return; }
    wlqSave(wlq().filter((x) => x.rid !== it.rid));
  }
}
/** 탭 여럿이 같은 것을 함께 보내지 않게 한 탭씩 */
const wlOne = () => (navigator.locks?.request ? navigator.locks.request(WLQ(), wlDrain) : wlDrain());
function wlGo() { reportP = reportP.then(wlOne).catch(() => {}); return reportP; }
function flush(won, o) {
  const p = pending; pending = null; hudSync();
  if (opt.wl) { const r = p && outOf(o); if (r && !(r.res === 'draw' && Date.now() - p.at < opt.minMs)) { wlPut(r, won); void wlGo(); } return; }
  if (!p || Date.now() - p.at < opt.minMs) return;
  reportP = reportP.then(() => report(won)).catch(() => {});   // 차례대로 — 앞 판 응답이 늦게 와 뒤 판 점수를 덮지 않게(교차검증 codex)
}
let reportP = Promise.resolve();
async function report(won, r = null) {
  if (!await tryWant()) return null;   // 링크로 온 사람이 아직 확인 안 됐다 — 앞 사람 코드로 적지 않는다
  const code0 = tierState.code || '', beforeTitles = [...(tierState.titles || [])];
  const j = await call('/v1/play', { code: code0, game: gameId(), name: gameName(), won: !!won, nick: loadNick() || '', ...(r || {}) });
  if ((tierState.code || '') !== code0) return j;   // 기다리는 사이 다른 코드로 이었다 — 옛 코드 응답이 새 기록을 덮지 않게
  if (j && !j.ok && j.why === 'nocode') { forget(); return report(won, r); }   // 코드가 사라졌으면(합쳐짐) 새로
  if (!take(j)) return j;
  if (j.why === 'fast' || j.why === 'dup') return j;
  lastGain = { n: r && Number(j.gpGained) < 0 ? -num(-Number(j.gpGained)) : num(j.gpGained ?? j.gained),   /* 숫자로만 — 응답 글자가 innerHTML 에 들어가지 않게(교차검증 codex) */ up: num(j.gpGained) > 0 && gameTierKey(myGp() || 0) !== gameTierKey((myGp() || 0) - num(j.gpGained)), titles: (j.newTitles || []).filter((t) => !beforeTitles.includes(t)), at: Date.now(), shown: false };
  paintPills();
  if (!pending) { endUntil = Date.now() + END_MS; hudSync(); paintHud(); }   // 이미 다음 판을 시작했으면 판 중 표 그대로
  if (lastGain.up) revealBadge();
  return j;
}
/** 승급 — 새 배지가 화면 가운데 반짝이며 나타난다(2.4초 · 누름을 막지 않는다) · 2026-11-17 «멋진 배지 · 갖고 싶게» */
function revealBadge() {
  if (typeof document === 'undefined' || document.querySelector('.gb-tier-reveal')) return;
  const t = gt(), el = document.createElement('div'); el.className = 'gb-tier-reveal'; el.dataset.tier = t.id; el.setAttribute('role', 'status');
  el.innerHTML = `${tierBadgeSVG(t.id, divIx(t), 'big')}<b>승급!</b><span>${esc(t.label)} 배지</span>`;
  document.body.append(el); setTimeout(() => el.remove(), 2400);
}
// 탭을 닫으면 진행 중 판을 보낸다(응답은 못 받는다)
addEventListener('pagehide', (e) => {
  if (e.persisted || !pending) return;
  if (opt.wl) { const r = outOf(opt.wl.onHide?.()); if (r && !(r.res === 'draw' && Date.now() - pending.at < opt.minMs)) wlPut(r, false); pending = null; return; }   // 적어 두고 다음에 켤 때 보낸다 — 비컨은 답을 못 받아 새 기기의 코드도, 받았는지도 알 수 없다
  if (Date.now() - pending.at < opt.minMs) return;
  const u = baseUrl(); pending = null; if (!u || !navigator.sendBeacon) return;
  try { navigator.sendBeacon(u + '/v1/play', new Blob([JSON.stringify({ code: want || tierState.code || '', game: gameId(), name: gameName(), won: false, nick: loadNick() || '' })], { type: 'text/plain' })); } catch { /* */ }
});

/* ── 다른 기기 코드로 잇기 ─────────────────────────────────── */
export async function tierLink(code) {
  const c = normCode(code); if (!codeOk(c)) return { ok: false, why: 'code' };
  setWant('');   // 손으로 넣은 코드가 먼저다
  if (c === tierState.code) return { ok: true, same: true };
  await reportP;   // 끝난 판이 아직 가는 중이면 먼저 지금 코드에 적고 나서 잇는다(안 기다리면 그 판이 새 코드에 적혔다)
  return linkNow(c);
}
async function linkNow(c) {
  const j = await call('/v1/link', { code: c, from: tierState.code || '', game: gameId() });
  if (!j) return { ok: false, why: 'net' };
  if (!j.ok) return j;
  for (const k of Object.keys(tierState)) delete tierState[k];
  tierState.code = c; take(j); return j;
}
/* 선행쌤 링크가 준 코드는 이어질 때까지 따로 적어 둔다 — 잇기 요청이 한 번 실패하면 주소에서 이미 지워져 그 뒤 판이 앞 사람 코드에 적혔다(1.50.2 · 2026-12-28 스쿨 스타즈 교차검증) */
const WANT = 'gb.tier.want'; let want = ''; try { const w = localStorage.getItem(WANT) || ''; if (codeOk(w)) want = w; } catch { /* */ }
function setWant(c) { want = c; try { if (c) localStorage.setItem(WANT, c); else localStorage.removeItem(WANT); } catch { /* 이번 화면만 */ } }
/** true = 지금 코드를 써도 된다 · false = 아직 못 이었다(다음 판·첫 화면에서 다시) */
async function tryWant() {
  const c = want; if (!c) return true;
  if (c === tierState.code) { setWant(''); return true; }
  const r = await linkNow(c); if (want !== c) return !want;
  if (r.ok || r.why === 'nocode' || r.why === 'code') { setWant(''); return true; }   // 없는 코드면 쓰던 코드 그대로
  return false;
}
const settleWant = () => (reportP = reportP.then(tryWant).catch(() => {}));   // 판 기록과 같은 줄에 세운다
// 선행쌤 링크가 붙여 준 #gbt=코드 / ?gbt=코드 — 받아 두고 주소에서 지운다
(function intake() {
  try {
    const u = new URL(location.href), h = new URLSearchParams(u.hash.slice(1));
    const v = h.get('gbt') || u.searchParams.get('gbt'); if (!v) { if (want) void settleWant(); return; }
    h.delete('gbt'); u.searchParams.delete('gbt');
    const hash = h.toString(); history.replaceState(history.state, '', u.pathname + (u.search || '') + (hash ? '#' + hash : ''));
    const c = normCode(v); if (codeOk(c)) setWant(c === tierState.code ? '' : c); if (want) void settleWant();
  } catch { /* */ }
})();
// 다른 기기에서 쌓은 것 — 첫 화면에서 10분에 한 번 새로 받는다
export async function tierRefresh(force = false) {
  if (want) await settleWant();
  if (!tierState.code || (!force && myGp() !== undefined && Date.now() - (tierState.at || 0) < 600_000)) return;   // gp 가 없으면(1.50 전 기기) 바로 받는다
  const code0 = tierState.code, gen0 = gen;
  const j = await call(`/v1/me?code=${encodeURIComponent(code0)}&game=${encodeURIComponent(gameId())}`);
  if (tierState.code !== code0 || gen !== gen0) return;   // 기다리는 사이 코드를 바꿨다 — 늦은 응답이 새 코드를 지우거나 덮지 않게(교차검증 codex·gemini)
  if (j && !j.ok && j.why === 'nocode') { forget(); return; }
  take(j);
}

/* ── 첫 화면 배지(학교 순위 카드 머리줄) ──────────────────────── */
export function tierPillHTML() {
  const t = gt(), g = lastGain && !lastGain.shown && Date.now() - lastGain.at < 120_000 ? lastGain : null;
  const label = g?.up ? `승급! ${t.label}` : t.label, rk = rankText();
  return `<button type="button" class="gb-tier-pill${g?.up ? ' up' : ''}${g ? ' gain' : ''}" data-gb="tier" data-gb-rank="1" data-tier="${t.id}" aria-label="이 게임 내 티어 ${esc(t.label)}${rk ? ` · 이 게임 ${rk}` : ''} — 눌러서 칭호·내 코드 보기"><b>${tierBadgeSVG(t.id, divIx(t), 'sm')}<span>${esc(label)}</span>${rk ? `<em>${rk}</em>` : ''}${g && g.n ? `<i>${g.n > 0 ? '+' : ''}${g.n}</i>` : ''}</b></button>`;
}
/** paintRank 가 innerHTML 을 새로 쓴 뒤 부른다 */
export function bindTierPill(root) {
  const b = root?.querySelector('[data-gb="tier"]'); if (!b) return;
  b._gbHtml = tierPillHTML(); pillEls.add(b); b.addEventListener('click', () => openTier()); whenSeen(b); watchHead(b);
  if (lastGain && !lastGain.shown && b.classList.contains('gain')) setTimeout(() => { if (lastGain) lastGain.shown = true; }, 6000);
  void tierRefresh();
}
function paintPills() {
  for (const b of [...pillEls]) {
    if (!b.isConnected) { pillEls.delete(b); continue; }
    const html = tierPillHTML(); if (b._gbHtml === html) continue;   /* 그대로면 갈아 끼우지 않는다 — 머리줄을 또 재게 된다(1.42.1 첫 화면 렉) */
    const tmp = document.createElement('div'); tmp.innerHTML = html; const nb = tmp.firstElementChild; nb._gbHtml = html;
    b.replaceWith(nb); pillEls.delete(b); pillEls.add(nb); nb.addEventListener('click', () => openTier()); whenSeen(nb); fitHead(nb);   // 바꿔 낀 알약을 다시 지켜본다(옛 알약 관찰은 떨어져 나간다)
  }
}

/* ── 전국 순위 글자 ─────────────────────────────────────────── */
const fmtN = (n) => Math.max(0, Math.floor(Number(n) || 0)).toLocaleString('ko-KR');
/** 순위 숫자가 멀쩡한가 — 양의 안전한 정수 · 순위 ≤ 전체(«Infinity»·글자·음수는 버린다 — 교차검증 codex) */
function rankOk(r, t) { const a = Number(r), b = Number(t); return Number.isSafeInteger(a) && Number.isSafeInteger(b) && a > 0 && b >= a; }
/** 이 게임 안에서 내 순위(1.50 · 2026-12-27 «그 게임내 랭킹 확인 자기에게 보이게») — 모든 게임 합계 순위는 내 티어 창 아래 칸 */
const gRankOk = () => myGp() !== undefined && rankOk(tierState.gRank, tierState.gTotal);
function rankText() { return gRankOk() ? `전국 ${fmtN(tierState.gRank)}위` : ''; }
/** 좁을 때 쓰는 짧은 순위 — 1만 넘으면 «12.3만위»(정확한 수는 읽어 주기 글·내 티어 창) */
function rankShort() { if (!gRankOk()) return ''; const r = Number(tierState.gRank); return r >= 10000 ? `전국 ${(Math.floor(r / 1000) / 10).toLocaleString('ko-KR')}만위` : rankText(); }

/* ── 머리줄 한 줄 맞추기(1.40.1 · 2026-12-10 타자왕국 폰 «이번/주» 두 줄 — 여섯 자리 순위면 머리줄이 두 줄이 돼 첫 화면 시작 단추가 밀린다) ── */
function headWraps(h) {
  const t = h.firstElementChild; if (!t) return false; const tb = t.getBoundingClientRect().bottom;
  return [...h.children].some((c) => { const r = c.getBoundingClientRect(); return r.height > 0 && (r.top + r.bottom) / 2 > tb; });
}
/** 맞춘 뒤의 머리줄 크기·순위·티어가 그대로면 다시 안 맞춘다(1.42.1 · 2026-12-11 타자왕국·셈왕국 «처음 들어갈 때 렉» — 지켜보기(ResizeObserver)의 첫 알림이
 *  방금 맞춘 머리줄을 또 맞춰 강제 배치를 최대 5번 더 했다). 글꼴이 늦게 와 높이가 바뀌면 열쇠가 달라져 다시 맞춘다 */
const fitKey = (h, b) => `${h.clientWidth}x${h.offsetHeight}|${rankText()}|${b.dataset.tier || ''}`;
function fitHead(b) {
  const h = b && b.isConnected && b.closest('.gb-rank-head'); if (!h) return;
  if (b._gbFit && b._gbFit === fitKey(h, b)) return;
  fitRun(h, b); b._gbFit = fitKey(h, b);
}
let fitLast = null;   /* { k, tight, fold, short } — 같은 폭·같은 글자의 머리줄을 새로 끼우면 지난 결과를 얹고 한 번만 잰다(카드가 «불러오는 중»→순위로 다시 그려질 때) */
function fitRun(h, b) {
  const em = b.querySelector('em');
  delete h.dataset.tight; delete b.dataset.fold; if (em) em.textContent = rankText();
  const k = `${h.clientWidth}|${h.textContent}`;
  if (fitLast && fitLast.k === k) {
    if (fitLast.tight) h.dataset.tight = '1'; if (fitLast.fold) b.dataset.fold = fitLast.fold; if (em && fitLast.short) em.textContent = rankShort();
    if (!headWraps(h)) return;
    delete h.dataset.tight; delete b.dataset.fold; if (em) em.textContent = rankText();
  }
  fitSteps(h, b, em);
  fitLast = { k, tight: !!h.dataset.tight, fold: b.dataset.fold || '', short: !!em && em.textContent !== rankText() };
}
function fitSteps(h, b, em) {
  if (!headWraps(h)) return;
  h.dataset.tight = '1'; if (!headWraps(h) || !em) return;
  b.dataset.fold = 'stack'; if (!headWraps(h)) return;
  em.textContent = rankShort(); if (!headWraps(h)) return;
  b.dataset.fold = 'name';
}
let headRO = null;
function watchHead(b) {
  fitHead(b); const h = b.closest('.gb-rank-head'); if (!h || typeof ResizeObserver !== 'function') return;
  if (!headRO) headRO = new ResizeObserver((es) => { for (const e of es) { const p = e.target.querySelector('[data-gb="tier"]'); if (p) fitHead(p); } });
  headRO.observe(h);   /* 숨었다 보일 때·화면 폭이 바뀔 때 다시 맞춘다 */
}

/* ── 게임 중 티어·전국 순위(1.40 · 2026-12-10 «게임중에도») ──────────
 *   판 시작(tierStart)~끝(flush) 사이에만 · 첫 화면 알약이 보이면 숨는다(같은 것 둘) · 누름을 막지 않는다(pointer-events none)
 *   자리: configureTier({hud}) 가 있으면 거기, 없으면 왼아래→오른아래→왼위→오른위 중 단추·글자가 없는 곳(2초마다 다시 본다 — 게임 화면이 바뀐다) */
let hud = null, hudTimer = 0;
const SPOTS = ['bl', 'br', 'tl', 'tr'];
const HIT = 'button, a[href], input, textarea, select, label, [role="button"], [contenteditable=""], [contenteditable="true"], img, svg, video, meter, progress, [role="meter"], [role="progressbar"], [data-gb-keep]';
function pillSeen() {
  for (const b of pillEls) {
    if (!b.isConnected) continue;
    const r = b.getBoundingClientRect(); if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
    const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
    if (top && (top === b || b.contains(top))) return true;
  }
  return false;
}
/** 표 자리 밑에 단추·글자·그림이 있나(캔버스·빈 판은 괜찮다) */
/* 재는 동안만 모든 요소를 누를 수 있게 — 게임 HUD 층은 흔히 pointer-events:none 이라 elementFromPoint 가 그 글자를 건너뛰고 캔버스를 돌려줬다(2026-12-14 TR-11c 영단어 사냥 «브론즈 IV»가 금화 «40»을 덮음) */
/* 1.43.1: <style> 요소는 엄격한 CSP(style-src 'self')가 막는다 — 배포본마다 콘솔 오류 + 누름이 안 켜져 이 고침이 통째로 꺼졌다(2026-12-14 도깨비 서킷 · tests/tier-csp) → 만든 시트(adoptedStyleSheets · CSSOM 은 CSP 가 안 막는다) */
const PE_CSS = 'body *:not(.gb-tier-hud):not(.gb-tier-hud *) { pointer-events: auto !important; }';
let peSheet = null;
function hitAll(on) {
  try {
    if ('adoptedStyleSheets' in Document.prototype && typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype) {
      if (!peSheet) { peSheet = new CSSStyleSheet(); peSheet.replaceSync(PE_CSS); }
      const a = document.adoptedStyleSheets.filter((x) => x !== peSheet); document.adoptedStyleSheets = on ? [...a, peSheet] : a;
    } else {   // 옛 사파리(16.3↓) — 시트를 못 만들면 <style>(CSP 없는 곳에서만 먹는다)
      if (!peSheet) { peSheet = document.createElement('style'); peSheet.textContent = PE_CSS; }
      if (on) document.head.appendChild(peSheet); else peSheet.remove();
    }
  } catch { /* 못 켜도 재기는 한다(누름 없는 글자만 못 본다) */ }
}
function spotBusy(el) {
  const r = el.getBoundingClientRect(); if (!r.width) return false;
  const P = 4;   // (부르는 쪽 placeHud 가 hitAll 을 켜 둔다)  4px 넓혀 귀퉁이까지 잰다 — 가운데 다섯 점만 보면 단추 모서리에 몇 px 걸친 자리를 «비었다»고 했다(2026-12-12 TR-11b)
  for (const [fx, fy] of [[0.1, 0.5], [0.5, 0.5], [0.9, 0.5], [0.5, 0.1], [0.5, 0.9], [0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x = r.left - P + (r.width + 2 * P) * fx, y = r.top - P + (r.height + 2 * P) * fy; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return true;
    /* 맨 위 하나만 보지 않고 그 자리 층 전부 — 판 전체를 덮는 빈 층(말풍선 층·어둠막)이 맨 위면 그 아래 글자를 못 봤다 */
    for (const t of document.elementsFromPoint(x, y)) {
      if (t === document.body || t === document.documentElement || t.tagName === 'CANVAS' || t === el || el.contains(t)) continue;
      if (t.closest(HIT)) return true;
      for (const n of t.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true;
      /* 글자 칸(금화 «img + 40» 같은 작은 상자) — 잰 점이 글자 사이 빈틈에 떨어져도 찬 자리 · 판 전체 층(#hud inset 0)은 화면 ¼ 넘어 빼고 */
      const q = t.getBoundingClientRect(); if (q.width * q.height < innerWidth * innerHeight * 0.25 && t.textContent.trim()) return true;
    }
  }
  return false;
}
/* 🔴 «모든 요소 누를 수 있게»는 한 번 켜서 자리를 다 보고 한 번 끈다 — 자리마다 켰다 끄면 그때마다 화면 전체 모양을 다시 셈한다
 *   (2026-12-22 타자왕국·셈왕국 «렉 걸린다»: 웨일북급에서 판 시작·돌아가기마다 1~2초 굳음) 🔒 타자왕국·셈왕국 tools/school-laptop.mjs «판 시작» */
function placeHud(tick) {
  if (SPOTS.includes(opt.hud)) { hud.dataset.spot = opt.hud; return; }
  if (tick && layerSig() === lastSig && ++sigSkips <= 5) return;
  hitAll(true);
  try { pickSpot(); } finally { hitAll(false); }
  lastSig = layerSig(); sigSkips = 0;
}
/* 2초 시계는 화면 층이 그대로면 다시 재지 않는다(많아야 12초에 한 번) — 재는 동안 켜고 끄는 시트가 화면 전체 모양을 두 번 다시 셈해
 *   판 중에 2초마다 끊겼다(2026-12-30 골든 휘슬 네이버 앱: CPU 4배에서 매번 150ms). 여기서는 속성만 읽는다 — 자리·크기를 물으면 그 자체가 셈이다 */
let lastSig = '', sigSkips = 0;
function layerSig() {
  let s = `${innerWidth}x${innerHeight}${hud.dataset.spot}${hud.hidden}`, n = 0;
  const walk = (el, d) => { for (const c of el.children) { if (c === hud || ++n > 240) continue; s += `|${c.getAttribute('class') || ''}${c.hidden ? '-' : '+'}${c.style?.display || ''}${c.childElementCount}`; if (d) walk(c, d - 1); } };
  walk(hud.parentNode, 2); return s;
}
function pickSpot() {
  const cur = hud.dataset.spot; if (cur && !spotBusy(hud)) return;
  hud.style.setProperty('--gb-hud-lift', '0px');
  for (const s of SPOTS) { hud.dataset.spot = s; if (!spotBusy(hud)) return; }
  // 네 귀퉁이가 다 찼으면 아래 둘은 올리고 위 둘은 내려 판 위 빈 곳을 찾는다(2026-12-12 미로탈출 세로 폰 — 왼아래로 물러나 «빛가루» 단추를 덮었다)
  for (let lift = 12; lift < innerHeight * 0.45; lift += 12) {
    hud.style.setProperty('--gb-hud-lift', `${lift}px`);
    for (const s of SPOTS) { hud.dataset.spot = s; if (!spotBusy(hud)) return; }
  }
  hud.style.setProperty('--gb-hud-lift', '0px'); hud.dataset.spot = 'bl'; hud.hidden = true;   // 1.47.3 그래도 없으면 숨는다 — 왼아래로 물러나 보기 글자를 계속 덮었다(2026-12-25 글빛 정령단 세로 폰 대결 «4번 보기») · 2초 뒤 빈 곳이 생기면 다시 뜬다
}
function paintHud() {
  if (!hud) return;
  const t = gt(), rk = rankText(), end = !pending && Date.now() < endUntil;
  hud.dataset.tier = t.id;
  if (end) {   // 판 끝 — 얼마 얻었고 다음까지 얼마인지(한 줄 더 크게)
    const g = lastGain?.n || 0, next = t.toNext ? `다음 ${t.nextLabel}까지 ${t.toNext}점` : '가장 높은 등급!';
    hud.dataset.end = '1'; hud.setAttribute('aria-label', `이 게임 내 티어 ${t.label}${g ? ` · ${Math.abs(g)}점 ${g > 0 ? '얻음' : '잃음'}` : ''} · ${next}`);
    hud.innerHTML = `${tierBadgeSVG(t.id, divIx(t), 'sm')}<span>${esc(t.label)}${g ? ` <em>${g > 0 ? '+' : ''}${g}</em>` : ''}${rk ? ` <em>${rk}</em>` : ''}<small>${esc(next)}</small><u><s></s></u></span>`;
    hud.querySelector('s').style.width = `${Math.round(t.pct * 100)}%`; return;
  }
  delete hud.dataset.end; hud.setAttribute('aria-label', `이 게임 내 티어 ${t.label}${rk ? ` · 이 게임 ${rk}` : ''}`);
  hud.innerHTML = `${tierBadgeSVG(t.id, divIx(t), 'sm')}<span>${esc(t.label)}</span>${rk ? `<em>${rk}</em>` : ''}`;
}
/** 판 중이면 보이고(자리 고르기), 아니면 숨긴다 */
export function hudSync(tick = false) {
  if (typeof document === 'undefined' || !document.body) return;
  const live = !!pending || Date.now() < endUntil;
  const on = live && opt.hud !== 'off' && !document.hidden && !pillSeen();
  // 판 중이면 표가 잠깐 숨어 있어도 다시 보기 시계는 돈다 — 알약이 보이는 채로 시작한 판은 시계가 없어 게임 화면으로 가도 표가 안 떴다(교차검증 codex)
  if (live && !hudTimer) hudTimer = setInterval(() => hudSync(true), 2000);
  if (!live && hudTimer) { clearInterval(hudTimer); hudTimer = 0; }
  if (!on) { if (hud) hud.hidden = true; return; }
  if (!hud) { hud = document.createElement('div'); hud.className = 'gb-tier-hud'; hud.dataset.gb = 'tier-hud'; hud.setAttribute('role', 'status'); paintHud(); void loadBadge(); }
  const fs = document.fullscreenElement, host = fs && fs !== document.documentElement && fs !== document.body && !/^(CANVAS|VIDEO|IMG|IFRAME|OBJECT|EMBED)$/.test(fs.tagName) ? fs : document.body;   // 게임 칸만 전체 화면이면 그 안에(밖은 안 보인다)
  if (hud.parentNode !== host) host.appendChild(hud);
  const was = hud.hidden; hud.hidden = false; placeHud(tick && !was);
}
/* 화면을 돌리거나 눌러서 단추가 새로 나오면 2초 시계를 기다리지 않고 바로 비킨다 — 주차탈출 작은 폰에서 «되돌리기»·«힌트»를 잠깐 덮었다(1.50.3 · 2026-12-28)
 *   누를 때마다 자리를 다 다시 재면 느린 노트북이 굳는다(hitAll) → 단추 상자와 겹쳤을 때만 다시 고른다 */
let nudgeT = 0;
function onBtn() {
  const h = hud.getBoundingClientRect();
  for (const b of document.querySelectorAll('button, [role="button"], a[href]')) { const q = b.getBoundingClientRect(); if (q.width && q.height && q.left < h.right && q.right > h.left && q.top < h.bottom && q.bottom > h.top) return true; }
  return false;
}
if (typeof addEventListener === 'function') {
  addEventListener('resize', () => { if (!hud || !hudTimer) return; hud.hidden = true; clearTimeout(nudgeT); nudgeT = setTimeout(() => { nudgeT = 0; hudSync(); }, 160); });
  addEventListener('click', () => { if (!hud || hud.hidden || !hudTimer || nudgeT) return; nudgeT = setTimeout(() => { nudgeT = 0; if (hud && !hud.hidden && onBtn()) hudSync(); }, 120); }, true);
}

/* ── 내 티어 창 ────────────────────────────────────────────── */
let layer = null;
function sheet(html) {
  if (!layer) { layer = document.createElement('div'); layer.id = 'gb-tier-layer'; document.body.appendChild(layer); layer.addEventListener('click', (e) => { if (e.target === layer) closeTier(); }); }
  layer.innerHTML = `<div class="gb-sheet gb-tier-sheet" role="dialog" aria-modal="true" aria-label="내 티어">${html}</div>`;
  layer.hidden = false; return layer;
}
export function closeTier() { if (layer) { layer.hidden = true; layer.innerHTML = ''; } }
export function openTier(view = 'main', _ready = false, _fresh = false) {
  if (!badgeFn && !_ready) { void loadBadge().then(() => openTier(view, true, _fresh)); return; }   // 배지 그림을 받은 뒤 연다(보통 이미 받아 둠 · 못 받으면 빈칸으로라도 연다)
  const s = tierState, t = gt(), all = tierOf(s.xp || 0), got = new Set(s.titles || []);
  if (lastGain) lastGain.shown = true;
  if (view === 'enter') return openEnter();
  // 내 게임 목록은 열 때 새로 받는다 — 받는 사이 아이가 닫거나 코드 넣기로 갔으면 안 그린다
  if (!_fresh && s.code) { const snap = () => JSON.stringify([s.code, s.gp, s.xp, s.rank, s.total, s.gRank, s.gTotal, s.list]), had = snap(); void tierRefresh(true).then(() => {
    if (snap() === had || !layer || layer.hidden || !layer.querySelector('[data-tier-main]') || layer.querySelector('details[open], button:active')) return;
    const act = document.activeElement?.closest?.('#gb-tier-layer') ? document.activeElement.dataset.act : '', box = layer.querySelector('.gb-sheet'), y = box?.scrollTop || 0;
    openTier('main', true, true); const nb = layer.querySelector('.gb-sheet'); if (nb) nb.scrollTop = y; if (act) layer.querySelector(`[data-act="${act}"]`)?.focus();   // 다시 그려도 초점·내린 자리는 그대로
  }); }
  const top = (s.titles || [])[0], id = gameId();
  const mine = (Array.isArray(s.list) ? s.list : []).filter((g) => g.game !== id && g.name).slice(0, 20).map((g) => { const x = gameTierOf(g.gp); return `<li>${tierBadgeSVG(x.id, divIx(x), 'sm')}<span>${esc(g.name)}</span><small>${esc(x.label)}${rankOk(g.gRank, g.gTotal) ? ` · ${fmtN(g.gRank)}위` : ''}</small></li>`; }).join('');
  const titles = TITLES.slice().reverse().map((x) => `<li class="${got.has(x.id) ? 'on' : ''}">${got.has(x.id) ? gbIcon('check') : gbIcon('lock')}<b>${esc(x.name)}</b><small>${esc(x.how)}</small></li>`).join('');
  const stats = [['판', s.plays], ['이김', s.wins], ['해 본 게임', s.games], ['연속', s.streak ? `${s.streak}일` : 0]].map(([k, v]) => `<span><b>${esc(v ?? 0)}</b><small>${k}</small></span>`).join('');
  const code = s.code ? showCode(s.code) : '';
  const L = sheet(`
    <div class="gb-tier-badge" data-tier="${t.id}">${tierBadgeSVG(t.id, divIx(t), 'big')}</div>
    <p class="gb-tier-game" data-tier-main>${esc(gameName() || '이 게임')} 등급</p>
    <h2>${esc(t.label)}</h2>
    ${gRankOk() ? `<p class="gb-tier-nat" data-tier-grank>이 게임 전국 <b>${fmtN(s.gRank)}위</b> <small>${fmtN(s.gTotal)}명 중 · 상위 ${Math.max(1, Math.min(100, Math.ceil((s.gRank / s.gTotal) * 100)))}%</small></p>` : ''}
    <div class="gb-tier-ladder" aria-label="배지 7단계">${TIERS.map((x, k) => `<span class="${k < t.i ? 'got' : k === t.i ? 'now' : 'lock'}">${tierBadgeSVG(x.id, k < t.i ? 3 : k === t.i ? divIx(t) : 0, 'sm')}<small>${esc(x.name)}</small></span>`).join('')}</div>
    ${t.i + 1 < TIERS.length ? `<p class="gb-tier-next" data-tier="${TIERS[t.i + 1].id}">${tierBadgeSVG(TIERS[t.i + 1].id, 0, 'sm')}<span>다음 배지 <b>${esc(TIERS[t.i + 1].name)}</b>까지 <b>${Math.max(0, Math.ceil(TIERS[t.i + 1].at / GAME_K) - t.xp)}점</b></span></p>` : ''}
    <p class="gb-tier-title">${top ? `칭호 «${esc(titleName(top))}»` : '첫 판을 끝내면 칭호가 생겨요'}${s.nick ? ` · ${esc(s.nick)}` : ''}</p>
    <div class="gb-tier-bar" data-tier="${t.id}" aria-hidden="true"><u></u></div>
    <p class="gb-hint">${t.toNext ? `다음 «${esc(t.nextLabel)}»까지 ${t.toNext}점 · ${opt.wl ? `사람을 이기면 +${WL.man} · 컴퓨터 +${WL.bot} · 지면 ${WL.loss}` : `한 판 ${XP.play}점 · 이기면 +${XP.win}`}` : '가장 높은 티어예요!'}</p>
    <div class="gb-tier-all" data-tier-all data-tier="${all.id}">${tierBadgeSVG(all.id, divIx(all), 'sm')}<div>모든 게임 합계 <b>${esc(all.label)}</b>${rankOk(s.rank, s.total) ? `<small data-tier-rank>전국 ${fmtN(s.rank)}위 · ${fmtN(s.total)}명 중 · 상위 ${Math.max(1, Math.min(100, Math.ceil((s.rank / Math.max(1, s.total)) * 100)))}%</small>` : ''}</div></div>
    <div class="gb-tier-stats">${stats}</div>
    <div class="gb-tier-code">
      ${code ? `<div class="gb-tier-mycode"><small>내 코드</small><b data-tier-code>${esc(code)}</b><button type="button" class="gb-link" data-act="copy">${gbIcon('copy')} 복사</button></div>
      <p class="gb-hint">학교·집·다른 기기에서 이 코드를 넣으면 티어가 그대로 이어져요. 공책에 적어 두세요!</p>` : '<p class="gb-hint">한 판을 끝내면 «내 코드»가 생겨요 — 다른 기기에서 넣으면 이어져요</p>'}
      <button type="button" class="gb-play gb-tier-enter" data-act="enter">${gbIcon('key')} 다른 기기 코드 넣기</button>
    </div>
    ${mine ? `<details class="gb-tier-titles"><summary>다른 게임 내 등급</summary><ul class="gb-tier-games">${mine}</ul></details>` : ''}
    <details class="gb-tier-titles"><summary>칭호 ${got.size} / ${TITLES.length}</summary><ul>${titles}</ul></details>
    ${s.code ? '<button type="button" class="gb-link gb-tier-reset" data-act="reset">내 기록이 아니에요(이 기기에서 새로 시작)</button>' : ''}
    <button type="button" class="gb-link" data-act="close">닫기</button>`);
  // 🔴 인라인 style 속성 금지 — CSP style-src 'self' 게임(벽란도·별 수비대)이 막았다. 색은 CSS [data-tier], 너비는 CSSOM(스크립트로 넣는 건 CSP 가 허용)
  const bar = L.querySelector('.gb-tier-bar u'); if (bar) bar.style.width = `${Math.round(t.pct * 100)}%`;
  L.querySelector('[data-act="close"]').onclick = closeTier;
  L.querySelector('[data-act="enter"]').onclick = () => openEnter();
  L.querySelector('[data-act="copy"]')?.addEventListener('click', (e) => { try { void navigator.clipboard?.writeText(code); e.currentTarget.textContent = '복사했어요'; } catch { /* */ } });
  const rs = L.querySelector('[data-act="reset"]'); let armed = false;
  rs?.addEventListener('click', () => {
    if (!armed) { armed = true; rs.textContent = '한 번 더 누르면 이 기기에서 지워요(코드를 알면 다시 이어져요)'; return; }
    for (const k of Object.keys(tierState)) delete tierState[k]; save(tierState); lastGain = null; paintPills(); openTier();
  });
}
function openEnter() {
  let v = '';
  const keys = [...CODE_ABC].map((c) => `<button type="button" data-k="${c}">${c}</button>`).join('');
  const L = sheet(`
    <h2>${gbIcon('key')} 코드 넣기</h2>
    <p class="gb-hint">다른 기기에서 본 «내 코드» 8글자를 눌러요. 이 기기에서 한 판도 이어서 합쳐져요</p>
    <div class="gb-tier-boxes" data-tier-boxes>${'<b></b>'.repeat(8)}</div>
    <div class="gb-tier-keys">${keys}<button type="button" data-k="back" class="wide">지우기</button></div>
    <p class="gb-tier-msg" data-tier-msg role="status"></p>
    <button type="button" class="gb-play" data-act="go" disabled>이어 하기</button>
    <button type="button" class="gb-link" data-act="back">돌아가기</button>`);
  const boxes = [...L.querySelectorAll('[data-tier-boxes] b')], go = L.querySelector('[data-act="go"]'), msg = L.querySelector('[data-tier-msg]');
  const paint = () => { boxes.forEach((b, i) => { b.textContent = v[i] || ''; }); go.disabled = v.length !== 8; };
  const put = (k) => { if (k === 'back') v = v.slice(0, -1); else if (v.length < 8 && CODE_ABC.includes(k)) v += k; msg.textContent = ''; paint(); };
  L.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => put(b.dataset.k)));
  const onKey = (e) => { if (!layer || layer.hidden) { removeEventListener('keydown', onKey); return; } if (e.key === 'Backspace') put('back'); else if (e.key.length === 1) put(e.key.toUpperCase()); };
  addEventListener('keydown', onKey);
  L.querySelector('[data-act="back"]').onclick = () => { removeEventListener('keydown', onKey); openTier(); };
  go.onclick = async () => {
    go.disabled = true; msg.textContent = '확인하는 중…';
    const r = await tierLink(v);
    if (r.ok) { removeEventListener('keydown', onKey); openTier(); return; }
    msg.textContent = r.why === 'nocode' ? '그런 코드가 없어요 — 다시 확인해 주세요' : r.why === 'slow' ? '너무 많이 틀렸어요 — 잠시 뒤에 다시 해요' : '지금은 연결이 안 돼요 — 잠시 뒤에 다시 해요';
    go.disabled = v.length !== 8;
  };
}
export { MIN_ROUND_MS as _MIN_ROUND_MS_FOR_TEST };
