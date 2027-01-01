// @ts-nocheck — 게임에 깔리는 사본이라 게임 tsconfig(strict·noUncheckedIndexedAccess)가 무엇이든 빌드를 깨지 않게(1.50.1 · 2026-12-28 낱말 학교 zep)
// 사다리 단계마다 셈 문제를 «만들어» 낸다(은행 파일 없음 · 의존 0 · 브라우저·워커·노드 공통) — kit/ladder/ladder.js 의 STEPS 와 한 벌.
// 왜(2026-12-27 사용자 「입장권 문제는 하나의 주제로 좁혀서 왕국 시리즈처럼 실력에 맞는 문제가 자동으로 · 접근성이 떨어진다」):
//   다섯 과목이 섞이고 학년을 손으로 골라야 해, 처음 온 아이가 놀기 전에 모르는 문제를 만났다 → 주제는 셈 하나, 쉬운 것부터, 기록에 따라 오르내린다.
// 정답은 정수·분수로 정확히 계산한다(소수는 100배 정수로). 🔒 kit/ladder/test-gen.mjs 가 글만 읽고 답을 다시 구해 맞댄다.
// ladderItem(step, rnd) → { q, c: [정답, 오답, 오답, 오답], w: 풀이 한 줄, step }   🔴 c[0] 이 정답이다 — 내보내기 전에 반드시 섞는다.
import { STEPS } from './ladder.js';

const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { a = Math.abs(a); while (b) [a, b] = [b, a % b]; return a || 1; };
const fr = (/** @type {number} */ n, /** @type {number} */ d) => { const g = gcd(n, d); n /= g; d /= g; return d === 1 ? `${n}` : `${n}/${d}`; };
const dec = (/** @type {number} */ h) => { const s = String(Math.round(h)).padStart(3, '0'); return `${s.slice(0, -2)}.${s.slice(-2)}`.replace(/\.?0+$/, ''); };   // 100배 정수 → 소수 글자
const last = { 0: 1, 1: 1, 3: 1, 6: 1, 7: 1, 8: 1 };   // 읽을 때 받침 있는 끝자리
const eul = (/** @type {number|string} */ n) => (/** @type {any} */ (last)[String(n).slice(-1)] ? '을' : '를');

