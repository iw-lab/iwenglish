// game-builder 학교 허브 워커(키트 정본 = ~/.claude/skills/game-builder/kit/school-hub) — daum 계정. D1 «<게임>-hub» + NEIS 학교 확인.
// 원본 = 비트:온(music, 2026-10-10) ← 콩콩배구 ← 꿀꺽 행성. 고칠 때는 키트를 고치고 각 게임에 다시 깐다(install.sh).
// 🔴 게임 페이지(Pages, naver 계정)의 functions/api/hub 가 비밀 머리글(PROXY_KEY)을 붙여 부를 때만 받는다 —
//    workers.dev 주소로 바로 오는 요청은 403(IP 해시 머리글을 위조해 하루 상한을 비켜 가지 못하게).
// 라우트: GET /school?q=&sido= · GET /schools?did= · POST /me|/select|/pack|/grade|/spend|/refund|/result  (본문 = {did, …})
import { Hub } from './hub.js';
import { originOk, ipHash } from './direct.js';
export { HubDO } from './do.js';   // 저장소가 Durable Object(HUB_DO 바인딩)인 허브만 쓴다 — D1 허브엔 묶이지 않은 클래스로 남는다
import { cleanQuery, isCode, isSido, isDid, searchUrl, codeUrl, parseNeis, ymdKst, shortName, didHash, searchSchools, schoolByCode } from '../shared/school.js';

const J = (body, status = 200, cacheSec = 0) => new Response(JSON.stringify(body), { status, headers: {
  'content-type': 'application/json; charset=utf-8', 'cache-control': cacheSec ? `public, max-age=${cacheSec}` : 'no-store' } });
/* 직접 연결(1.10.0 · 2026-10-19 타자왕국 «Pages 함수 하루 10만 무료 한도» — 중계를 걷고 게임이 워커를 바로 부른다):
   DIRECT_ORIGINS(쉼표 · «*.도메인» 허용)에 든 출처의 브라우저 요청만 비밀 머리글 없이 받는다. IP 해시는 워커가 직접(IP_SALT · 원문 저장 0) */
const cors = (res, origin) => { if (!origin) return res; const h = new Headers(res.headers); h.set('access-control-allow-origin', origin); h.set('vary', 'origin'); return new Response(res.body, { status: res.status, headers: h }); };
const hubOf = (env) => new Hub({ db: env.DB, secret: env.QUIZ_KEY, free: env.FREE_PLAY === '1', nocap: env.NO_CAP === '1', switchPerDay: env.SCHOOL_SWITCH_PER_DAY, minDevices: env.MIN_SCHOOL_DEVICES, fund: env.QUIZ_FUND === '1' });
// 저장소: D1(env.DB) 이 있으면 그대로, 없고 HUB_DO 가 있으면 Durable Object 하나에 맡긴다(같은 Hub 코드 · 같은 스키마·트리거)
const handle = (env, path, body) => (env.DB || !env.HUB_DO ? hubOf(env).handle(path, body) : env.HUB_DO.get(env.HUB_DO.idFromName(env.HUB_ID || 'hub')).handle(path, body));
const POSTS = new Set(['/me', '/select', '/pack', '/grade', '/spend', '/refund', '/result', '/play', '/ghost', '/ghosts', '/dsum']);
const adminOf = (env, op, a) => (env.DB || !env.HUB_DO ? hubOf(env).admin(op, a) : env.HUB_DO.get(env.HUB_DO.idFromName(env.HUB_ID || 'hub')).admin(op, a));
/* 🚚 이사 길(1.19.0 · 2026-11-04 «허브를 korea 로 · 기록째») — ADMIN_KEY(32자+) 가 깔린 허브에서, 같은 열쇠를 x-bo-admin 머리글로 낸 요청만.
   열쇠가 없거나 틀리면 «없는 길»(404)처럼 보인다. 브라우저 직접 연결·중계 길과 섞이지 않게 맨 먼저 가른다 */
