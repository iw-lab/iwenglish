import qrcode from './gb-qr-lib.js';
/* gb-join.js — 여럿이 하는 게임의 «방 들어가기» 기본틀. 키트 정본 = ~/.claude/skills/game-builder/kit/school-hub/client
 * 2026-12-14 사용자 «다 구현해» — 킹수학 상위 멀티 게임 첫 화면에서 센 기능(portal-benchmark §4) 중 키트에 없던 것:
 *   방 번호 칸(큰 숫자판) · QR 로 들어오기 · 칠판 화면(교사 화면 = 큰 QR·큰 번호·들어온 사람, 교사는 안 함) · 혼자 연습 · 인원 고르기.
 * 화면만 만든다 — 방 만들기·들어가기·사람 목록은 게임의 망 코드가 콜백으로 맡는다(hubnet·WebSocket·DO 어느 것이든).
 * 🔴 엄격한 CSP(style-src 'self')에서도 돈다: innerHTML 에 style 속성을 넣지 않는다(모양은 gb-ui.css 의 .gb-join*). 이모지 0.
 */
// 모양은 이 파일이 불러질 때 한 번 붙인다 — gb-ui.css 에 두면 안 쓰는 게임도 첫 화면에 받는다(2026-12-15 듀오링고 D16 250KB).
// 구성 스타일시트는 CSP style-src 'self' 에 안 막힌다(gb-tier 와 같은 길) · 옛 브라우저만 <style>.
const JOIN_CSS = `/* 방 들어가기·칠판 화면(1.43 · 1.43.2 에 gb-ui.css 에서 옮김) — 킹수학 상위 멀티 게임 첫 화면 꼴(portal-benchmark §4). 숫자판 단추 56px 이상 · 칠판 QR 은 화면 짧은 변의 절반 */
.gb-join { width: 100%; max-width: 440px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; font-family: var(--gb-font); color: var(--gb-text); }
.gb-join-title { margin: 0; text-align: center; font-size: clamp(22px, 5vw, 32px); }
.gb-join-counts { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.gb-join-count { min-width: 64px; min-height: 48px; border-radius: 999px; border: 1.5px solid var(--gb-line); background: var(--gb-panel); color: var(--gb-text); font: 800 16px var(--gb-font); cursor: pointer; }
.gb-join-count[aria-checked="true"] { background: var(--gb-accent); color: var(--gb-accent-ink); border-color: var(--gb-accent); }
.gb-join-main { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
.gb-join-big { border: 0; border-radius: var(--gb-radius); min-height: 60px; font: 800 20px var(--gb-font); cursor: pointer; background: var(--gb-accent); color: var(--gb-accent-ink); box-shadow: 0 8px 22px rgba(0, 0, 0, 0.25); }
.gb-join-big:disabled { opacity: 0.55; cursor: default; }
.gb-join-solo { background: var(--gb-panel-2); color: var(--gb-text); border: 1.5px solid var(--gb-line); }
.gb-join-code { display: flex; flex-direction: column; gap: 8px; background: var(--gb-panel); border: 1px solid var(--gb-line); border-radius: var(--gb-radius); padding: 12px; }
.gb-join-label { font-weight: 800; color: var(--gb-dim); }
.gb-join-in { font: 800 32px var(--gb-font); letter-spacing: 0.3em; text-align: center; min-height: 56px; border-radius: 12px; border: 1.5px solid var(--gb-line); background: var(--gb-bg); color: var(--gb-text); width: 100%; box-sizing: border-box; }
.gb-join-pad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.gb-join-pad > button { min-height: 56px; border-radius: 12px; border: 1px solid var(--gb-line); background: var(--gb-panel-2); color: var(--gb-text); font: 800 24px var(--gb-font); cursor: pointer; touch-action: manipulation; }
.gb-join-pad > button[data-k="del"] { font-size: 16px; }
.gb-join-pad > .gb-join-go { background: var(--gb-accent); color: var(--gb-accent-ink); font-size: 17px; }
.gb-join-pad > .gb-join-go:disabled { opacity: 0.45; cursor: default; }
.gb-join-err { margin: 0; color: var(--gb-danger); font-weight: 700; text-align: center; }
.gb-board { width: 100%; min-height: 100vh; box-sizing: border-box; padding: 3vmin; display: flex; gap: 4vmin; align-items: center; justify-content: center; font-family: var(--gb-font); color: var(--gb-text); }
.gb-board-qr { flex: 0 0 auto; width: min(56vmin, 46vw); aspect-ratio: 1; background: #fff; border-radius: 16px; padding: 1.5vmin; box-sizing: border-box; }
.gb-board-qr .gb-qr { width: 100%; height: 100%; display: block; }
.gb-board-side { display: flex; flex-direction: column; gap: 1.2vmin; min-width: 0; max-width: 46vw; }
.gb-board-lead { margin: 0; font-size: clamp(18px, 3vmin, 34px); color: var(--gb-dim); }
.gb-board-code { margin: 0; font: 900 clamp(64px, 14vmin, 180px)/1 var(--gb-font); letter-spacing: 0.06em; color: var(--gb-gold); font-variant-numeric: tabular-nums; }
.gb-board-url { margin: 0; font-size: clamp(16px, 2.4vmin, 28px); color: var(--gb-dim); overflow-wrap: anywhere; }
.gb-board-n { margin: 0; font-size: clamp(20px, 3.4vmin, 40px); }
.gb-board-list { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 8px; max-height: 30vh; overflow: auto; }
.gb-board-list li { padding: 6px 12px; border-radius: 999px; background: var(--gb-panel-2); font-size: clamp(16px, 2.4vmin, 26px); font-weight: 700; }
.gb-board-start { min-height: 72px; font-size: clamp(22px, 3.6vmin, 40px); }
@media (max-aspect-ratio: 1/1) { .gb-board { flex-direction: column; } .gb-board-qr { width: min(80vw, 56vh); } .gb-board-side { max-width: 92vw; align-items: center; text-align: center; } }
`;
(function sheetOnce() {
  try {
    if (typeof document === 'undefined' || document.documentElement.dataset.gbJoinCss) return;
    document.documentElement.dataset.gbJoinCss = '1';
    if ('adoptedStyleSheets' in Document.prototype && typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype) {
      const sh = new CSSStyleSheet(); sh.replaceSync(JOIN_CSS); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sh];
    } else { const st = document.createElement('style'); st.textContent = JOIN_CSS; document.head.appendChild(st); }
  } catch { /* 모양 없이도 동작은 한다 */ }
})();

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** 이 게임 주소에 방 번호를 붙인 링크(QR·공유용). 다른 쿼리는 지운다 — 칠판 표식(board)이 아이 폰에 따라가지 않게 */
export function joinUrl(code, { base, param = 'room' } = {}) {
  const u = new URL(base || (location.origin + location.pathname));
  u.search = ''; u.hash = '';
  u.searchParams.set(param, String(code));
  return u.toString();
}
/** 주소창의 방 번호(숫자만, 없으면 null) — QR 로 들어온 아이는 번호를 안 쳐도 된다 */
export function roomFromUrl(param = 'room', href = location.href) {
  const v = new URL(href).searchParams.get(param);
  return v && /^\d{3,8}$/.test(v) ? v : null;
}
/** 칠판 화면으로 열렸나(?board=1) */
export const isBoardView = (href = location.href) => new URL(href).searchParams.get('board') === '1';
/** 칠판으로 열기 링크 — 교사가 전자칠판 브라우저에서 이 주소를 연다 */
export function boardUrl(code, o = {}) { const u = new URL(joinUrl(code, o)); u.searchParams.set('board', '1'); return u.toString(); }

