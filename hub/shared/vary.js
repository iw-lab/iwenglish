// @ts-nocheck
// 셈 유형 넓히기(1.54 · 2026-12-31 사용자 «과목은 그대로 두고 더 다양하게») — 같은 단계의 수로 «다르게» 묻는다.
//   blank 빈칸 · sign 크기 비교(> = <) · max/min 가장 큰(작은) 것 · eq 답이 N 인 식 · seq 규칙 · story 짧은 이야기
//   vary(단계, rnd, 이미 쓴 유형 Set) → { q, c:[정답, 오답…], step, kind, ex: 읽는 데 더 주는 ms } | null   🔴 c[0] 이 정답(섞기는 부르는 쪽)
//   수는 그 단계의 규칙 안에서, 한눈에 풀리는 것만(받아올림 있는 큰 셈은 안 쓴다). 🔒 tests/vary.test.mjs 가 글만 읽는 채점기로 정답이 하나인지 전부 맞댄다.
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
const fr = (n, d) => { const g = gcd(n, d); return d === g ? `${n / g}` : `${n / g}/${d / g}`; };
const dec = (h) => String(Math.round(h) / 100);                       // 100배 정수 → 소수 글자
const noCarry = (a, d) => [...String(a)].every((c) => Number(c) * d <= 9);
export const EXTRA = { blank: 800, sign: 1500, max: 2500, min: 2500, eq: 2500, seq: 1500, story: 3500 };
/** 같은 문제인가의 열쇠 — 보기가 곧 문제인 유형(가장 큰 것은? 등)은 보기까지 본다 */
export const askKey = (q, choices) => (/(것은|큰 수는|각은|떨어지는 수는|인 분수는)\?$/.test(q) ? `${q}|${[...choices].sort().join('|')}` : q);

const PLUS = [
  (a, b) => `사탕이 ${a}개 있어요. ${b}개를 더 받으면 모두 몇 개일까요?`, (a, b) => `공원에 ${a}명이 있어요. ${b}명이 더 오면 모두 몇 명일까요?`,
  (a, b) => `빨간 꽃 ${a}송이, 노란 꽃 ${b}송이가 피었어요. 모두 몇 송이일까요?`, (a, b) => `어제 ${a}쪽, 오늘 ${b}쪽을 읽었어요. 모두 몇 쪽일까요?`,
  (a, b) => `나는 딱지가 ${a}장, 동생은 ${b}장 있어요. 모두 몇 장일까요?`, (a, b) => `줄넘기를 아침에 ${a}번, 저녁에 ${b}번 했어요. 모두 몇 번일까요?`];
const MINUS = [
  (a, b) => `귤 ${a}개 가운데 ${b}개를 먹었어요. 몇 개 남았을까요?`, (a, b) => `공원에 ${a}명이 있어요. ${b}명이 집에 가면 몇 명 남을까요?`,
  (a, b) => `형은 구슬이 ${a}개, 나는 ${b}개 있어요. 형이 몇 개 더 많을까요?`, (a, b) => `색종이 ${a}장에서 ${b}장을 썼어요. 몇 장 남았을까요?`,
  (a, b) => `${a}쪽짜리 책을 ${b}쪽까지 읽었어요. 몇 쪽 남았을까요?`];
const TIMES = [
  (a, b) => `빵이 한 봉지에 ${a}개씩 ${b}봉지 있어요. 모두 몇 개일까요?`, (a, b) => `한 줄에 ${a}명씩 ${b}줄로 섰어요. 모두 몇 명일까요?`,
  (a, b) => `하루에 ${a}쪽씩 ${b}일 읽으면 모두 몇 쪽일까요?`, (a, b) => `연필이 한 상자에 ${a}자루씩 ${b}상자 있어요. 모두 몇 자루일까요?`, (a, b) => `꽃병마다 꽃을 ${a}송이씩 꽂아요. 꽃병 ${b}개에는 모두 몇 송이일까요?`];