async function keyOk(got, want) {
  if (!want || want.length < 32 || !got) return false;
  const e = new TextEncoder(), a = new Uint8Array(await crypto.subtle.digest('SHA-256', e.encode(got))), b = new Uint8Array(await crypto.subtle.digest('SHA-256', e.encode(want)));
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0;
}
export async function adminRoute(req, env, url, path) {
  if (!(await keyOk(req.headers.get('x-bo-admin') || '', env.ADMIN_KEY || ''))) return J({ error: 'not found' }, 404);
  if (path === '/admin/count' && req.method === 'GET') { const r = await adminOf(env, 'count', {}); return J(r.body, r.status); }
  if (path === '/admin/dump' && req.method === 'GET') { const r = await adminOf(env, 'dump', { t: url.searchParams.get('t'), after: url.searchParams.get('after'), n: url.searchParams.get('n') }); return J(r.body, r.status); }
  if (path === '/admin/load' && req.method === 'POST' && env.FROZEN === '1') return J({ error: 'moving' }, 503);   /* 얼린 옛 허브엔 넣지 않는다(교차검증 gemini·grok·meta) */
  if (path === '/admin/load' && req.method === 'POST') { let b; try { b = await req.json(); } catch { return J({ error: 'json' }, 400); } const r = await adminOf(env, 'load', { t: b?.t, rows: b?.rows }); return J(r.body, r.status); }
  return J({ error: 'not found' }, 404);
}

async function neis(url, ctx) {   // NEIS 조회 — 엣지 캐시 7일(학교 목록은 거의 안 바뀐다). 장애면 null(캐시하지 않는다)
  const cache = caches.default, key = new Request(url);
  const hit = await cache.match(key); if (hit) return hit.json();
  try {
    const r = await fetch(url, { cf: { cacheTtl: 0 } }); if (!r.ok) return null;
    const list = parseNeis(await r.json(), ymdKst()); if (!list) return null;
    ctx.waitUntil(cache.put(key, new Response(JSON.stringify(list), { headers: { 'cache-control': 'public, max-age=604800' } })));
    return list;
  } catch { return null; }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url); let path = url.pathname;
    if (path === '/health') return J({ ok: true, v: 1, frozen: env.FROZEN === '1' });
    if (path.startsWith('/admin/')) return adminRoute(req, env, url, path);
    /* 시험 칸 — 자동 시험 브라우저가 /qa/… 로 부르면 같은 코드·다른 저장칸(이름 뒤 -qa). D1 을 쓰는 허브엔 칸이 없으니 404 */
    if (path.startsWith('/qa/')) { if (env.DB || !env.HUB_DO) return cors(J({ error: 'qa' }, 404), req.headers.get('origin') || ''); env = { ...env, HUB_ID: `${env.HUB_ID || 'hub'}-qa` }; path = path.slice(3); }
    /* IP 하나당 1분 상한(1.11.0 · RL 바인딩이 있을 때만) — 넘으면 저장소에 닿기 전에 429 */
    if (env.RL) { try { const { success } = await env.RL.limit({ key: req.headers.get('cf-connecting-ip') || 'none' }); if (!success) return cors(J({ error: 'busy' }, 429), originOk(req.headers.get('origin') || '', env.DIRECT_ORIGINS) ? req.headers.get('origin') : ''); } catch { /* 상한기 장애 — 막지 않는다 */ } }
    if ((path === '/xfer/put' || path === '/xfer/take') && (env.XFER_ORIGINS || env.XFER === '1')) return xferRoute(req, env, path);   /* 기기 옮김 코드(키트 1.37 · 켠 게임만 — XFER_ORIGINS 또는 XFER=1) */
    const origin = req.headers.get('origin') || '';
    const direct = originOk(origin, env.DIRECT_ORIGINS) && !!env.IP_SALT;
    if (direct && req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } });
    if (direct) return cors(await route(req, env, ctx, url, path, await ipHash(req.headers.get('cf-connecting-ip') || '', env.IP_SALT)), origin);
    if (!env.PROXY_KEY || req.headers.get('x-bo-proxy') !== env.PROXY_KEY) return J({ error: 'proxy' }, 403);
    return route(req, env, ctx, url, path, /^[0-9a-f]{16}$/.test(req.headers.get('x-bo-iph') || '') ? req.headers.get('x-bo-iph') : '');
  },
};
/** 본문을 max 바이트까지만 읽는다 — 넘으면 null(통째로 메모리에 올리지 않는다) */
async function readMax(req, max) {
  if (Number(req.headers.get('content-length') || 0) > max) return null; const rd = req.body?.getReader(); if (!rd) return ''; const parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.byteLength; if (n > max) { rd.cancel().catch(() => {}); return null; } parts.push(value); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.byteLength; } return new TextDecoder().decode(buf);
}
async function route(req, env, ctx, url, path, iph) {
  {
    if (path === '/school' && req.method === 'GET') {
      const q = cleanQuery(url.searchParams.get('q')), sido = url.searchParams.get('sido') || '';
      /* 허브에 실은 전체 목록에서 먼저(나이스는 키 없이 5곳까지라 흔한 이름은 우리 학교가 안 나왔다 · 키트 1.7.0) — 없으면 나이스(새로 연 학교) */
      const local = searchSchools(url.searchParams.get('q'), isSido(sido) ? sido : '');
      if (local.length) return J({ list: local.map((s) => ({ ...s, short: shortName(s.name) })) }, 200, 300);
      if (!q) return J({ list: [] });
      const list = await neis(searchUrl(q, isSido(sido) ? sido : undefined), ctx);
      return list ? J({ list: list.map((s) => ({ ...s, short: shortName(s.name) })) }, 200, 300) : J({ list: [], error: 'neis' }, 502);
    }
    if (path === '/schools' && req.method === 'GET') {
      const did = url.searchParams.get('did') || '';
      const r = await handle(env, '/top', isDid(did) ? { dh: await didHash(did) } : {});
      return J(r.body, r.status);
    }
    if (path === '/wk' && req.method === 'GET') { const r = await handle(env, '/wk', {}); return J(r.body, r.status, 300); }
    if (req.method !== 'POST' || !POSTS.has(path)) return J({ error: 'not found' }, 404);
    /* 이사 중(FROZEN=1) — 쓰기는 잠깐 쉰다(게임은 «안 닿음»으로 보고 점수 없는 판으로 연다 · 옮긴 뒤 새 허브에서 이어진다) */
    if (env.FROZEN === '1') return J({ error: 'moving' }, 503);
    /* 직결판은 중계의 8KB 문을 안 지난다 → 여기서도 32KB 까지만 읽는다(부활문제대전 gemini·grok·meta 교차검증) */
    const raw = await readMax(req, 32768); if (raw === null) return J({ error: 'big' }, 413);
    let b; try { b = JSON.parse(raw); } catch { return J({ error: 'json' }, 400); }
    if (!b || !isDid(b.did)) return J({ error: 'did' }, 400);
    const body = { ...b, dh: await didHash(b.did), iph };
    if (path === '/select') {   // 학교는 서버가 NEIS 로 다시 확인한 것만 — 클라이언트가 보낸 이름은 쓰지 않는다
      const code = String(b.code || ''), sido = String(b.sido || '');
      if (!isCode(code) || !isSido(sido)) return J({ error: 'code' }, 400);
      /* 목록(허브에 실은 전국 초등학교)으로 먼저 확인 — 외부(나이스) 요청 0 · 목록에 없을 때만 나이스(1.12.0) */
      const known = schoolByCode(code, sido);
      if (known) body.school = { ...known, short: shortName(known.name) };
      else {
        const list = await neis(codeUrl(code, sido), ctx);
        const sch = list && list.find((x) => x.code === code);
        if (!sch) return J({ error: list ? 'school' : 'neis' }, list ? 400 : 502);
        body.school = sch;
      }
    }
    const r = await handle(env, path, body);
    return J(r.body, r.status);
  }
}