/** @param {number} step 0부터 @param {() => number} rnd 0~1 */
export function ladderItem(step, rnd = Math.random) {
  const s = Math.max(0, Math.min(STEPS.length - 1, step | 0)), I = (/** @type {number} */ a, /** @type {number} */ b) => a + Math.floor(rnd() * (b - a + 1)), pick = (/** @type {any[]} */ l) => l[I(0, l.length - 1)];
  // 정수 답: 그럴듯한 틀린 답(실수에서 나오는 값) 먼저, 모자라면 가까운 수
  const num = (/** @type {string} */ q, /** @type {number} */ a, /** @type {number[]} */ near, /** @type {string} */ w, u = '') => {
    const out = [a]; for (const v of near) if (Number.isInteger(v) && v >= 0 && !(a < 100 && v === a + 100) && !out.includes(v) && out.length < 4) out.push(v);   // 답이 두 자리인데 «답+100» 이면 자릿수만 보고 지워진다
    for (let k = 1; out.length < 4; k++) for (const v of rnd() < 0.5 ? [a + k, a - k] : [a - k, a + k]) if (v >= 0 && !out.includes(v) && out.length < 4) out.push(v);
    return { q, c: out.map((v) => `${v}${u}`), w, step: s };
  };
  // 분수 답: 값이 정답과 같은 보기는 못 들어온다(3/6 과 1/2 를 같이 내면 정답이 둘)
  const frac = (/** @type {string} */ q, /** @type {number} */ n, /** @type {number} */ d, /** @type {number[][]} */ near, /** @type {string} */ w) => {
    const L = [fr(n, d)], val = [n / d]; const add = (/** @type {number} */ a, /** @type {number} */ b) => { if (L.length < 4 && a > 0 && b > 0 && !val.some((v) => Math.abs(v - a / b) < 1e-9)) { L.push(fr(a, b)); val.push(a / b); } };
    for (const [a, b] of near) add(a, b); for (let k = 1; L.length < 4; k++) { add(n + k, d); add(n, d + k); add(n - k, d); }
    return { q, c: L, w, step: s };
  };
  const decimal = (/** @type {string} */ q, /** @type {number} */ h, /** @type {number[]} */ near, /** @type {string} */ w) => {
    const out = [h]; for (const v of [...near, h + 10, h - 10, h + 1, h - 1, h + 100]) if (v > 0 && Number.isInteger(v) && !out.includes(v) && out.length < 4) out.push(v);
    return { q, c: out.map(dec), w, step: s };
  };
  const plus = (/** @type {number} */ a, /** @type {number} */ b) => num(`${a} + ${b} = ?`, a + b, [a + b - 10, a + b + 1, a + b - 1, a + b + 10], `${a} + ${b} = ${a + b}`);
  const minus = (/** @type {number} */ a, /** @type {number} */ b) => num(`${a} − ${b} = ?`, a - b, [a - b + 10, a - b + 1, a - b - 1, a - b - 10], `${a} − ${b} = ${a - b}`);
  const times = (/** @type {number} */ a, /** @type {number} */ b) => num(`${a} × ${b} = ?`, a * b, [a * (b + 1), a * (b - 1), (a + 1) * b, a * b + 10], `${a} × ${b} = ${a * b}`);
  const over = (/** @type {number} */ q, /** @type {number} */ d) => num(`${q * d} ÷ ${d} = ?`, q, [q + 1, q - 1, q + 2, q + 10], `${d} × ${q} = ${q * d}`);

  switch (s) {
    case 0: { const a = I(1, 8), b = I(1, 9 - a); return plus(a, b); }
    case 1: { const a = I(2, 9), b = I(1, a - 1); return minus(a, b); }
    case 2: { const a = I(2, 9), b = I(11 - a, 9); return plus(a, b); }
    case 3: { const a = I(11, 18), b = I(a - 9, 9); return minus(a, b); }
    case 4: { const a = I(1, 7) * 10 + I(2, 9), b = I(1, 9 - Math.floor(a / 10) - 1) * 10 + I(10 - (a % 10), 9); return plus(a, b); }
    case 5: { const t = I(3, 9), u = I(0, 8), a = t * 10 + u, b = I(1, t - 2) * 10 + I(u + 1, 9); return minus(a, b); }
    case 6: return times(I(2, 5), I(2, 9));
    case 7: return times(I(6, 9), I(3, 9));
    case 8: { const a = I(125, 799), b = I(112, 198); return rnd() < 0.5 ? num(`${a} + ${b} = ?`, a + b, [a + b - 100, a + b - 10, a + b + 10], `${a} + ${b} = ${a + b}`) : num(`${a + 100} − ${b} = ?`, a + 100 - b, [a + 200 - b, a + 110 - b, a + 90 - b], `${a + 100} − ${b} = ${a + 100 - b}`); }
    case 9: return over(I(2, 9), I(2, 9));
    case 10: { const a = rnd() < 0.6 ? I(12, 98) : I(102, 398), b = I(3, 9); return num(`${a} × ${b} = ?`, a * b, [a * b - 10, a * b + 10, a * (b - 1)], `${a} × ${b} = ${a * b}`); }
    case 11: return over(I(11, 48), I(2, 9));
    case 12: { const d = I(3, 9), q = I(3, 9), r = I(1, d - 1); return num(`${q * d + r} ÷ ${d}의 나머지는?`, r, [r + 1, r - 1, d - r].filter((v) => v < d), `${d} × ${q} = ${q * d}, ${q * d + r} − ${q * d} = ${r}`); }
    case 13: { const a = I(12, 39), b = I(12, 29); return rnd() < 0.6 ? num(`${a} × ${b} = ?`, a * b, [a * b - 100, a * b + 10, a * b + 100], `${a} × ${b} = ${a * b}`) : num(`${a * b} ÷ ${b} = ?`, a, [a + 1, a - 1, a + 10], `${b} × ${a} = ${a * b}`); }
    case 14: { if (rnd() < 0.5) { const a = I(4, 16) * 5, b = I(4, 16) * 5; return num(`${a}° + ${b}° = ?`, a + b, [a + b - 10, a + b + 10, a + b + 5], `${a} + ${b} = ${a + b}`, '°'); }
      const a = I(6, 16) * 5, b = I(6, 16) * 5; return num(`삼각형의 두 각이 ${a}°, ${b}°예요. 나머지 한 각은?`, 180 - a - b, [190 - a - b, 170 - a - b, a + b], `세 각을 더하면 180° → 180 − ${a} − ${b} = ${180 - a - b}`, '°'); }
    case 15: { const d = I(5, 12); if (rnd() < 0.5) { const a = I(1, d - 2), b = I(1, d - 1 - a); return frac(`${a}/${d} + ${b}/${d} = ?`, a + b, d, [[a + b, d * 2], [a + b + 1, d], [a + b - 1, d]], `분모는 그대로, 분자끼리 ${a} + ${b} = ${a + b}`); }
      const a = I(3, d - 1), b = I(1, a - 1); return frac(`${a}/${d} − ${b}/${d} = ?`, a - b, d, [[a - b + 1, d], [a + b, d], [a - b, d * 2]], `분모는 그대로, 분자끼리 ${a} − ${b} = ${a - b}`); }
    case 16: { const a = I(12, 88) * 10, b = I(11, 69) * 10; if (rnd() < 0.5) return decimal(`${dec(a)} + ${dec(b)} = ?`, a + b, [a + b - 100, a + b + 100, a + b + 10], `${dec(a)} + ${dec(b)} = ${dec(a + b)}`);
      const x = Math.max(a, b) + 20, y = Math.min(a, b); return decimal(`${dec(x)} − ${dec(y)} = ?`, x - y, [x - y + 100, x - y - 10, x - y + 10], `${dec(x)} − ${dec(y)} = ${dec(x - y)}`); }
    case 17: { const a = I(2, 9), b = I(2, 9), c = I(2, 9), k = I(0, 2); if (k === 0) return num(`${a} + ${b} × ${c} = ?`, a + b * c, [(a + b) * c, a * b + c, a + b + c], `곱셈 먼저: ${b} × ${c} = ${b * c}, ${a} + ${b * c} = ${a + b * c}`);
      if (k === 1) return num(`(${a} + ${b}) × ${c} = ?`, (a + b) * c, [a + b * c, a * c + b, (a + b) * c + c], `괄호 먼저: ${a + b} × ${c} = ${(a + b) * c}`);
      const t = b * c + I(5, 40); return num(`${t} − ${b} × ${c} = ?`, t - b * c, [(t - b) * c, t - b - c, t - b * c + b], `곱셈 먼저: ${b} × ${c} = ${b * c}, ${t} − ${b * c} = ${t - b * c}`); }
    case 18: { const d = I(3, 9), n = pick(Array.from({ length: d - 1 }, (_, i) => i + 1).filter((v) => gcd(v, d) === 1)), k = I(2, 6); return frac(`${n * k}/${d * k}${eul(n * k)} 기약분수로 나타내면?`, n, d, [[n + 1, d], [n, d + 1], [d - n, d]], `위아래를 ${k}${last[/** @type {0} */ (k % 10)] ? '으' : ''}로 나누면 ${n}/${d}`); }
    case 19: { const a = I(4, 15), b = I(3, 12); if (rnd() < 0.5) return num(`가로 ${a} cm, 세로 ${b} cm인 직사각형의 넓이는 몇 cm²일까요?`, a * b, [(a + b) * 2, a + b, a * b + a], `가로 × 세로 = ${a} × ${b} = ${a * b}`);
      return num(`가로 ${a} cm, 세로 ${b} cm인 직사각형의 둘레는 몇 cm일까요?`, (a + b) * 2, [a * b, a + b, (a + b) * 2 + 2], `(${a} + ${b}) × 2 = ${(a + b) * 2}`); }
    case 20: { const [p, q] = pick([[2, 3], [2, 5], [3, 4], [3, 5], [4, 5], [2, 7], [4, 6], [6, 8], [3, 8], [5, 6]]), a = I(1, p - 1), b = I(1, q - 1), L = (p * q) / gcd(p, q), x = (a * L) / p, y = (b * L) / q;
      if (rnd() < 0.5 || x === y) return frac(`${a}/${p} + ${b}/${q} = ?`, x + y, L, [[a + b, p + q], [x + y + 1, L], [x + y - 1, L]], `통분하면 ${x}/${L} + ${y}/${L}`);
      const [A, B, C, D, X, Y] = x > y ? [a, p, b, q, x, y] : [b, q, a, p, y, x]; return frac(`${A}/${B} − ${C}/${D} = ?`, X - Y, L, [[X - Y + 1, L], [X + Y, L], [Math.abs(A - C) || 1, L]], `통분하면 ${X}/${L} − ${Y}/${L}`); }
    case 21: { if (rnd() < 0.55) { const p = I(2, 7), q = I(2, 7), a = I(1, p - 1), b = I(1, q - 1); return frac(`${a}/${p} × ${b}/${q} = ?`, a * b, p * q, [[a + b, p + q], [a * b, p + q], [a * b + 1, p * q]], `분자끼리 ${a} × ${b}, 분모끼리 ${p} × ${q}`); }
      const a = I(2, 9), b = I(2, 9); return decimal(`0.${a} × ${b} = ?`, a * b * 10, [a * b, a * b * 100, a * b * 10 + 10], `${a} × ${b} = ${a * b} → ${dec(a * b * 10)}`); }
    case 22: { const p = I(2, 7), q = I(2, 7), a = I(1, p - 1), b = I(1, q - 1); return frac(`${a}/${p} ÷ ${b}/${q} = ?`, a * q, p * b, [[a * b, p * q], [p * b, a * q], [a * q + 1, p * b]], `뒤집어 곱하기: ${a}/${p} × ${q}/${b}`); }
    case 23: { const b = I(2, 9), q = I(2, 29); if (rnd() < 0.5) return num(`${dec(b * q * 10)} ÷ 0.${b} = ?`, q, [q * 10, q + 1, q - 1], `${b * q} ÷ ${b} = ${q}`); return decimal(`${dec(b * q * 10)} ÷ ${b} = ?`, q * 10, [q * 100, q, q * 10 + 10], `${b * q} ÷ ${b} = ${q} → ${dec(q * 10)}`); }
    default: { const p = pick([10, 20, 25, 30, 40, 50, 60, 75, 80]), g = p % 25 ? 10 : 4, n = I(2, 12) * g * (g === 4 ? 5 : 1), v = (n * p) / 100; if (rnd() < 0.55) return num(`${n}의 ${p}%는?`, v, [n - v, v + g, v + 1], `${n} × ${p}/100 = ${v}`);
      return num(`${n}명 중 ${v}명은 몇 %일까요?`, p, [100 - p, p + 5, p - 5], `${v} ÷ ${n} × 100 = ${p}`, '%'); }
  }
}

