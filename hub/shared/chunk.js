// 큰 셈 쪼개기(1.52 · 2026-12-28 사용자 «두자리수 곱하기 두자리수는 한눈에 못풀어. 셈왕국처럼 쪼개던지») —
//   한눈에 안 보이는 셈은 «한눈에 보이는 작은 문제» 2~3개로 나눠 차례로 낸다. 조각 하나 = 묶음의 한 문항이라 채점·시간은 그대로다.
//   chunk(단계, rnd) → [{ q, c:[정답, 오답…], step, of?: 원래 셈, k?: 몇째 조각, n?: 조각 수, why?: 무엇을 하나 }]   🔴 c[0] 이 정답(섞기는 부르는 쪽)
//   🔒 게임 tests/learn.test.mjs 가 25단계 × 여러 씨앗을 공용 암산 판정기(dev/_shared/mental-math.mjs)로 잰다.
import { ladderItem } from './gen.js';

const noCarry = (/** @type {number} */ a, /** @type {number} */ d) => [...String(a)].every((c) => Number(c) * d <= 9);
/** 조각의 보기 — 그럴듯한 틀린 답 먼저 */
const near = (/** @type {number} */ a, /** @type {number[]} */ l, u = '') => { const o = [a]; for (const v of [...l, a + 1, a - 1, a + 2, a + 10]) if (Number.isInteger(v) && v >= 0 && !o.includes(v) && o.length < 4) o.push(v); return o.map((v) => `${v}${u}`); };
const add = (/** @type {number} */ a, /** @type {number} */ b) => ({ q: `${a} + ${b} = ?`, c: near(a + b, [a + b + 10, a + b - 10, a + b + 100]) }), sub = (/** @type {number} */ a, /** @type {number} */ b) => ({ q: `${a} − ${b} = ?`, c: near(a - b, [a - b + 10, a - b - 10, a - b + 100]) }), mul = (/** @type {number} */ a, /** @type {number} */ b) => ({ q: `${a} × ${b} = ?`, c: near(a * b, a >= 10 ? [a * b + 10, a * b - 10, a * b * 10] : [a * (b + 1), a * (b - 1)]) }), div = (/** @type {number} */ a, /** @type {number} */ b) => ({ q: `${a} ÷ ${b} = ?`, c: near(a / b, [a / b + 1, a / b - 1, a / b + 10]) });