/* 기기 옮김 코드(키트 1.37 · README «기기 옮기기 코드») — 출처 = DIRECT_ORIGINS(직결판) 또는 XFER_ORIGINS(중계판 · 이 두 길만). 본문 24 KiB 까지만 읽는다 */
const XJ = (body, status, origin) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': origin, vary: 'origin' } });
async function xferRoute(req, env, path) {
  const origin = req.headers.get('origin') || '';
  if (!(originOk(origin, env.DIRECT_ORIGINS) || originOk(origin, env.XFER_ORIGINS)) || !env.IP_SALT) return J({ error: 'origin' }, 403);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'origin' } });
  if (req.method !== 'POST') return XJ({ error: 'method' }, 405, origin);
  if (env.DB || !env.HUB_DO) return XJ({ error: 'store' }, 404, origin);
  if (env.FROZEN === '1') return XJ({ error: 'moving' }, 503, origin);
  if (Number(req.headers.get('content-length') || 0) > 24576) return XJ({ error: 'big' }, 413, origin);
  const rd = req.body?.getReader(); const parts = []; let n = 0;
  if (rd) for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.byteLength; if (n > 24576) { rd.cancel().catch(() => {}); return XJ({ error: 'big' }, 413, origin); } parts.push(value); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.byteLength; }
  let b; try { b = JSON.parse(new TextDecoder().decode(buf)); } catch { return XJ({ error: 'json' }, 400, origin); }
  const iph = await ipHash(req.headers.get('cf-connecting-ip') || '', env.IP_SALT);
  const stub = env.HUB_DO.get(env.HUB_DO.idFromName(env.HUB_ID || 'hub'));
  const r = path === '/xfer/put' ? await stub.xfer('put', { save: b?.save, iph }) : await stub.xfer('take', { code: b?.code, iph });
  return XJ(r.body, r.status, origin);
}
