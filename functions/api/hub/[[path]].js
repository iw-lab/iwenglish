// 학교 허브 중계 — 게임 페이지와 같은 오리진(/api/hub/*)에서 daum 계정 허브 워커로 넘긴다(2026-10-10 리마스터).
// 🔴 허브는 이 중계가 붙이는 비밀 머리글(HUB_PROXY_KEY)이 있어야만 받는다. 아이 IP 는 원문을 넘기지 않고
//    «날짜를 섞은 해시 16자»만 넘긴다(학교 와이파이 하루 상한 전용 — 저장소에 IP 원문 0).
const ALLOW = new Set(['school', 'schools', 'me', 'select', 'pack', 'grade', 'spend', 'refund', 'result', 'play', 'ghost', 'ghosts', 'dsum']);
const J = (body, status) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
async function ipHash(ip, salt) {
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${day}|${ip}`));
  return [...new Uint8Array(h).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function onRequest({ request, env, params }) {
  const seg = Array.isArray(params.path) ? params.path.join('/') : String(params.path || '');
  if (!ALLOW.has(seg)) return J({ error: 'not found' }, 404);
  // GET·POST 말고는 받지 않는다 — 예전엔 PUT·DELETE 도 GET 으로 바꿔 비밀 머리글을 붙여 넘겼다(2026-12-01 창의력퀴즈 codex·gemini 교차검증)
  if (request.method !== 'GET' && request.method !== 'POST') return J({ error: 'method' }, 405);
  // 남의 사이트가 아이 브라우저로 이 중계를 부르게 하지 않는다(text/plain POST 는 사전 확인 없이 날아온다) — 브라우저가 붙이는 Sec-Fetch-Site 로 가른다
  // same-site(같은 상위 도메인의 다른 하위 사이트)도 막는다 · Sec-Fetch-Site 를 안 보내는 옛 Safari 는 Origin 머리글로 한 번 더(2026-12-02 소리 나루 gemini·codex·meta 교차검증)
  const sfs = request.headers.get('sec-fetch-site');
  if (sfs === 'cross-site' || sfs === 'same-site') return J({ error: 'origin' }, 403);
  const org = request.headers.get('origin');
  if (org && org !== new URL(request.url).origin)   /* Origin: null(옛 Safari 샌드박스 iframe)도 남이다 — 요즘 브라우저는 Sec-Fetch-Site 로 이미 막힌다(2026-12-05 도토리 8way) */ return J({ error: 'origin' }, 403);
  if (!env.HUB_URL || !env.HUB_PROXY_KEY) return J({ error: 'config' }, 503);
  const src = new URL(request.url), dst = new URL(env.HUB_URL.replace(/\/$/, '') + '/' + seg + src.search);
  const headers = { 'x-bo-proxy': env.HUB_PROXY_KEY, 'content-type': 'application/json' };
  const ip = request.headers.get('cf-connecting-ip');
  if (ip && env.IP_SALT) headers['x-bo-iph'] = await ipHash(ip, env.IP_SALT);
  const init = { method: request.method, headers, redirect: 'manual' };   // 허브가 다른 곳으로 돌려보내도 비밀 머리글을 들고 따라가지 않는다
  if (init.method === 'POST') {   // 본문은 8KB 까지만 읽는다 — 큰 본문을 통째로 메모리에 올린 뒤 재면 동시 요청으로 중계를 말릴 수 있다(2026-10-19 codex·gemini 교차검증)
    if (Number(request.headers.get('content-length') || 0) > 8192) return J({ error: 'big' }, 413);
    const rd = request.body?.getReader(); const parts = []; let n = 0;
    if (rd) for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.byteLength; if (n > 8192) { rd.cancel().catch(() => {}); return J({ error: 'big' }, 413); } parts.push(value); }
    const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.byteLength; } init.body = new TextDecoder().decode(buf);
  }
  try {
    const r = await fetch(dst, init);
    if (r.status >= 300 && r.status < 400) return J({ error: 'hub' }, 502);
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' /* 순위도 캐시 금지 — 판 끝나고 바로 열면 옛 점수가 보였다(e2e R-9 · 응답에 «내 학교»가 섞여 개인화이기도 하다) */ } });
  } catch { return J({ error: 'hub' }, 502); }
}
