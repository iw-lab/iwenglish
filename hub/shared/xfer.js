// 계획 2부 E0 — 기기를 바꿔도 이어지게: 계정 없이 «옮김 코드» 6자로 기록 옮기기.
//   이 기기 기록을 허브에 맡김 → 코드 6자 → 새 기기에서 코드 입력 → 한 번만 꺼냄(꺼내면 허브에서 지움) · 7일 지나면 저절로 지움.
//   허브 워커(DO)·로컬 시험 서버(vite)·node 시험이 이 파일 하나를 같이 쓴다.
//   🔒 저장 내용은 허브가 해석하지 않는다(크기·JSON 모양만) — 받는 기기가 save.js 의 검사(loadSave 와 같은 칸별 검사)를 거쳐서만 쓴다.
export const XFER_ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';   // 31자 — 0·O·1·I·L 은 헷갈려서 뺐다
export const XFER_LEN = 6;                                  // 31^6 ≈ 8.9억
export const XFER_TTL = 7 * 86400e3;                        // 7일(다음 주 같은 수업 시간까지)
export const XFER_MAX = 8000;                               // 저장 글자 수 상한(지금 꽉 찬 기록 ≈ 3천)
export const XFER_CAP = { put: 60, take: 60, miss: 20 };    // IP 해시 하나 하루 — 맡기기·꺼내기·틀린 코드(한 학교가 한 IP 라 넉넉히 · 틀린 코드는 좁게 = 코드 맞히기 막음)

/** 코드 만들기 — 고른 난수(248 = 31×8 미만만 써서 치우침 없음) */
export function makeCode(rand = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  let s = '';
  while (s.length < XFER_LEN) for (const b of rand(16)) { if (b < 248 && s.length < XFER_LEN) s += XFER_ABC[b % 31]; }
  return s;
}
/** 친 코드 다듬기 — 띄어쓰기·줄표 빼고 대문자 · 헷갈리는 글자(0→O 없음이라 거절) · 모양이 틀리면 '' */
export function cleanCode(v) {
  const s = String(v ?? '').toUpperCase().replace(/[\s-]/g, '');
  if (s.length !== XFER_LEN) return '';
  for (const ch of s) if (!XFER_ABC.includes(ch)) return '';
  return s;
}
/** 맡길 저장 — 글자 수 상한 · {version, data:객체} 모양만 본다(칸 검사는 받는 기기가) */
export function checkSave(v) {
  if (typeof v !== 'string' || !v.length || v.length > XFER_MAX) return false;
  try { const o = JSON.parse(v); return !!o && typeof o === 'object' && !Array.isArray(o) && Number.isInteger(o.version) && !!o.data && typeof o.data === 'object' && !Array.isArray(o.data); } catch { return false; }
}
/** 하루 칸 — 한국 날짜 */
export const xferDay = (now) => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);

/** 저장소 하나(SQL exec 를 받는 무엇이든)에 대한 맡기기·꺼내기. sql(q, ...args) → 행 배열 */
export function xferStore(sql) {
  let ready = false;
  const init = () => {
    if (ready) return;
    sql('CREATE TABLE IF NOT EXISTS xfer (code TEXT PRIMARY KEY, data TEXT NOT NULL, exp INTEGER NOT NULL)');
    sql('CREATE INDEX IF NOT EXISTS xfer_exp ON xfer(exp)');   // 지난 코드 지우기가 표 전체를 안 훑게
    sql('CREATE TABLE IF NOT EXISTS xcap (day TEXT NOT NULL, iph TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, iph, k))');
    ready = true;
  };
  /* 상한 — 넘었으면 false(세지 않음) · 아니면 하나 세고 true */
  const cap = (iph, k, now) => {
    const day = xferDay(now); const who = iph || 'none';
    const n = sql('SELECT n FROM xcap WHERE day = ? AND iph = ? AND k = ?', day, who, k)[0]?.n | 0;
    if (n >= XFER_CAP[k]) return false;
    sql('INSERT INTO xcap (day, iph, k, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, iph, k) DO UPDATE SET n = n + 1', day, who, k);
    return true;
  };
  return {
    put(save, iph, now = Date.now()) {
      init();
      if (typeof save === 'string' && save.length > XFER_MAX) return { status: 413, body: { error: 'big' } };
      if (!checkSave(save)) return { status: 400, body: { error: 'save' } };
      if (!cap(iph, 'put', now)) return { status: 429, body: { error: 'cap' } };
      sql('DELETE FROM xfer WHERE exp < ?', now);
      sql('DELETE FROM xcap WHERE day < ?', xferDay(now - 3 * 86400e3));
      for (let i = 0; i < 8; i++) {
        const code = makeCode();
        if (sql('SELECT code FROM xfer WHERE code = ?', code).length) continue;
        sql('INSERT INTO xfer (code, data, exp) VALUES (?, ?, ?)', code, save, now + XFER_TTL);
        return { status: 200, body: { code, exp: now + XFER_TTL } };
      }
      return { status: 503, body: { error: 'busy' } };
    },
    take(code, iph, now = Date.now()) {
      init();
      const c = cleanCode(code);
      if (!c) return { status: 400, body: { error: 'code' } };
      const day = xferDay(now); const who = iph || 'none';
      if ((sql('SELECT n FROM xcap WHERE day = ? AND iph = ? AND k = ?', day, who, 'miss')[0]?.n | 0) >= XFER_CAP.miss) return { status: 429, body: { error: 'cap' } };
      if (!cap(iph, 'take', now)) return { status: 429, body: { error: 'cap' } };
      sql('DELETE FROM xfer WHERE exp < ?', now);   /* 맡기기가 없어도 꺼낼 때 지난 것을 지운다(색인 xfer_exp) */
      const row = sql('SELECT data, exp FROM xfer WHERE code = ?', c)[0];
      if (!row || row.exp < now) { if (row) sql('DELETE FROM xfer WHERE code = ?', c); cap(iph, 'miss', now); return { status: 404, body: { error: 'none' } }; }
      sql('DELETE FROM xfer WHERE code = ?', c);   // 한 번만 — 꺼내면 바로 지운다
      return { status: 200, body: { save: row.data } };
    },
  };
}
