import qrcode from './gb-qr-lib.js';
/* gb-join.js — 여럿이 하는 게임의 «방 들어가기» 기본틀. 키트 정본 = ~/.claude/skills/game-builder/kit/school-hub/client
 * 2026-12-14 사용자 «다 구현해» — 킹수학 상위 멀티 게임 첫 화면에서 센 기능(portal-benchmark §4) 중 키트에 없던 것:
 *   방 번호 칸(큰 숫자판) · QR 로 들어오기 · 칠판 화면(교사 화면 = 큰 QR·큰 번호·들어온 사람, 교사는 안 함) · 혼자 연습 · 인원 고르기.
 * 화면만 만든다 — 방 만들기·들어가기·사람 목록은 게임의 망 코드가 콜백으로 맡는다(hubnet·WebSocket·DO 어느 것이든).
 * 🔴 엄격한 CSP(style-src 'self')에서도 돈다: innerHTML 에 style 속성을 넣지 않는다(모양은 gb-ui.css 의 .gb-join*). 이모지 0.
 */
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
  if (o.autoJoin !== false) { const r = roomFromUrl(); if (r && r.length === digits) { o.onJoin(r); return api; } }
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
