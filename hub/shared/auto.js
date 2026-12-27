// 이용권 문제 «실력대로 자동»(1.48 · 2026-12-27 사용자 «입장권 문제는 하나의 주제로 좁혀서 왕국시리즈처럼 실력에 맞는 문제가 자동으로 · 접근성이 떨어지거든»).
//   전엔 과목(수학·영어·음악…)과 학년을 아이가 골라야 했고 기본이 3학년이라, 처음 온 저학년이 놀기 전에 모르는 문제를 만났다.
//   주제 하나: lad = 셈 25단계(kit/ladder 정본) · sem = 셈 직접 입력 21단계 · 그 밖(kor·eng·rot·sci…)은 그 과목의 학년 단계. 누구나 맨 아래에서 시작한다.
//   자리(lad)는 «기기»가 들고 다니고(요청에 실어 보냄) 서버는 저장하지 않는다 — 표·칸을 안 늘린다. 채점은 봉인 묶음 안의 자리로 하므로 중간에 바꿔 보낼 수 없다.
//   자리를 속여도 얻는 건 «쉬운 문제»뿐이고, 쉬운 문제는 원래 학년 단추로 고를 수 있었다.
import { STEPS, cleanLadder, freshLadder, ladderStep } from './ladder.js';
import { ladderPack, gradeLadder } from './gen.js';
import { makeQuestions, qHash } from './quiz.js';
import { makeSemPack, semLadder } from './sempack.js';
import { createRng } from './rng.js';

const LOW = { math: 1, kor: 1, body: 1 };                       // 나머지 과목은 3학년부터(교과가 3학년에 시작)
const gradesOf = (/** @type {string} */ s) => { const lo = LOW[/** @type {'math'} */ (s)] || 3; return Array.from({ length: 7 - lo }, (_, i) => lo + i); };
const MS_FAST = 8000, MS_FAST_STEP = 5000;                                      // 학년 단계 과목 = 문항당 · 셈 직접 입력 = 조각당
/** 단계 수 − 1 · 이름 */
const topOf = (/** @type {string} */ s) => (s === 'lad' ? STEPS.length : s === 'sem' ? semLadder().length : gradesOf(s).length) - 1;
export const autoName = (/** @type {string} */ s, /** @type {number} */ lv) => (s === 'lad' ? STEPS[lv].name : s === 'sem' ? semLadder()[lv].name : '');   // 학년은 화면에 안 적는다(«동생 문제»라고 느끼지 않게)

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
