// @ts-check
// 문제 단계 사다리 — 누구나 1학년 한 자리 더하기에서 시작해 그 기기의 기록에 따라 오르내린다(2026-12-23 사용자 «셈왕국처럼 … 쉬운 것부터»).
// 본보기 = 셈왕국 shared/auto.js. 다른 점: 셈왕국은 «한 판» 단위, 여기는 «한 문항» 단위 — 한 판이 10분이라 판 끝까지 기다리면 늦다.
// 느린 답은 벌하지 않는다: 싸우느라 늦게 답하는 게임이라 느림 = 모름이 아니다. 빠르기는 «건너뛰기» 근거로만 쓴다.
// 정수 셈만 · 시뮬 안에서 돈다(친구 대결에서도 모든 기기가 같은 단계). 🔒 tests/ladder.test.mjs

/** 단계 이름(쉬움 → 어려움) · fast = 문항이 뜬 뒤 이 틱 안에 맞히면 «술술»(읽는 시간 30틱 포함) */
export const STEPS = [
  { g: 1, name: '한 자리 더하기', fast: 70 }, { g: 1, name: '한 자리 빼기', fast: 70 },
  { g: 1, name: '10 넘는 더하기', fast: 75 }, { g: 1, name: '십몇 빼기 몇', fast: 75 },
  { g: 2, name: '두 자리 더하기', fast: 90 }, { g: 2, name: '두 자리 빼기', fast: 90 },
  { g: 2, name: '구구단 2~5단', fast: 75 }, { g: 2, name: '구구단 6~9단', fast: 80 },
  { g: 3, name: '세 자리 더하고 빼기', fast: 110 }, { g: 3, name: '구구단으로 나누기', fast: 80 },
  { g: 3, name: '큰 수 곱하기', fast: 110 }, { g: 3, name: '큰 수 나누기', fast: 110 },
  { g: 3, name: '나머지 구하기', fast: 110 }, { g: 4, name: '두 자리끼리 곱하고 나누기', fast: 140 },
  { g: 4, name: '각도', fast: 120 }, { g: 4, name: '분모가 같은 분수', fast: 110 },
  { g: 4, name: '소수 더하고 빼기', fast: 120 }, { g: 5, name: '섞인 셈', fast: 130 },
  { g: 5, name: '분수 줄이기', fast: 120 }, { g: 5, name: '둘레와 넓이', fast: 140 },
  { g: 5, name: '분모가 다른 분수', fast: 160 }, { g: 5, name: '분수·소수 곱하기', fast: 150 },
  { g: 6, name: '분수 나누기', fast: 160 }, { g: 6, name: '소수 나누기', fast: 160 }, { g: 6, name: '비율과 백분율', fast: 160 },
];

export const UP = 14, FAST = 3, SLOW = 2, WRONG = 8, JUMP = 2, RUN = 2, MISS = 4;
/** lv 단계(0부터) · pt 오르기까지 모은 점 · cal 자리 찾는 중 · run 술술 이어 맞힘 · miss 틀림 쌓임(맞히면 하나씩 준다) · fall 잇달아 내려온 횟수 */
export const freshLadder = () => ({ lv: 0, pt: 0, cal: 1, run: 0, miss: 0, fall: 0 });

/** 저장된 값이 망가져 있어도 쓸 수 있는 사다리로 */
export function cleanLadder(/** @type {any} */ o, top = STEPS.length - 1) {
  const F = /** @type {any} */ (freshLadder()); if (!o || typeof o !== 'object') return F;
  const n = (/** @type {any} */ v, /** @type {number} */ hi) => (Number.isInteger(v) && v >= 0 ? Math.min(v, hi) : 0);
  return { lv: n(o.lv, top), pt: n(o.pt, UP - 1), cal: o.cal ? 1 : 0, run: n(o.run, 9), miss: n(o.miss, MISS - 1), fall: n(o.fall, 2) };
}

/**
 * 문항 하나의 결과로 사다리를 움직인다(A 를 고친다) → 움직인 칸 수(0 = 그대로)
 * 오르기: 술술 +3 · 맞힘 +2 · 틀림 −8, 14점이면 한 칸(정답률이 78% 안팎에 머문다). 자리 찾는 중에 술술 두 번이면 두 칸(6학년이 한 자리 더하기를 오래 하지 않게).
 * 내리기: 틀림 +2 · 맞힘 −1 이 4가 되면 한 칸. 내려와서도 또 틀리면 2칸·3칸(한 태블릿을 여러 아이가 쓴다).
 * @param {any} A @param {boolean} ok @param {boolean} fast @param {number} top
 */
export function ladderStep(A, ok, fast, top) {
  const from = A.lv;
  if (!ok) {
    A.cal = 0; A.run = 0; A.pt = Math.max(0, A.pt - WRONG); A.miss += 2;
    if (A.miss < MISS) return 0;
    A.fall = Math.min(3, A.fall + 1); A.lv = Math.max(0, from - A.fall); A.miss = 0; A.pt = 0;
    return A.lv - from;
  }
  A.miss = Math.max(0, A.miss - 1); A.run = fast ? Math.min(9, A.run + 1) : 0;
  if (A.run >= 6) A.cal = 1;                                   // 여섯 번 잇달아 술술 = 한참 쉬운 자리(윗학년이 기기를 이어 받았다) → 다시 건너뛰기
  if (A.cal && A.run >= RUN) { A.lv = Math.min(top, from + JUMP); A.run = 0; A.pt = 0; A.fall = 0; return A.lv - from; }
  A.pt += fast ? FAST : SLOW;
  if (A.pt < UP) return 0;
  if (from >= top) { A.pt = UP - 1; return 0; }
  A.lv = from + 1; A.pt = 0; A.fall = 0; return 1;
}
