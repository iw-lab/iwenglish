export interface HubSchool { code: string; name: string; sido: string; region?: string }
export interface HubState { online: boolean | null; checkedAt: number; free: boolean; tix: number; school: HubSchool | null; todayPts: number; cap: number; pass: number; q: number; per: number }
export const hubState: HubState;
export function configureHub(o: { key?: string; base?: string; direct?: string; qa?: boolean; timeoutMs?: number; offline?: boolean }): void;
export function hubKey(suffix: string): string;
export function hubLoad(): Record<string, any>;
export function hubSave(patch: Record<string, any>): void;
export function onHub(f: (s: HubState) => void): () => void;
export function refreshMe(): Promise<HubState>;
export function searchSchool(q: string, sido?: string): Promise<any>;
export function selectSchool(code: string, sido: string): Promise<any>;
export function topSchools(): Promise<any>;
export function newPack(subject: string, grade: number, avoid?: string[], lad?: object): Promise<any>;
export function gradePack(pid: string, answers: number[] | (number | null)[][]): Promise<any>;
export function newRef(kind?: string): string;
export function spendTicket(ref: string, kind?: string): Promise<any>;
export function refundTicket(ref: string): Promise<any>;
export function reportResult(ref: string, cleared: boolean): Promise<any>;

/** 👻 유령 기록(1.26) */
export interface GhostRow { tag: 'top' | 'near' | 'below'; nick: string; best: number; data: string }
export function putGhost(k: string, best: number, nick: string, data: string): Promise<{ ok?: boolean; saved?: boolean; why?: string; error?: string } | null>;
export function getGhosts(k: string, mine?: number): Promise<{ list: GhostRow[]; why?: string }>;
/** «오늘 판» 한 번 — 시험 브라우저(webdriver)는 안 보낸다 */
export function countPlay(): void;
