// 도형 돌리기 문제 그림(1.39 · 2026-12-10 풀기 퍼즐) — 허브 hub/shared/rot.js 의 ⟦s:hhhh⟧ 표식(4×4 칸 16비트)을
//   가운데 맞춘 SVG 로 바꾼다. 가운데에 두므로 CSS rotate(90deg) 한 그림 = rot.js rotCW 한 표식(톡 돌리기 화면이 이걸 쓴다).
export function shapeSVG(m, cls = '') {
  const cells = []; for (let i = 0; i < 16; i++) if ((m >> i) & 1) cells.push([i & 3, i >> 2]);
  if (!cells.length) return '';
  const w = Math.max(...cells.map((c) => c[0])) + 1, h = Math.max(...cells.map((c) => c[1])) + 1, ox = (4 - w) / 2, oy = (4 - h) / 2;
  return `<svg class="gb-shape ${cls}" viewBox="-0.3 -0.3 4.6 4.6" role="img" aria-label="도형"><rect class="gb-shape-bg" x="-0.3" y="-0.3" width="4.6" height="4.6" rx="0.5"/>${cells.map(([x, y]) => `<rect class="gb-shape-c" x="${x + ox}" y="${y + oy}" width="1" height="1" rx="0.1"/>`).join('')}</svg>`;
}
export const markMask = (mk) => { const r = /⟦s:([0-9a-f]{4})⟧/.exec(String(mk)); return r ? parseInt(r[1], 16) : 0; };
/** 글(이미 이스케이프된 HTML) 안의 도형 표식을 그림으로 */
export const rotHTML = (html) => String(html).replace(/⟦s:([0-9a-f]{4})⟧/g, (_, hx) => shapeSVG(parseInt(hx, 16)));