/**
 * 입장권 묶음 n 문항. 앞의 두 문항은 몸풀기(세 칸·두 칸 아래), 나머지는 제 단계 — 놀러 온 아이가 묶음에서 자꾸 떨어지면 안 된다(모형 통과율 68 % → 80 %+).
 * 자리를 찾는 중(cal)이면 마지막 한 문항만 한 칸 위 — 위 칸은 틀려도 벌이 없다(gradeLadder). 같은 묶음에 같은 문제 없음.
 * @param {any} A 사다리(freshLadder/cleanLadder) @param {number} n @param {() => number} rnd @param {(q: string) => boolean} skip 최근에 본 문제인가
 */
export function ladderPack(A, n, rnd = Math.random, skip = (/** @type {string} */ _q) => false) {
  const top = STEPS.length - 1, out = /** @type {any[]} */ ([]), seen = new Set();
  for (let i = 0; i < n; i++) {
    const d = n >= 4 && i < 2 ? i - 3 : A.cal && n >= 4 && i === n - 1 ? 1 : 0; let it = ladderItem(Math.max(0, Math.min(top, A.lv + d)), rnd);
    for (let k = 0; k < 40 && (seen.has(it.q) || (k < 28 && skip(it.q))); k++) it = ladderItem(it.step, rnd);   // 최근 본 것은 되도록 피한다(1단계는 36가지뿐이라 못 피하면 그대로)
    seen.add(it.q); out.push(it);
  }
  return out;
}
/**
 * 묶음 채점으로 사다리를 움직인다(A 를 고친다) → 움직인 칸 수. msPerQ = 문항당 평균 시간(서버가 잰 값) — 빠르면 «술술».
 * 몸풀기(제 단계보다 낮은 문항)는 맞혀도 오르는 점수가 없다(틀리면 그대로 센다). top·fastMs = 단계표가 다른 사다리(셈 직접 입력·학년)에서. 한 묶음에 내려가는 건 한 번뿐.
 * 제 단계를 하나라도 틀린 묶음에서는 «오를 문턱»까지 못 가고 건너뛰기(술술)도 안 센다 — 다 맞힌 묶음이 있어야 오른다.
 * @param {any} A @param {number[]} steps @param {boolean[]} right @param {number} msPerQ @param {(A: any, ok: boolean, fast: boolean, top: number) => number} step ladderStep
 */
export function gradeLadder(A, steps, right, msPerQ, step, { top = STEPS.length - 1, fastMs = 0 } = {}) {
  const from = A.lv, slip = right.some((ok, i) => !ok && steps[i] <= from);
  right.forEach((ok, i) => { const at = steps[i] | 0; if ((!ok && (at > from || A.lv < from)) || (ok && (at < from || (slip && A.pt >= 8)))) return; step(A, ok, !slip && msPerQ <= (fastMs || STEPS[Math.min(top, at)].fast * 100), top); });
  return A.lv - from;
}