const OVER = [
  (a, b) => `사과 ${a}개를 ${b}명이 똑같이 나누면 한 명이 몇 개씩 가질까요?`, (a, b) => `색종이 ${a}장을 ${b}장씩 나눠 주면 몇 명이 받을까요?`,
  (a, b) => `학생 ${a}명이 ${b}명씩 모이면 몇 모둠이 될까요?`, (a, b) => `${a}쪽짜리 책을 하루에 ${b}쪽씩 읽으면 며칠이 걸릴까요?`, (a, b) => `구슬 ${a}개를 주머니 ${b}개에 똑같이 담으면 한 주머니에 몇 개일까요?`];
const TALE = { '+': PLUS, '−': MINUS, '×': TIMES, '÷': OVER }, RUN = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => a / b };

export function vary(step, rnd, used = new Set()) {
  const I = (a, b) => a + Math.floor(rnd() * (b - a + 1)), P = (l) => l[I(0, l.length - 1)], mix = (l) => { const o = [...l]; for (let i = o.length - 1; i > 0; i--) { const j = I(0, i); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const near = (a, l, show = String) => { const o = [a]; for (const v of [...l, ...mix([a + 1, a - 1, a + 2]), a + 3]) if (Number.isInteger(v) && v >= 0 && !o.includes(v) && o.length < 4) o.push(v); return o.map(show); };
  const it = (kind, q, c) => ({ q, c, step, kind, ex: EXTRA[kind] });
  /** 정답 값 하나와 값이 다른 보기들 — [값, 글자] 짝에서 고른다 */
  const most = (kind, q, l) => { if (new Set(l.map((x) => x[0])).size < l.length) return null; const s = [...l].sort((a, b) => (kind === 'min' ? a[0] - b[0] : b[0] - a[0])); return it(kind, q, s.map((x) => x[1])); };
  const sign = (l, lv, r, rv) => { const s = lv > rv ? '>' : lv < rv ? '<' : '='; return it('sign', `${l} ○ ${r}에서 ○는?`, [s, ...['>', '=', '<'].filter((x) => x !== s)]); };

  /** 그 단계의 식 하나 [a, 기호, b] */
  const expr = () => {
    switch (step) {
      case 0: { const a = I(1, 8); return [a, '+', I(1, 9 - a)]; }
      case 1: { const a = I(3, 9); return [a, '−', I(1, a - 1)]; }
      case 2: { const a = I(2, 9); return [a, '+', I(11 - a, 9)]; }
      case 3: { const a = I(11, 18); return [a, '−', I(a - 9, 9)]; }
      case 4: { const t = I(1, 6), u = I(2, 9); return [t * 10 + u, '+', I(1, 8 - t) * 10 + I(10 - u, 9)]; }
      case 5: { const t = I(3, 9), u = I(0, 8); return [t * 10 + u, '−', I(1, t - 2) * 10 + I(u + 1, 9)]; }
      case 6: return [I(2, 5), '×', I(2, 9)]; case 7: return [I(6, 9), '×', I(3, 9)];
      case 8: { if (rnd() < .5) return [I(12, 69) * 10, '+', I(11, 29) * 10]; return [I(31, 95) * 10, '−', I(11, 29) * 10]; }
      case 9: { const d = I(2, 9); return [d * I(2, 9), '÷', d]; }
      case 10: for (;;) { const a = I(11, 43), d = I(2, 4); if (noCarry(a, d)) return [a, '×', d]; }
      case 11: for (;;) { const q = I(11, 43), d = I(2, 4); if (noCarry(q, d)) return [q * d, '÷', d]; }
      case 13: { if (rnd() < .5) { const d = I(2, 9) * 10; return [d * I(3, 9), '÷', d]; } for (;;) { const a = I(11, 43), d = I(2, 4); if (noCarry(a, d)) return [a, '×', d * 10]; } }
      default: return null;
    }
  };
  const str = ([a, o, b]) => `${a} ${o} ${b}`, val = ([a, o, b]) => RUN[o](a, b);
  const M = /** @type {Record<string, () => any>} */ ({});
  if (expr()) {
    M.blank = () => { let [a, o, b] = expr();
      if (step === 4) { a = I(2, 8) * 10 + I(2, 9); b = I(11 - a % 10, 9); if (a % 10 + b < 11) return null; }         // 두 자리 + □(한 자리)
      if (step === 5) { a = I(3, 9) * 10 + I(1, 7); b = I(a % 10 + 1, 9); }
      if (step === 8) b = I(1, 3) * 100;
      const r = RUN[o](a, b); if (r < 0) return null; const first = !(step === 4 || step === 5) && rnd() < .5, x = first ? a : b, tens = x % 10 === 0;
      const wrong = o === '+' ? [r + (first ? b : a)] : o === '−' ? (first ? [r - b] : r < 20 ? [a + r] : []) : o === '÷' && first ? [r, r + b] : [];
      return it('blank', `${first ? `□ ${o} ${b}` : `${a} ${o} □`} = ${r}에서 □는?`, near(x, tens ? [x + (x % 100 ? 10 : 100), x - (x % 100 ? 10 : 100), x + 20] : [...wrong, x + 1, x - 1])); };
    M.sign = () => { const e = expr(), v = val(e), k = P([0, 1, -1]), g = v >= 100 ? 10 : v >= 30 ? P([2, 5]) : P([1, 2]); const r = v + k * g; return r < 0 ? null : sign(str(e), v, `${r}`, r); };
    const three = (n = 3) => { const l = [], s = new Set(); for (let k = 0; k < 80 && l.length < n; k++) { const e = expr(), v = val(e); if (!s.has(v)) { s.add(v); l.push([v, str(e)]); } } return l.length === n ? l : null; };
    if ([0, 1, 2, 3, 6, 7, 9].includes(step)) {
      M.max = () => { const l = three(); return l && most('max', '답이 가장 큰 것은?', l); };
      M.min = () => { const l = three(); return l && most('min', '답이 가장 작은 것은?', l); };
      M.eq = () => { const l = three(); return l && it('eq', `답이 ${l[0][0]}인 것은?`, l.map((x) => x[1])); };
    }
    M.story = () => { const [a, o, b] = expr(), r = RUN[o](a, b), big = r >= 100 && r % 10 === 0; if (o !== '−' && (a < 2 || b < 2) && step > 3) return null;
      const wrong = o === '+' ? [Math.abs(a - b)] : o === '−' ? [a + b] : o === '×' ? [a + b] : [a - b];
      return it('story', P(TALE[o])(a, b), near(r, [...wrong, ...(big ? [r + 10, r - 10, r + 100] : r >= 20 ? [r + 10, r - 10] : [])])); };
  }
  const run = (l, n, show = String) => it('seq', `${l.map(show).join(', ')} 다음 수는?`, near(n, [], show));
  const by = (a, d) => [run([a, a + d, a + 2 * d], a + 3 * d), d];
  const seqs = { 0: () => run(...((a, d) => [[a, a + d, a + 2 * d], a + 3 * d])(I(1, 3), I(1, 2))), 1: () => run(...((d, a) => [[a, a - d, a - 2 * d], a - 3 * d])(P([1, 2]), I(6, 9))), 2: () => by(I(3, 9), I(2, 3))[0], 3: () => by(I(11, 18), -P([2, 3]))[0],
    4: () => by(I(12, 45), P([2, 5, 10]))[0], 5: () => by(I(45, 95), -P([2, 5, 10]))[0], 6: () => { const d = I(2, 5); return by(d * I(1, 6), d)[0]; }, 7: () => { const d = I(6, 9); return by(d * I(1, 6), d)[0]; },
    8: () => by(I(3, 12) * 50, P([50, 100]))[0], 10: () => { const a = I(2, 12); return run([a, a * 2, a * 4], a * 8); }, 11: () => { const a = I(2, 12); return run([a * 8, a * 4, a * 2], a); } };
  if (seqs[step]) M.seq = seqs[step];

  const cmp = (l) => most('max', '가장 큰 수는?', l), F = (n, d) => [n / d, `${n}/${d}`], frs = (n, d, l) => { const o = [`${fr(n, d)}`], v = [n / d]; for (const [a, b] of l) if (a > 0 && b > 0 && !v.some((x) => Math.abs(x - a / b) < 1e-9) && o.length < 4) { o.push(fr(a, b)); v.push(a / b); } return o; };
  switch (step) {
    case 12: { const d = I(3, 9), q = I(3, 9), r = I(1, d - 1), n = d * q + r;
      M.blank = () => it('blank', `${n} ÷ ${d} = ${q} … □에서 □는?`, near(r, [d - r, r + 1, r - 1].filter((v) => v < d && v > 0)));
      M.story = () => it('story', P([`사탕 ${n}개를 ${d}명이 똑같이 나누면 몇 개가 남을까요?`, `색종이 ${n}장을 ${d}명이 똑같이 나누면 몇 장이 남을까요?`, `달걀 ${n}개를 한 상자에 ${d}개씩 담으면 몇 개가 남을까요?`]), near(r, [q, d - r]));
      M.eq = () => it('eq', `${d}개씩 묶으면 딱 떨어지는 수는?`, [`${d * q}`, `${n}`, `${d * q - (r === 1 && d > 2 ? 1 : d - r)}`]);
      break; }
    case 14: { const a = I(3, 15) * 5, b = I(4, 17) * 5, deg = (v) => `${v}°`;
      M.blank = () => (rnd() < .5 ? it('blank', `${a}° + □° = 90°에서 □는?`, near(90 - a, [100 - a, 95 - a, 80 - a])) : it('blank', `${b}° + □° = 180°에서 □는?`, near(180 - b, [190 - b, 170 - b, 185 - b])));
      M.max = () => it('max', '직각보다 큰 각은?', [deg(I(19, 34) * 5), ...mix([deg(I(4, 11) * 5), deg(I(12, 17) * 5)])]);
      M.min = () => it('min', '직각보다 작은 각은?', [deg(I(4, 17) * 5), ...mix([deg(I(19, 26) * 5), deg(I(27, 34) * 5)])]);
      M.sign = () => { const x = a + P([0, 5, -5]) + 30; return sign(`${a}° + 30°`, a + 30, `${x}°`, x); };
      break; }
    case 15: { const d = I(5, 12), a = I(1, d - 3), b = I(1, d - 1 - a), r = a + b;
      M.blank = () => (rnd() < .5 ? it('blank', `${a}/${d} + □/${d} = ${r}/${d}에서 □는?`, near(b, [r, b + 1, b - 1].filter((v) => v > 0))) : it('blank', `${r}/${d} − □/${d} = ${a}/${d}에서 □는?`, near(b, [r + a, b + 1, b - 1].filter((v) => v > 0))));
      M.max = () => cmp(mix(Array.from({ length: d - 1 }, (_, i) => i + 1)).slice(0, 3).map((n) => F(n, d)));
      M.sign = () => { const x = r + P([0, 1, -1]); return x < 1 || x > d ? null : sign(`${a}/${d} + ${b}/${d}`, r, `${x}/${d}`, x); };
      M.story = () => it('story', P([`피자를 형이 ${a}/${d}, 내가 ${b}/${d}만큼 먹었어요. 모두 얼마나 먹었을까요?`, `벽을 어제 ${a}/${d}, 오늘 ${b}/${d}만큼 칠했어요. 모두 얼마나 칠했을까요?`]), frs(r, d, [[r, d * 2], [r + 1, d], [r - 1, d], [r + 2, d]]));
      break; }
    case 16: { const a = I(12, 58) * 10, b = I(11, 39) * 10, s = a + b, D = (v) => dec(v), l = (v, m) => { const o = [v]; for (const x of [...m, v + 10, v - 10, v + 20]) if (x > 0 && !o.includes(x) && o.length < 4) o.push(x); return o.map(D); };
      M.blank = () => { const w = I(1, 3) * 100; return it('blank', `${D(a)} + □ = ${D(a + w)}에서 □는?`, l(w, [w / 10, w + 100])); };
      M.max = () => { const w = I(1, 8), x = I(2, 9), y = I(11, 99); return cmp([[w * 100 + x * 10, D(w * 100 + x * 10)], [w * 100 + y, D(w * 100 + y)], [w * 100 + x, D(w * 100 + x)]]); };
      M.sign = () => { const x = s + P([0, 10, -10]); return sign(`${D(a)} + ${D(b)}`, s, D(x), x); };
      M.seq = () => { const x = I(1, 9) * 10, d = I(1, 5) * 10; return it('seq', `${[x, x + d, x + 2 * d].map(D).join(', ')} 다음 수는?`, l(x + 3 * d, [x + 4 * d])); };
      M.story = () => (rnd() < .5 ? it('story', `끈 ${D(a)} m에 ${D(b)} m를 이으면 모두 몇 m일까요?`, l(s, [s + 100, s - 100])) : it('story', `물 ${D(s)} L에서 ${D(b)} L를 썼어요. 몇 L 남았을까요?`, l(a, [a + 100, a - 100])));
      break; }
    case 17: { const a = I(2, 9), b = I(2, 9), c = I(2, 9), m = b * c;
      M.blank = () => it('blank', `${b} × ${c} + □ = ${m + a}에서 □는?`, near(a, [a + 1, a - 1, a + 2]));
      M.sign = () => { const e = a + m, x = rnd() < .4 ? (a + b) * c : e + P([0, 1, -1]); return sign(`${a} + ${b} × ${c}`, e, `${x}`, x); };
      M.story = () => (rnd() < .5 ? it('story', `빵이 ${b}개씩 ${c}봉지, 낱개로 ${a}개 있어요. 모두 몇 개일까요?`, near(a + m, [m, (a + b) * c, a + b + c])) : it('story', `사탕을 ${b}개씩 ${c}명에게 주었더니 ${a}개가 남았어요. 처음에 몇 개였을까요?`, near(a + m, [m, m - a, a + b + c])));
      break; }
    case 18: { const d = I(3, 9), n = P(Array.from({ length: d - 1 }, (_, i) => i + 1).filter((v) => gcd(v, d) === 1)), k = I(2, 5);
      M.blank = () => (rnd() < .5 ? it('blank', `${n * k}/${d * k} = □/${d}에서 □는?`, near(n, [n + 1, n - 1, n + 2].filter((v) => v > 0))) : it('blank', `${n}/${d} = ${n * k}/□에서 □는?`, near(d * k, [d + k, d * k + d, d * k - d])));
      M.eq = () => { const c = [`${n * k}/${d * k}`]; for (const [x, y] of [[n * k + 1, d * k], [n + k, d + k], [n * k, d * k + 1], [n * k + 2, d * k]]) if (x * d !== y * n && !c.includes(`${x}/${y}`)) c.push(`${x}/${y}`); return it('eq', `크기가 ${n}/${d}인 분수는?`, c); };
      M.max = () => cmp(mix([2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).map((x) => F(1, x)));
      break; }
    case 19: { const a = I(3, 9), b = I(2, 9);
      M.blank = () => it('blank', `가로 ${a} cm, 넓이 ${a * b} cm²인 직사각형의 세로는 몇 cm일까요?`, near(b, [b + 1, b - 1, a * b - a]));
      M.story = () => (rnd() < .5 ? it('story', `한 변이 ${a} cm인 정사각형의 둘레는 몇 cm일까요?`, near(a * 4, [a * a, a * 2, a * 4 + 4])) : it('story', `한 변이 ${a} cm인 정사각형의 넓이는 몇 cm²일까요?`, near(a * a, [a * 4, a * 2, a * a + a])));
      M.max = () => { const l = []; for (let k = 0; k < 60 && l.length < 3; k++) { const x = I(2, 9), y = I(2, 9); if (!l.some((o) => o[0] === x * y)) l.push([x * y, `${x} × ${y}`]); } return l.length === 3 ? most('max', '가로 × 세로 넓이가 가장 큰 것은?', l) : null; };
      break; }
    case 20: { const p = I(2, 5), q = p * I(2, 3), a = I(1, p - 1), b = I(1, q - 1), x = a * (q / p), n = I(1, 3);
      M.max = () => { const ds = mix([4, 5, 6, 7, 8, 9]).slice(0, 3); return cmp(ds.map((d) => F(n, d))); };
      M.sign = () => sign(`${a}/${p}`, x, `${b}/${q}`, b);
      M.story = () => (x + b > q ? null : it('story', `우유를 어제 ${a}/${p} L, 오늘 ${b}/${q} L 마셨어요. 모두 몇 L일까요?`, frs(x + b, q, [[a + b, p + q], [x + b + 1, q], [x + b - 1, q], [x + b + 2, q]])));
      break; }
    case 21: { const d = I(2, 6), n = I(1, d - 1), k = I(2, 6), a = I(2, 9), b = I(2, 9), w = d * k;
      M.blank = () => it('blank', `0.${a} × □ = ${dec(a * b * 10)}에서 □는?`, near(b, [b + 1, b - 1, b * 10]));
      M.sign = () => { const m = P([n, d + 1, d]); return sign(`${w} × ${m}/${d}`, m * k, `${w}`, w); };
      M.story = () => (rnd() < .5 ? it('story', `학생 ${w}명 가운데 ${n}/${d}만 안경을 썼어요. 안경 쓴 학생은 몇 명일까요?`, near(n * k, [w - n * k, n * k + 1, k])) : it('story', `주스가 한 병에 0.${a} L씩 ${b}병 있어요. 모두 몇 L일까요?`, [a * b * 10, a * b, a * b * 100].map(dec)));
      break; }
    case 22: { const n = I(2, 9), d = I(2, 9);
      M.blank = () => it('blank', `□ ÷ 1/${d} = ${n * d}에서 □는?`, near(n, [n * d * d, n + 1, n - 1]));
      M.sign = () => { const u = I(2, 6), v = I(1, u - 1); return rnd() < .5 ? sign(`${n} ÷ ${v}/${u}`, 1, `${n}`, 0) : sign(`${n} ÷ 1/${d}`, n * d, ...((x) => [`${x}`, x])(n * d + P([0, d, -d]))); };
      M.story = () => it('story', P([`리본 ${n} m를 1/${d} m씩 자르면 몇 조각일까요?`, `주스 ${n} L를 1/${d} L씩 컵에 담으면 몇 컵일까요?`]), near(n * d, [n + d, n * d + n, n * d - d]));
      break; }
    case 23: { const b = I(2, 9), q = I(2, 9), v = b * q * 10;
      M.blank = () => (rnd() < .5 ? it('blank', `□ ÷ ${b} = 0.${q}에서 □는?`, [v, v * 10, v / 10].map(dec)) : it('blank', `${dec(v)} ÷ □ = ${q}에서 □는?`, [b * 10, b * 100, b].map(dec)));
      M.sign = () => { const x = P([q, q + 1, q - 1]); return sign(`${dec(v)} ÷ 0.${b}`, q, `${x}`, x); };
      M.story = () => (rnd() < .5 ? it('story', `주스 ${dec(v)} L를 ${b}명이 똑같이 나누면 한 명이 몇 L일까요?`, [q * 10, q * 100, q].map(dec)) : it('story', `끈 ${dec(v)} m를 0.${b} m씩 자르면 몇 조각일까요?`, near(q, [q * 10, q + 1, q - 1])));
      break; }
    case 24: { const [n, d] = P([[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [9, 10]]), pc = (n * 100) / d, p = P([10, 20, 50]), w = I(1, 9) * 1000, k = I(2, 9), m = k + I(1, 9);
      M.blank = () => it('blank', `${n}/${d} = □%에서 □는?`, near(pc, [n * 10 + d, 100 - pc, pc + 10, pc + 5]));
      M.max = () => { const y = P([20, 30, 40, 60, 70, 90]), z = I(1, 9) * 10; return y === z || y === pc || z === pc ? null : cmp([[pc, `${n}/${d}`], [y, dec(y)], [z, `${z}%`]]); };
      M.sign = () => { const x = pc + P([0, 5, -5]); return sign(`${n}/${d}`, pc, `${x}%`, x); };
      M.story = () => (rnd() < .6 ? it('story', `${w}원짜리 물건을 ${p}% 깎아 줘요. 얼마를 깎아 줄까요?`, near((w * p) / 100, [w - (w * p) / 100, (w * p) / 1000, (w * p) / 100 + 100], (v) => `${v}원`)) : it('story', `공 ${m}개 가운데 ${k}개가 빨간색이에요. 빨간 공의 비율은?`, frs(k, m, [[m - k, m], [k, m + k], [k + 1, m], [m, k]])));
      break; }
    default:
  }
  const keys = Object.keys(M), fresh = mix(keys.filter((k) => !used.has(k))), todo = fresh.length ? fresh : mix(keys);
  for (const k of todo) for (let t = 0; t < 12; t++) { const o = M[k](); if (o && new Set(o.c.slice(0, 3)).size === 3) return o; }
  return null;
}
