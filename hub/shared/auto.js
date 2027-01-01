// 이용권 문제 «실력대로 자동»(1.48 · 2026-12-27 사용자 «입장권 문제는 하나의 주제로 좁혀서 왕국시리즈처럼 실력에 맞는 문제가 자동으로 · 접근성이 떨어지거든»).
//   전엔 과목(수학·영어·음악…)과 학년을 아이가 골라야 했고 기본이 3학년이라, 처음 온 저학년이 놀기 전에 모르는 문제를 만났다.
//   주제 하나: lad = 셈 25단계(kit/ladder 정본) · sem = 셈 직접 입력 21단계 · 그 밖(kor·eng·rot·sci…)은 그 과목의 학년 단계. 누구나 맨 아래에서 시작한다.
//   자리(lad)는 «기기»가 들고 다니고(요청에 실어 보냄) 서버는 저장하지 않는다 — 표·칸을 안 늘린다. 채점은 봉인 묶음 안의 자리로 하므로 중간에 바꿔 보낼 수 없다.
//   자리를 속여도 얻는 건 «쉬운 문제»뿐이고, 쉬운 문제는 원래 학년 단추로 고를 수 있었다.
import { STEPS, UP, MISS, cleanLadder, freshLadder, ladderStep } from './ladder.js';
import { ladderPack, ladderItem, gradeLadder } from './gen.js';
import { chunk } from './chunk.js';
import { vary, askKey } from './vary.js';
import { makeQuestions, qHash } from './quiz.js';
import { makeSemPack, semLadder } from './sempack.js';
import { createRng } from './rng.js';

const LOW = { math: 1, kor: 1, body: 1 };                       // 나머지 과목은 3학년부터(교과가 3학년에 시작)
const gradesOf = (/** @type {string} */ s) => { const lo = LOW[/** @type {'math'} */ (s)] || 3; return Array.from({ length: 7 - lo }, (_, i) => lo + i); };
const MS_FAST = 8000, MS_FAST_STEP = 5000;                                      // 학년 단계 과목 = 문항당 · 셈 직접 입력 = 조각당
/** 단계 수 − 1 · 이름 */
const topOf = (/** @type {string} */ s) => (s === 'lad' ? STEPS.length : s === 'sem' ? semLadder().length : gradesOf(s).length) - 1;
export const autoName = (/** @type {string} */ s, /** @type {number} */ lv) => (s === 'lad' ? STEPS[lv].name : s === 'sem' ? semLadder()[lv].name : '');   // 학년은 화면에 안 적는다(«동생 문제»라고 느끼지 않게)

/** 층 올리기 묶음(나만의 도시 짓기) — 다섯 문제: 쉬운 것 하나로 시작해 제 단계, 끝은 한 칸 위 */
export const CLIMB = [-1, 0, 0, 0, 1];
/** 빠르기 잣대(ms) — a 안이면 덤 가득, b 가 지나면 덤 없음. 문제가 어려울수록 넉넉하다(문제마다 누르고 넘어가는 1.3초 포함) */
export const climbTime = (/** @type {number[]} */ st, ex = 0) => { let a = ex | 0, b = ex | 0; for (const i of st) { const q = STEPS[i].fast * 100; a += 1300 + q * .25; b += 1300 + q * 1.5; } return { a: Math.round(a), b: Math.round(b) }; };
/** 점수 0~1000 = 맞힌 것 × 100 × (1 + 빠르기 0~1) */
export const climbScore = (/** @type {number[]} */ st, /** @type {number} */ ok, /** @type {number} */ ms, ex = 0) => { const { a, b } = climbTime(st, ex); return Math.round(ok * 100 * (1 + Math.max(0, Math.min(1, (b - ms) / (b - a))))); };
/** 다르게 묻기(빈칸·크기 비교·이야기…, vary.js)가 나올 몫 — 첫 문제는 늘 보통 셈 */
const VARY = .6;
export function climbPack(/** @type {number} */ seed, /** @type {any} */ from, hard = false, /** @type {string[]|null} */ avoid = null) {
  const top = STEPS.length - 1, lad = Number.isInteger(from?.lv) ? cleanLadder(from, top) : freshLadder(), R = createRng((seed ^ 0x2BADC11) >>> 0), seen = new Set(), old = new Set(avoid || []), kinds = new Set(), its = /** @type {any[]} */ ([]), n = CLIMB.length, up = hard ? 1 : 0;
  const key = (/** @type {any} */ q) => askKey(q.q, q.c.slice(0, 3)), was = (/** @type {any} */ q) => old.has(qHash(key(q)));
  while (its.length < n) {   // 큰 셈은 조각 2~3개가 잇달아 한 칸씩 차지한다(1.52). 남은 칸에 안 들어가면 한 칸짜리, 그래도 없으면 한 단계 아래에서
    const left = n - its.length, d = its.length && left > 1 ? 0 : CLIMB[its.length]; let at = Math.max(0, Math.min(top, lad.lv + d + up));
    if (its.length && R.next() < VARY) { let v = null; for (let k = 0; k < 30; k++) { const o = vary(at, R.next, kinds); if (o && !seen.has(key(o)) && !was(o)) { v = o; break; } } if (v) { kinds.add(v.kind); seen.add(key(v)); its.push(v); continue; } }
    let u = chunk(at, R.next); const fit = (/** @type {number} */ k) => u.length <= left && !(its.length === 0 && u.length > 1) && !u.some((/** @type {any} */ q) => seen.has(q.q)) && !(k < 30 && was(u[0]));   // 최근 본 것은 30번까지 피해 본다
    for (let k = 0; k < 400 && !fit(k); k++) { if (k % 40 === 39) at = Math.max(0, at - 1); u = chunk(at, R.next); }
    for (const q of u.slice(0, left)) { seen.add(q.q); its.push(q); }
  }
  const qs = its.map((it) => { const h = qHash(key(it)), c = it.c.slice(0, 3), at = Math.floor(R.next() * 3), t = c[0]; c[0] = c[at]; c[at] = t; return { text: it.q, choices: c, answer: at, h, ...(it.of ? { of: it.of, k: it.k, n: it.n, why: it.why } : {}) }; });
  return { qs, st: its.map((it) => it.step), lad, ex: its.reduce((s, it) => s + (it.ex || 0), 0) };   // ex = 긴 글을 읽는 데 더 주는 시간(ms)
}
/** 층 올리기 묶음의 다음 자리 — 한 판에 한 칸까지만(2026-12-28 사용자 «한자리수 더하기에서 몇문제만에 바로 두자리 곱하기 두자리 나온다고?»: 빠르면 두 칸씩 건너뛰어 세 판이면 열두 칸이었다).
 *  다 맞히고 빠르면 한 칸 · 다 맞히면 두 판에 한 칸 · 넷 맞히면 제자리 · 셋이면 두 판에 한 칸 아래 · 둘 이하면 바로 한 칸 아래 */
