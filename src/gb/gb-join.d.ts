export function joinUrl(code: string | number, o?: { base?: string; param?: string }): string;
export function roomFromUrl(param?: string, href?: string): string | null;
export function isBoardView(href?: string): boolean;
export function boardUrl(code: string | number, o?: { base?: string; param?: string }): string;
export function qrSvg(text: string, o?: { level?: "L" | "M" | "Q" | "H"; margin?: number }): string;
export interface JoinPanelOpts {
  digits?: number; title?: string; autoJoin?: boolean;
  onCreate(): void; onJoin(code: string): void; onSolo?(): void;
  counts?: number[]; count?: number; onCount?(n: number): void;
}
export function renderJoinPanel(container: HTMLElement, o: JoinPanelOpts): { setError(text?: string): void; setBusy(v: boolean): void; destroy(): void };
export function renderBoardPanel(container: HTMLElement, o: { code: string | number; url?: string; minPlayers?: number; onStart(): void; title?: string }): { setPlayers(names: string[]): void; destroy(): void };
