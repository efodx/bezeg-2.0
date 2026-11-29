// The phone sheet's stored state (docs/specs/phone-graph-workspace.md, P4): only the exploring tab and resting height, nothing of the
// desktop placements. Pure helpers for heights live here too so the drag and key behaviour is testable without a DOM.
import type {SheetHeight} from './phoneLayout';

export const SHEET_STORAGE_KEY = 'bezeg.phone.sheet';
export const SHEET_HEIGHTS: readonly SheetHeight[] = ['peek', 'half', 'full'];
/** `lesson` (Razlaga) exists only while a lesson is open and is never stored. */
export type SheetTabId = 'params' | 'readouts' | 'tools' | 'lesson';
export const SHEET_TAB_IDS: readonly SheetTabId[] = ['params', 'readouts', 'tools'];
export interface SheetView {tab: SheetTabId; height: SheetHeight}
export const DEFAULT_SHEET_VIEW: SheetView = {tab: 'params', height: 'half'};

const storage = (): Pick<Storage, 'getItem' | 'setItem'> | undefined => {
    try { return globalThis.localStorage; } catch { return undefined; }
};

/** The stored exploring view; anything missing, broken or unknown reads as the default (no error: it is only a convenience). */
export function readSheetView(): SheetView {
    try {
        const parsed: unknown = JSON.parse(storage()?.getItem(SHEET_STORAGE_KEY) ?? 'null');
        if (typeof parsed !== 'object' || parsed === null) return DEFAULT_SHEET_VIEW;
        const {tab, height} = parsed as Record<string, unknown>;
        return {
            tab: SHEET_TAB_IDS.find(id => id === tab) ?? DEFAULT_SHEET_VIEW.tab,
            height: SHEET_HEIGHTS.find(id => id === height) ?? DEFAULT_SHEET_VIEW.height,
        };
    } catch {
        return DEFAULT_SHEET_VIEW;
    }
}

export function writeSheetView(view: SheetView): void {
    try { storage()?.setItem(SHEET_STORAGE_KEY, JSON.stringify(view)); } catch { /* the choice lasts for this session */ }
}

/** One height up (`1`) or down (`-1`), stopping at the ends. */
export function shiftHeight(height: SheetHeight, delta: 1 | -1): SheetHeight {
    return SHEET_HEIGHTS[Math.min(SHEET_HEIGHTS.length - 1, Math.max(0, SHEET_HEIGHTS.indexOf(height) + delta))];
}

/** The resting height whose top edge is nearest to `top`. A tie keeps the lower sheet. */
export function nearestHeight(top: number, tops: Readonly<Record<SheetHeight, number>>): SheetHeight {
    let best: SheetHeight = 'peek';
    for (const height of SHEET_HEIGHTS) if (Math.abs(tops[height] - top) < Math.abs(tops[best] - top)) best = height;
    return best;
}
