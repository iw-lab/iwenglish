// 도형 돌리기 이용권 문제(1.39 · 2026-12-10 풀기 퍼즐 GDD §1-7 «평면도형의 이동 — 돌리기»)
//   configureSchool({ quizSubject: 'rot' }) 게임만. 보기 4개 · 묶음 3문제 중 2개(ROT_PACK) — 무작위 봇 15.6%.
//   갈래: pick = 그림 보기 4개 중 고르기 · turn = 도형을 직접 톡 쳐서 돌려 맞추기(답 = 시계 방향 톡 수 0~3, 절반 넘게)
//   학년 3단: 3~4학년 시계 방향 90°·180°·270°·360° / 5학년 + 시계 반대 방향·뒤집기와 구별·몇 도 돌렸나 / 6학년 + 대칭(몇 번 돌려야 처음 모양·점대칭 고르기)
// 도형 = 4×4 칸 16비트(⟦s:hhhh⟧ 표식 — 클라이언트가 가운데 맞춘 SVG 로 그린다). 돌림·뒤집기는 칸 좌표로 계산해 «다른 그림 = 다른 글자»가 되게 한다.
export const ROT_PACK = { q: 3, pass: 2 };
export const TURN_CHOICES = ['0', '1', '2', '3'];

const cellsOf = (m) => { const c = []; for (let i = 0; i < 16; i++) if ((m >> i) & 1) c.push([i & 3, i >> 2]); return c; };
const maskOf = (cells) => {
  const mx = Math.min(...cells.map((p) => p[0])), my = Math.min(...cells.map((p) => p[1]));
  let m = 0; for (const [x, y] of cells) m |= 1 << ((y - my) * 4 + (x - mx)); return m;
};
export const rotCW = (m) => maskOf(cellsOf(m).map(([x, y]) => [3 - y, x]));
export const flipH = (m) => maskOf(cellsOf(m).map(([x, y]) => [3 - x, y]));
export const rotN = (m, n) => { let r = maskOf(cellsOf(m)); for (let i = 0; i < ((n % 4) + 4) % 4; i++) r = rotCW(r); return r; };
export const mark = (m) => `⟦s:${(m & 0xffff).toString(16).padStart(4, '0')}⟧`;
// 돌림 대칭 차수 — 90°씩 몇 번 돌리면 처음과 같아지나(1·2·4)
export const turnOrder = (m) => { const a = rotN(m, 0); for (let k = 1; k <= 4; k++) if (rotN(m, k) === a) return k; return 4; };
const connected = (cells) => {
  const key = new Set(cells.map(([x, y]) => x + ',' + y)), seen = new Set([cells[0].join(',')]), st = [cells[0]];
  while (st.length) { const [x, y] = st.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (key.has(k) && !seen.has(k)) { seen.add(k); st.push([x + dx, y + dy]); } } }
  return seen.size === cells.length;
};
// 돌림 4개 + 뒤집은 것 4개가 모두 다른(대칭 없는) 이어진 도형
const asym = (m) => { const s = new Set(); for (let k = 0; k < 4; k++) { s.add(rotN(m, k)); s.add(rotN(flipH(m), k)); } return s.size === 8; };
function randShape(rnd, ok) {
  for (let t = 0; t < 400; t++) {
    const n = 4 + Math.floor(rnd() * 3), cells = [[Math.floor(rnd() * 4), Math.floor(rnd() * 4)]], key = new Set([cells[0].join(',')]);
    while (cells.length < n) {
      const [x, y] = cells[Math.floor(rnd() * cells.length)], d = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rnd() * 4)];
      const nx = x + d[0], ny = y + d[1]; if (nx < 0 || ny < 0 || nx > 3 || ny > 3 || key.has(nx + ',' + ny)) continue;
      key.add(nx + ',' + ny); cells.push([nx, ny]);
    }
    const m = maskOf(cells);
    if (connected(cells) && ok(m)) return m;
  }
  return 0b0000001000110001;   // 못 찾으면 F 꼴(대칭 없음)
}
// 대칭 도형: 180° 대칭(order 2) · 90° 대칭(order 1)
function symShape(rnd, order) {
  for (let t = 0; t < 600; t++) {
    const half = []; const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) half.push([Math.floor(rnd() * 4), Math.floor(rnd() * 4)]);
    const pts = new Map(); const add = ([x, y]) => pts.set(x + ',' + y, [x, y]);
    for (const p of half) { add(p); add([3 - p[0], 3 - p[1]]); if (order === 1) { add([3 - p[1], p[0]]); add([p[1], 3 - p[0]]); } }
    const cells = [...pts.values()];
    if (cells.length < 4 || cells.length > 8 || !connected(cells)) continue;
    const m = maskOf(cells);
    if (turnOrder(m) === order) return m;
  }
  return order === 1 ? 0b0000011001100000 >> 0 : 0b0000000001100011;
}
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
const ANG = ['360°', '90°', '180°', '270°'];   // 시계 방향 톡 수 0~3 의 각도

