import {describe, expect, it} from 'vitest';
import {dragDelta, mappedWidth} from './fineness';

/** A row's track: window less 16 px margins, two 44 px buttons and 8 px gaps. */
const trackAt = (windowWidth: number) => windowWidth - 32 - 88 - 16;

describe('phone range fineness', () => {
    it.each([320, 360, 390])('a 40 px drag changes at most a sixth of the span at %i px', windowWidth => {
        const track = trackAt(windowWidth);
        const change = Math.abs(dragDelta(40, 1, track, windowWidth));
        expect(change).toBeLessThanOrEqual(1 / 6);
        expect(mappedWidth(track, windowWidth)).toBeGreaterThanOrEqual(2.5 * track);
        expect(mappedWidth(track, windowWidth)).toBeGreaterThanOrEqual(windowWidth - 32);
    });

    it('maps to the window less margins when the track is narrow, to 2.5 tracks otherwise', () => {
        expect(mappedWidth(100, 400)).toBe(368);
        expect(mappedWidth(300, 400)).toBe(750);
    });

    it('scales with the span and keeps the sign', () => {
        expect(dragDelta(-100, 10, 200, 400)).toBeCloseTo(-2, 10);
    });
});