/** 텍스트 → QR SVG 문자열(viewBox 로 칸에 꽉 차게 · 한 경로). UTF-8. */
export function qrSvg(text, { level = 'M', margin = 2 } = {}) {
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const q = qrcode(0, level); q.addData(String(text)); q.make();
  const n = q.getModuleCount(), N = n + margin * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
  return `<svg class="gb-qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" shape-rendering="crispEdges" role="img" aria-label="QR 코드"><rect width="${N}" height="${N}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/**
 * 첫 화면(로비). o = { digits=4, onCreate, onJoin(code), onSolo?, counts?:number[], count?, onCount?(n), title?, autoJoin=true }
 * - 주소에 ?room= 이 있으면(autoJoin) 화면을 그리기 전에 onJoin(code) — QR 로 온 아이는 바로 들어간다.
 * 돌려줌: { setError(text), setBusy(bool), destroy() }
 */
export function renderJoinPanel(container, o) {
  const digits = o.digits || 4;
  const api = { setError() {}, setBusy() {}, destroy() { container.innerHTML = ''; } };
  if (o.autoJoin !== false) {
    const r = roomFromUrl();
    if (r && r.length === digits) {
      // 바로 들어가다 실패(없는 방·꽉 참)하면 그때 판을 그려 까닭을 띄운다 — 그려지지 않은 판에 setError 가 조용히 버려지면 빈 화면(1.46.1)
      api.setError = (t) => { if (!t) return; Object.assign(api, renderJoinPanel(container, { ...o, autoJoin: false })); api.setError(t); };
      o.onJoin(r);
      return api;
    }
  }
  container.classList.add('gb-join');
  const counts = o.counts || [];
  container.innerHTML = `
    ${o.title ? `<h2 class="gb-join-title">${esc(o.title)}</h2>` : ''}
    ${counts.length ? `<div class="gb-join-counts" role="radiogroup" aria-label="인원">${counts.map((n) => `<button class="gb-join-count" role="radio" data-n="${n}" aria-checked="${n === (o.count ?? counts[0])}">${n}명</button>`).join('')}</div>` : ''}
    <div class="gb-join-main">
      <button class="gb-join-big" data-act="create">방 만들기</button>
      ${o.onSolo ? '<button class="gb-join-big gb-join-solo" data-act="solo">혼자 연습</button>' : ''}
    </div>
    <div class="gb-join-code">
      <label class="gb-join-label" for="gb-join-in">방 번호로 들어가기</label>
      <input id="gb-join-in" class="gb-join-in" inputmode="numeric" autocomplete="off" maxlength="${digits}" placeholder="${'0'.repeat(digits)}" aria-label="방 번호 ${digits}자리">
      <div class="gb-join-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button data-k="${k}">${k}</button>`).join('')}<button data-k="del" aria-label="지우기">지우기</button><button data-k="0">0</button><button data-k="go" class="gb-join-go" disabled>들어가기</button></div>
      <p class="gb-join-err" role="alert" hidden></p>
    </div>`;
  const inp = container.querySelector('.gb-join-in'), go = container.querySelector('[data-k=go]'), err = container.querySelector('.gb-join-err');
  const sync = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, digits); go.disabled = inp.value.length !== digits; };
  const submit = () => { sync(); if (!go.disabled) o.onJoin(inp.value); };
  inp.addEventListener('input', sync);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  container.querySelector('.gb-join-pad').addEventListener('click', (e) => {
    const k = e.target.closest('button')?.dataset.k; if (!k) return;
    if (k === 'go') return submit();
    inp.value = k === 'del' ? inp.value.slice(0, -1) : inp.value + k; sync(); err.hidden = true;
  });
  container.querySelector('[data-act=create]').addEventListener('click', () => o.onCreate());
  container.querySelector('[data-act=solo]')?.addEventListener('click', () => o.onSolo());
  container.querySelectorAll('.gb-join-count').forEach((b) => b.addEventListener('click', () => {
    container.querySelectorAll('.gb-join-count').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    o.onCount?.(+b.dataset.n);
  }));
  api.setError = (t) => { err.textContent = t || ''; err.hidden = !t; };
  api.setBusy = (v) => container.querySelectorAll('button,input').forEach((b) => { b.disabled = !!v || (b === go && inp.value.length !== digits); });
  return api;
}

/**
 * 칠판 화면(교사·전자칠판) — 큰 QR + 큰 방 번호 + 주소 + 들어온 사람 + 시작. 교사는 플레이어가 아니다.
 * o = { code, url?, minPlayers=2, onStart, title? }   돌려줌: { setPlayers(names[]), destroy() }
 */
export function renderBoardPanel(container, o) {
  const url = o.url || joinUrl(o.code);
  const min = o.minPlayers ?? 2;
  container.classList.add('gb-board');
  container.innerHTML = `
    <div class="gb-board-qr">${qrSvg(url)}</div>
    <div class="gb-board-side">
      ${o.title ? `<h2 class="gb-join-title">${esc(o.title)}</h2>` : ''}
      <p class="gb-board-lead">폰·태블릿으로 QR 을 찍거나 방 번호를 넣어요</p>
      <p class="gb-board-code" aria-label="방 번호">${esc(String(o.code).split('').join(' '))}</p>
      <p class="gb-board-url">${esc(url.replace(/^https?:\/\//, ''))}</p>
      <p class="gb-board-n"><b data-n>0</b>명 들어옴</p>
      <ul class="gb-board-list" data-list></ul>
      <button class="gb-join-big gb-board-start" data-act="start" disabled>시작</button>
    </div>`;
  const list = container.querySelector('[data-list]'), n = container.querySelector('[data-n]'), start = container.querySelector('[data-act=start]');
  start.addEventListener('click', () => o.onStart());
  return {
    setPlayers(names) {
      list.innerHTML = names.map((x) => `<li>${esc(x)}</li>`).join('');
      n.textContent = String(names.length); start.disabled = names.length < min;
    },
    destroy() { container.innerHTML = ''; container.classList.remove('gb-board'); },
  };
}