export function chunk(/** @type {number} */ step, /** @type {() => number} */ rnd) {
  const I = (/** @type {number} */ a, /** @type {number} */ b) => a + Math.floor(rnd() * (b - a + 1)), chain = (/** @type {string} */ of, /** @type {any[]} */ parts, /** @type {string[]} */ why) => parts.map((p, i) => ({ ...p, step, of, k: i + 1, n: parts.length, why: why[i] }));
  const till = (/** @type {(it: any) => boolean} */ ok) => { let it = ladderItem(step, rnd); for (let k = 0; k < 200 && !ok(it); k++) it = ladderItem(step, rnd); return it; };
  switch (step) {
    case 8: { const a = I(125, 799), h = 100, t = I(1, 8) * 10, u = I(1, 9), b = h + t + u; if (rnd() < .5) return chain(`${a} + ${b}`, [add(a, h), add(a + h, t), add(a + h + t, u)], ['백 먼저 더하기', '몇십 더하기', '남은 수 더하기']);
      const x = a + 100; return chain(`${x} − ${b}`, [sub(x, h), sub(x - h, t), sub(x - h - t, u)].map((p) => p), ['백 먼저 빼기', '몇십 빼기', '남은 수 빼기']); }
    case 10: { const d = I(3, 9), t = I(1, 9), u = I(2, 9), a = t * 10 + u; if (noCarry(a, d)) return [{ ...mul(a, d), step }]; return chain(`${a} × ${d}`, [mul(t * 10, d), mul(u, d), add(t * 10 * d, u * d)], ['몇십 먼저 곱하기', '일의 자리 곱하기', '둘을 더하기']); }
    case 11: { const d = I(2, 9), t = I(1, 4), u = I(2, 9), q = t * 10 + u; if (noCarry(q, d)) return [{ ...div(q * d, d), step }]; return chain(`${q * d} ÷ ${d}`, [div(t * 10 * d, d), div(u * d, d), add(t * 10, u)], [`${t * 10 * d}부터 나누기`, '남은 수 나누기', '몫을 더하기']); }
    case 13: { if (rnd() < .35) { const d = I(2, 9) * 10, q = I(3, 9); return [{ ...div(d * q, d), step }]; }
      for (;;) { const t = I(1, 2), u = I(2, 4), a = I(12, 34); if (a % 10 === 0 || !noCarry(a, u) || !noCarry(a, t)) continue;   /* 12 × 2 처럼 늘 나오므로 끝난다 */ return chain(`${a} × ${t * 10 + u}`, [mul(a, t * 10), mul(a, u), add(a * t * 10, a * u)], ['몇십 먼저 곱하기', '일의 자리 곱하기', '둘을 더하기']); } }
    case 14: { const it = ladderItem(step, rnd), m = /^삼각형의 두 각이 (\d+)°, (\d+)°/.exec(it.q); if (!m) return [it]; const a = +m[1], b = +m[2], s = a + b; return chain(`삼각형의 두 각 ${a}°, ${b}°`, [{ q: `${a}° + ${b}° = ?`, c: near(s, [s + 10, s - 10], '°') }, { q: `180° − ${s}° = ?`, c: near(180 - s, [190 - s, 170 - s], '°') }], ['두 각을 더하기', '180°에서 빼면 나머지 각']); }
    case 17: { const it = ladderItem(step, rnd); let m = /^(\d+) ([+−]) (\d+) × (\d+) = /.exec(it.q); if (m) { const a = +m[1], p = +m[3] * +m[4]; return chain(it.q.replace(' = ?', ''), [mul(+m[3], +m[4]), m[2] === '+' ? add(a, p) : sub(a, p)], ['곱셈 먼저', m[2] === '+' ? '이제 더하기' : '이제 빼기']); }
      m = /^\((\d+) \+ (\d+)\) × (\d+) = /.exec(it.q); if (!m) return [it]; const s = +m[1] + +m[2], c = +m[3]; if (!(s <= 10 || noCarry(s, c))) return chunk(step, rnd); return chain(it.q.replace(' = ?', ''), [add(+m[1], +m[2]), mul(s, c)], ['괄호 먼저', '이제 곱하기']); }
    case 19: { const it = till((o) => { const m = /가로 (\d+) cm, 세로 (\d+) cm/.exec(o.q); return !m || (o.q.includes('둘레') ? noCarry(+m[1] + +m[2], 2) : (+m[1] <= 9 && +m[2] <= 9) || (+m[2] <= 9 && noCarry(+m[1], +m[2])) || +m[1] === 10 || +m[2] === 10); }), m = /가로 (\d+) cm, 세로 (\d+) cm/.exec(it.q); if (!m || !it.q.includes('둘레')) return [it]; const a = +m[1], b = +m[2]; return chain(`가로 ${a} cm, 세로 ${b} cm 직사각형의 둘레`, [add(a, b), { q: `${a + b} × 2 = ?`, c: near((a + b) * 2, [(a + b) * 2 + 2, (a + b) * 2 - 2]) }], ['가로와 세로 더하기', '두 번씩 있으니 2배']); }
    case 20: { const it = ladderItem(step, rnd), m = /^(\d+)\/(\d+) ([+−]) (\d+)\/(\d+) = /.exec(it.q); if (!m) return [it]; const [a, p, b, q] = [+m[1], +m[2], +m[4], +m[5]], g = (/** @type {number} */ x, /** @type {number} */ y) => { while (y) [x, y] = [y, x % y]; return x; }, L = p * q / g(p, q), x = a * L / p, y = b * L / q, one = (/** @type {number} */ n, /** @type {number} */ d, /** @type {number} */ v) => ({ q: `${n}/${d} = □/${L}에서 □는?`, c: near(v, [v + n, n + L - d, v - 1]) });
      const parts = [], why = []; if (L !== p) { parts.push(one(a, p, x)); why.push(`분모를 ${L}에 맞추기`); } if (L !== q) { parts.push(one(b, q, y)); why.push(`분모를 ${L}에 맞추기`); } parts.push({ q: `${x}/${L} ${m[3]} ${y}/${L} = ?`, c: it.c }); why.push('분자끼리 셈하기'); return chain(`${a}/${p} ${m[3]} ${b}/${q}`, parts, why); }
    case 23: return [till((o) => { const m = /^([\d.]+) ÷ ([\d.]+)/.exec(o.q); return !m || +m[1] / +m[2] <= 9 || (String(m[2]).includes('.') ? +m[1] / +m[2] <= 9 : false); })];
    case 24: return [till((o) => { const m = /의 (\d+)%/.exec(o.q); return m ? [10, 20, 25, 50].includes(+m[1]) : [10, 20, 25, 50].includes(parseInt(o.c[0], 10)); })];
    default: return [ladderItem(step, rnd)];
  }
}
