import {describe, expect, it} from 'vitest';
import {peekHeight, phoneLayout, type PhoneLayout, type PhoneLayoutInput, type Rect, type SheetHeight} from './phoneLayout';

const NO_SAFE = {top: 0, right: 0, bottom: 0, left: 0};
const PORTRAIT: ReadonlyArray<readonly [number, number]> = [[360, 740], [390, 844], [320, 640]];
const LANDSCAPE: readonly [number, number] = [844, 390];

const input = (width: number, height: number, textScale: number, sheet: SheetHeight, lesson: boolean, safeArea = NO_SAFE): PhoneLayoutInput =>
    ({width, height, safeArea, textScale, sheet, lesson});

const rects = (layout: PhoneLayout): Rect[] => [layout.topBar, layout.board, layout.sheet, ...(layout.nav ? [layout.nav] : [])];
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('phoneLayout rules', () => {
    const sizes = [...PORTRAIT, LANDSCAPE];
    for (const [width, height] of sizes) for (const textScale of [1, 2]) for (const sheet of ['peek', 'half', 'full'] as const) for (const lesson of [false, true]) {
        it(`${width}x${height} text ${textScale} ${sheet}${lesson ? ' lesson' : ''}: rectangles are disjoint and inside the window`, () => {
            const safeArea = {top: 24, right: 8, bottom: 20, left: 8};
            const layout = phoneLayout(input(width, height, textScale, sheet, lesson, safeArea));
            const all = rects(layout);
            for (const rect of all) {
                expect(rect.width).toBeGreaterThan(0);
                expect(rect.height).toBeGreaterThan(0);
                expect(rect.x).toBeGreaterThanOrEqual(safeArea.left);
                expect(rect.y).toBeGreaterThanOrEqual(safeArea.top);
                expect(rect.x + rect.width).toBeLessThanOrEqual(width - safeArea.right);
                expect(rect.y + rect.height).toBeLessThanOrEqual(height - safeArea.bottom);
            }
            all.forEach((a, i) => all.slice(i + 1).forEach(b => expect(overlap(a, b)).toBe(false)));
            expect(layout.nav !== undefined).toBe(lesson);
        });
    }

    it('the top bar is 44 px at text scale 1 and one row', () => {
        expect(phoneLayout(input(390, 844, 1, 'half', false)).topBar.height).toBe(44);
        expect(phoneLayout(input(390, 844, 1, 'half', true)).nav?.height).toBe(72);
    });

    for (const [width, height] of PORTRAIT) {
        const window = height;
        it(`${width}x${height} text 1: board shares (exploring half >= 50 %, lesson half >= 40 %, full >= 30 %)`, () => {
            expect(phoneLayout(input(width, height, 1, 'half', false)).board.height).toBeGreaterThanOrEqual(window * 0.5);
            expect(phoneLayout(input(width, height, 1, 'half', true)).board.height).toBeGreaterThanOrEqual(window * 0.4);
            expect(phoneLayout(input(width, height, 1, 'full', false)).board.height).toBeGreaterThanOrEqual(window * 0.3);
            expect(phoneLayout(input(width, height, 1, 'full', true)).board.height).toBeGreaterThanOrEqual(window * 0.3);
        });
        it(`${width}x${height} text 2: the board keeps 200 px (measured fallback below the shares)`, () => {
            for (const lesson of [false, true]) for (const sheet of ['half', 'full'] as const)
                expect(phoneLayout(input(width, height, 2, sheet, lesson)).board.height).toBeGreaterThanOrEqual(200);
        });
        it(`${width}x${height}: the sheet is exactly handle plus tab row at peek and grows with its height`, () => {
            for (const textScale of [1, 2]) {
                const peek = phoneLayout(input(width, height, textScale, 'peek', false)).sheet.height;
                expect(peek).toBe(peekHeight(textScale));
                const half = phoneLayout(input(width, height, textScale, 'half', false)).sheet.height;
                const full = phoneLayout(input(width, height, textScale, 'full', false)).sheet.height;
                expect(half).toBeGreaterThan(peek);
                expect(full).toBeGreaterThanOrEqual(half);
            }
        });
    }

    it('portrait: top bar, board, sheet and nav stack in that order', () => {
        const layout = phoneLayout(input(390, 844, 1, 'half', true));
        expect(layout.topBar.y + layout.topBar.height).toBeLessThanOrEqual(layout.board.y);
        expect(layout.board.y + layout.board.height).toBeLessThanOrEqual(layout.sheet.y);
        expect(layout.sheet.y + layout.sheet.height).toBeLessThanOrEqual(layout.nav!.y);
    });

    it('844x390: board left, a full-height right panel with the nav at its bottom, the sheet height ignored', () => {
        const half = phoneLayout(input(844, 390, 1, 'half', true));
        const peek = phoneLayout(input(844, 390, 1, 'peek', true));
        expect(peek).toEqual(half);
        expect(half.landscape).toBe(true);
        expect(half.board.x + half.board.width).toBeLessThanOrEqual(half.sheet.x);
        expect(half.sheet.y).toBe(0);
        expect(half.sheet.y + half.sheet.height).toBeLessThanOrEqual(half.nav!.y);
        expect(half.nav!.y + half.nav!.height).toBe(390);
        expect(half.topBar.height).toBe(44);
        expect(half.board.height).toBeGreaterThanOrEqual(200);
        expect(phoneLayout(input(844, 390, 1, 'half', false)).sheet.height).toBe(390);
    });

    it('a tall window above the boundary height is laid out as portrait even when it is wider than tall', () => {
        expect(phoneLayout(input(1000, 600, 1, 'half', false)).landscape).toBe(false);
    });
});