export function climbStep(/** @type {any} */ from, /** @type {number} */ ok, /** @type {number} */ n, /** @type {number} */ fast) {
  const top = STEPS.length - 1, A = cleanLadder(from, top), was = A.lv; A.cal = 0; A.run = 0; A.fall = 0;
  if (ok >= n) { A.miss = 0; A.pt += fast >= .5 ? UP : UP / 2; if (A.pt >= UP) { A.pt = was < top ? 0 : UP - 1; A.lv = Math.min(top, was + 1); } }
  else if (ok <= n - 2) { A.pt = 0; A.miss += ok <= n - 3 ? MISS : MISS / 2; if (A.miss >= MISS) { A.miss = 0; A.lv = Math.max(0, was - 1); } }
  return { lad: A, name: STEPS[A.lv].name, move: A.lv - was };
}
/** 묶음 내기 → { qs, st: 문항별 단계, lad: 깨끗이 한 자리 } */
export function autoPack(/** @type {number} */ seed, /** @type {string} */ subject, /** @type {any} */ from, /** @type {number} */ n, /** @type {string[]|null} */ avoid = null) {
  const top = topOf(subject), lad = Number.isInteger(from?.lv) ? cleanLadder(from, top) : freshLadder(), old = new Set(avoid || []);
  if (subject === 'sem') { const L = semLadder(), st = [Math.max(0, lad.lv - 1), lad.lv, lad.lv];   // 첫 문제만 몸풀기
     return { qs: makeSemPack(seed, 0, st.map((i) => L[i].id)), st, lad }; }
  if (subject === 'lad') {
    const R = createRng((seed ^ 0x1ADDE12) >>> 0), its = ladderPack(lad, n, R.next, (/** @type {string} */ q) => old.has(qHash(q)));
    // 보기 셋(이 키트의 다른 과목과 같은 수) — 정답 + 그럴듯한 오답 둘, 자리는 섞는다
    const qs = its.map((it) => { const c = it.c.slice(0, 3), at = Math.floor(R.next() * 3), t = c[0]; c[0] = c[at]; c[at] = t; return { text: it.q, choices: c, answer: at }; });
    return { qs, st: its.map((it) => it.step), lad };
  }
  const G = gradesOf(subject), qs = [], st = [];
  for (const [lv, k] of [[Math.max(0, lad.lv - 1), n >= 4 ? 2 : 1], [lad.lv, n >= 4 ? n - 2 : n - 1]]) {   // 앞은 한 학년 아래 몸풀기
    const got = makeQuestions((seed + lv * 7919 + qs.length) >>> 0, { subject, grade: G[lv], count: k, avoid: [...(avoid || []), ...qs.map((q) => qHash(q.text))] });
    for (const q of got) { qs.push(q); st.push(lv); }
  }
  return { qs, st, lad };
}
/** 채점 뒤 자리 → { lad, name, move } · ms = 묶음을 받고 낸 시간, units = 문항(또는 조각) 수 */
export function autoGrade(/** @type {string} */ subject, /** @type {any} */ from, /** @type {number[]} */ st, /** @type {boolean[]} */ right, /** @type {number} */ ms, /** @type {number} */ units) {
  const top = topOf(subject), lad = cleanLadder(from, top), was = lad.lv, per = ms / Math.max(1, units);
  gradeLadder(lad, st, right, per, ladderStep, subject === 'lad' ? {} : { top, fastMs: subject === 'sem' ? MS_FAST_STEP : MS_FAST });
  if (subject !== 'lad') lad.lv = Math.min(lad.lv, was + 2);   // 단계가 성긴 사다리는 한 묶음에 두 칸까지
  return { lad, name: autoName(subject, lad.lv), move: lad.lv - was };
}