// 돌려줌 { kind:'pick', text, answer, wrong:[3] } 또는 { kind:'turn', text, shape, taps } 또는 { kind:'fixed', text, choices:[4], answer }
export function rotQ(rnd, grade) {
  const g = grade <= 4 ? 1 : grade === 5 ? 2 : 3;
  const s = randShape(rnd, asym), taps = Math.floor(rnd() * 4);
  if (rnd() < 0.62) {   // 직접 돌려 맞추기(GDD «톡 돌리기 50% 이상» — 앞 문항과 같은 답 다시 뽑기가 톡을 더 버려 0.55 는 4학년 49%였다)
    const ccw = g >= 2 && rnd() < 0.4, start = rotN(s, Math.floor(rnd() * 4));
    if (rnd() < 0.5) {
      const deg = ccw ? ANG[(4 - taps) % 4] : ANG[taps];
      return { kind: 'turn', text: `${mark(start)} 이 도형을 ${ccw ? '시계 반대 방향' : '시계 방향'}으로 ${deg} 돌린 모양을 만들어요. 도형을 톡 치면 시계 방향으로 90°씩 돌아요.`, shape: mark(start), taps };
    }
    return { kind: 'turn', text: `${mark(rotN(start, taps))} 이 모양이 되도록 도형을 톡 쳐서 돌려요.`, shape: mark(start), taps };
  }
  const kinds = g === 1 ? ['cw'] : g === 2 ? ['cw', 'ccw', 'flip', 'angle'] : ['cw', 'ccw', 'flip', 'angle', 'order', 'point'];
  const k = pick(rnd, kinds);
  if (k === 'cw' || k === 'ccw') {
    const t = 1 + Math.floor(rnd() * 3), want = k === 'cw' ? t : (4 - t) % 4;
    const others = [0, 1, 2, 3].filter((x) => x !== want).map((x) => mark(rotN(s, x)));
    if (g >= 2) others[Math.floor(rnd() * 3)] = mark(flipH(rotN(s, want)));   // 5학년부터 뒤집은 모양이 섞인다
    return { kind: 'pick', text: `${mark(s)} 이 도형을 ${k === 'cw' ? '시계 방향' : '시계 반대 방향'}으로 ${ANG[t]} 돌린 모양은?`, answer: mark(rotN(s, want)), wrong: others };
  }
  if (k === 'flip') {   // 돌려서는 못 만드는 것 = 뒤집은 모양
    return { kind: 'pick', text: `${mark(s)} 이 도형을 돌려서 만들 수 없는 모양은?`, answer: mark(rotN(flipH(s), Math.floor(rnd() * 4))), wrong: [1, 2, 3].map((x) => mark(rotN(s, x))) };
  }
  if (k === 'angle') {
    return { kind: 'fixed', text: `${mark(s)} 이 도형을 시계 방향으로 몇 도 돌리면 ${mark(rotN(s, taps))} 이 될까요?`, choices: ['90°', '180°', '270°', '360°'], answer: (taps + 3) % 4 };
  }
  if (k === 'order') {   // 처음 모양과 다시 같아지는 최소 횟수 — 1·2·4번 고르게
    const want = pick(rnd, [1, 2, 4]), m = want === 4 ? s : symShape(rnd, want);
    return { kind: 'fixed', text: `${mark(m)} 이 도형을 시계 방향으로 90°씩 돌려요. 처음 모양과 다시 똑같아지는 것은 몇 번 돌렸을 때일까요?`, choices: ['1번', '2번', '3번', '4번'], answer: want - 1 };
  }
  // point — 점대칭(180° 돌려도 같은) 도형 고르기: 답 1개(차수 2) + 대칭 없는 도형 3개
  const ans = symShape(rnd, 2), wr = []; while (wr.length < 3) { const w = mark(randShape(rnd, asym)); if (!wr.includes(w)) wr.push(w); }
  return { kind: 'pick', text: '180° 돌려도 처음 모양과 똑같은 도형(점대칭 도형)은?', answer: mark(ans), wrong: wr };
}
