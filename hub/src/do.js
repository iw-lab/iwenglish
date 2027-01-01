// 학교 허브 Durable Object — D1 대신 DO 내장 SQLite(무료 플랜 · 계정 D1 상한과 무관). 인스턴스 하나(idFromName('hub'))가 모든 요청을 차례로 받는다.
// 배선 = wrangler.toml 의 HUB_DO 바인딩 + migrations new_sqlite_classes(키트 hub/wrangler.do.toml.tmpl · install.sh --store do).
import { DurableObject } from 'cloudflare:workers';
import { Hub, doD1 } from './hub.js';
import { xferStore } from '../shared/xfer.js';   // 기기 옮김 코드(키트 1.37) — 키트 Hub 표와 따로 둔 작은 표 둘 · 켠 게임만 워커가 부른다

export class HubDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.hub = new Hub({ db: doD1(ctx.storage), secret: env.QUIZ_KEY, free: env.FREE_PLAY === '1', nocap: env.NO_CAP === '1', switchPerDay: env.SCHOOL_SWITCH_PER_DAY, topCache: true, minDevices: env.MIN_SCHOOL_DEVICES, fund: env.QUIZ_FUND === '1' });   // 순위 목록 보관(키트 1.18 — 인스턴스 하나라 결과 신호를 놓치지 않는다)
  }
  /** 기기 옮김(키트 1.37) — 동기 SQL 만 써서 맡기기·꺼내기가 한 덩어리로 끝난다(DO 는 한 번에 하나 · 사이에 await 없음) */
  async xfer(op, a) {
    this.xs ||= xferStore((q, ...args) => this.ctx.storage.sql.exec(q, ...args).toArray());
    return op === 'put' ? this.xs.put(a?.save, a?.iph) : op === 'take' ? this.xs.take(a?.code, a?.iph) : { status: 404, body: { error: 'op' } };
  }
  /** 워커가 RPC 로 부른다 — 반환 {status, body} 는 구조적 복제로 건너간다 */
  async handle(path, body) { return this.hub.handle(path, body); }
  /** 이사(1.19.0) — 관리 열쇠를 확인한 워커만 부른다 */
  async admin(op, args) { return this.hub.admin(op, args); }
}
