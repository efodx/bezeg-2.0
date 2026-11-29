// The phone presenter's one layout function (docs/specs/phone-graph-workspace.md, P3): pure, from the window, safe areas, text
// scale, the sheet's resting height and the lesson state to the rectangles of the top bar, board, sheet and navigation row.
//
// Portrait: top bar (one row), board, sheet, then in a lesson the navigation row, stacked from the top safe edge to the bottom
// one; the sheet is anchored above the navigation row, so the board takes what a sheet height leaves.
// Landscape (wider than tall and at most LANDSCAPE_MAX_HEIGHT high, the boundary's short-height half): the board is on the left
// under the top bar, the sheet is a full-height right panel with the navigation row at its bottom. The panel has no heights.
//
// Heights, chosen from the rules (each measured in phoneLayout.test.ts):
//  - peek  = handle row (44 px: the grab bar and the 44 px up/down buttons) + tab row (44 px x text scale).
//  - half  = the largest sheet that leaves the board 50 % of the window height while exploring and 40 % in a lesson (the lesson
//            also pays for the 72 px navigation row), but never less than peek + 96 px x text scale, so the tabs show some content.
//  - full  = the largest sheet that leaves the board 30 % of the window height, never below half.
//  All three are capped so the board keeps MIN_BOARD (200 px) while that is possible (enlarged text, 320x640); there the board's
//  window share falls below the targets and the cap is the recorded fallback.
export interface Rect {x: number; y: number; width: number; height: number}
export type SheetHeight = 'peek' | 'half' | 'full';
export interface SafeArea {top: number; right: number; bottom: number; left: number}
export interface PhoneLayoutInput {
    width: number;
    height: number;
    safeArea: SafeArea;
    /** The user's text size over the 16 px default (1 = default, 2 = 200 %). */
    textScale: number;
    sheet: SheetHeight;
    lesson: boolean;
}
export interface PhoneLayout {
    topBar: Rect;
    board: Rect;
    /** The sheet (portrait) or the right-hand panel above its navigation row (landscape). */
    sheet: Rect;
    /** The Nazaj/Naprej row; only in a lesson. */
    nav?: Rect;
    landscape: boolean;
}

export const TOP_BAR_HEIGHT = 44;
export const NAV_HEIGHT = 72;
export const HANDLE_HEIGHT = 44;
export const TAB_ROW_HEIGHT = 44;
export const MIN_BOARD = 200;
export const LANDSCAPE_MAX_HEIGHT = 500;
const EXPLORING_BOARD_SHARE = 0.5;
const LESSON_BOARD_SHARE = 0.4;
const FULL_BOARD_SHARE = 0.3;
const MIN_CONTENT = 96;

export function peekHeight(textScale: number): number { return HANDLE_HEIGHT + Math.round(TAB_ROW_HEIGHT * textScale); }

export function phoneLayout({width, height, safeArea, textScale, sheet, lesson}: PhoneLayoutInput): PhoneLayout {
    const left = safeArea.left;
    const top = safeArea.top;
    const usableWidth = Math.max(0, width - safeArea.left - safeArea.right);
    const usableHeight = Math.max(0, height - safeArea.top - safeArea.bottom);
    const barHeight = Math.round(TOP_BAR_HEIGHT * textScale);
    const navHeight = lesson ? Math.round(NAV_HEIGHT * textScale) : 0;

    if (width > height && height <= LANDSCAPE_MAX_HEIGHT) {
        const panelWidth = Math.min(usableWidth, Math.max(320, Math.round(usableWidth * 0.4)));
        const boardWidth = usableWidth - panelWidth;
        const panelX = left + boardWidth;
        return {
            landscape: true,
            topBar: {x: left, y: top, width: boardWidth, height: barHeight},
            board: {x: left, y: top + barHeight, width: boardWidth, height: Math.max(0, usableHeight - barHeight)},
            sheet: {x: panelX, y: top, width: panelWidth, height: usableHeight - navHeight},
            nav: lesson ? {x: panelX, y: top + usableHeight - navHeight, width: panelWidth, height: navHeight} : undefined,
        };
    }

    const peek = peekHeight(textScale);
    const room = usableHeight - barHeight - navHeight; // what the board and the sheet share
    const sheetFor = (share: number) => room - Math.ceil(share * height);
    const cap = Math.max(peek, room - MIN_BOARD);
    const resting = Math.min(cap, Math.max(peek + Math.round(MIN_CONTENT * textScale), sheetFor(lesson ? LESSON_BOARD_SHARE : EXPLORING_BOARD_SHARE)));
    const full = Math.min(cap, Math.max(resting, sheetFor(FULL_BOARD_SHARE)));
    const sheetHeight = sheet === 'peek' ? peek : sheet === 'half' ? resting : full;
    const boardHeight = Math.max(0, room - sheetHeight);
    const sheetY = top + barHeight + boardHeight;
    return {
        landscape: false,
        topBar: {x: left, y: top, width: usableWidth, height: barHeight},
        board: {x: left, y: top + barHeight, width: usableWidth, height: boardHeight},
        sheet: {x: left, y: sheetY, width: usableWidth, height: sheetHeight},
        nav: lesson ? {x: left, y: sheetY + sheetHeight, width: usableWidth, height: navHeight} : undefined,
    };
}
