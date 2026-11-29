import {describe, expect, it} from 'vitest';
import {
    entryDecimalsOf, fineLevel, formatRange, isJump, isRangeJump, parseEntry, placeRulerLeft, rulerTicks, rulerWidth, snapValue, stepRange, widestChars, widestCountChars,
} from './pucksModel';

const p = {min: -2, max: 2, step: 0.25};

describe('puck model', () => {
    it('snaps to the grid from min and clamps', () => {
        expect(snapValue(0.3, p)).toBe(0.25);
        expect(snapValue(9, p)).toBe(2);
        expect(snapValue(-9, p)).toBe(-2);
        expect(snapValue(0.1 + 0.2, {min: 0, max: 1, step: 0.1})).toBe(0.3);
    });

    it('reserves the widest formatted value over the declared range, sign and step decimals included', () => {
        expect(widestChars({min: 0, max: 10, step: 1}, 'sl')).toBe(2);
        // "9,75" is reachable on a 0.25 grid even though both bounds are whole.
        expect(widestChars({min: 0, max: 10, step: 0.25}, "sl")).toBe(4);
        // The minus sign counts.
        expect(widestChars({min: -5, max: 5, step: 1}, 'sl')).toBe(2);
        expect(widestChars({min: 0, max: 1, step: 0.001, maxDecimals: 3}, 'sl')).toBe(5);
        expect(widestCountChars({min: 1, max: 12})).toBe(2);
    });

    it('accepts both decimal conventions and refuses out of range and non-numbers without clamping', () => {
        expect(parseEntry('1,5', p)).toEqual({ok: true, value: 1.5});
        expect(parseEntry('1.5', p)).toEqual({ok: true, value: 1.5});
        expect(parseEntry('−0,5', p)).toEqual({ok: true, value: -0.5});
        expect(parseEntry('3', p)).toEqual({ok: false, reason: 'range'});
        expect(parseEntry('abc', p)).toEqual({ok: false, reason: 'number'});
        expect(parseEntry('', p)).toEqual({ok: false, reason: 'number'});
        expect(parseEntry('2,5', p, true)).toEqual({ok: false, reason: 'whole'});
    });

    it('calls a change of more than one step a jump', () => {
        expect(isJump(0, 0.25, 0.25)).toBe(false);
        expect(isJump(0, 0.5, 0.25)).toBe(true);
    });

    it('gets finer the further the pointer is from the puck', () => {
        expect(fineLevel(0).factor).toBe(1);
        expect(fineLevel(60).factor).toBe(0.25);
        expect(fineLevel(200).factor).toBe(1 / 16);
    });

    it('keeps the ruler inside the bounds and the window', () => {
        expect(rulerWidth({width: 1000}, 1400)).toBe(360);
        expect(rulerWidth({width: 200}, 1400)).toBe(184);
        const bounds = {left: 100, right: 500};
        expect(placeRulerLeft({left: 90, width: 100}, bounds, 360, 1400)).toBe(108);
        expect(placeRulerLeft({left: 480, width: 100}, bounds, 360, 1400)).toBe(132);
        expect(placeRulerLeft({left: 0, width: 10}, undefined, 360, 300)).toBe(8);
    });

    it('draws only ticks inside the range', () => {
        const ticks = rulerTicks({min: 0, max: 1}, 0.02, 300, 300);
        expect(ticks.every(tick => tick.value >= 0 && tick.value <= 1)).toBe(true);
        expect(ticks.some(tick => tick.major)).toBe(true);
    });
});

describe('range semantics', () => {
    const plain = {min: 0, max: 1, step: 0.01};
    const fine = {...plain, entryDecimals: 4};
    const offsets = [-0.2, -0.05, -0.01, -0.001, 0, 0.001, 0.01, 0.05, 0.2] as const;
    const stops = {min: -0.2, max: 0.2, step: 0.001, bigStep: 0.05, stops: offsets};
    const cyclic = {min: 0, max: 360, step: 1, bigStep: 10, cyclic: true} as const;

    it('steps a plain range and clamps at both bounds', () => {
        expect(stepRange(0.5, plain, 1, 'step')).toBe(0.51);
        expect(stepRange(0.5, plain, -1, 'big')).toBe(0.4);
        expect(stepRange(1, plain, 1, 'step')).toBe(1);
        expect(stepRange(0, plain, -1, 'step')).toBe(0);
        expect(stepRange(0.95, plain, 1, 'big')).toBe(1);
    });

    it('types finer than the step with entryDecimals, rounds beyond them, and still refuses out of range', () => {
        expect(parseEntry('0.1234', fine)).toEqual({ok: true, value: 0.1234});
        expect(parseEntry('0,001', fine)).toEqual({ok: true, value: 0.001});
        expect(parseEntry('0.12345', fine)).toEqual({ok: true, value: 0.1235, snapped: true});
        expect(parseEntry('1.5', fine)).toEqual({ok: false, reason: 'range'});
        // Without entryDecimals the old rule stands.
        expect(parseEntry('0.1234', plain)).toEqual({ok: true, value: 0.12, snapped: true});
        expect(entryDecimalsOf(fine)).toBe(4);
        expect(entryDecimalsOf(plain)).toBe(2);
        // Display keeps the typed decimals, so 0.1234 does not read 0,12.
        expect(formatRange(0.1234, fine, 'sl')).toBe('0,1234');
        expect(widestChars(fine, 'sl')).toBe(6);
        // Stepping from an off-grid typed value lands back on the grid.
        expect(stepRange(0.1234, fine, 1, 'step')).toBe(0.13);
    });

    it('moves only between stops: eight Right steps visit all nine, in both directions, with the ends held', () => {
        const visited: number[] = [offsets[0]];
        for (let i = 0; i < 8; i++) visited.push(stepRange(visited[i], stops, 1, 'step'));
        expect(visited).toEqual([...offsets]);
        expect(stepRange(0.2, stops, 1, 'step')).toBe(0.2);
        expect(stepRange(-0.2, stops, -1, 'step')).toBe(-0.2);
        expect(stepRange(0.001, stops, -1, 'step')).toBe(0);
        // A value between stops goes to the next stop in the direction pressed.
        expect(stepRange(0.003, stops, 1, 'step')).toBe(0.01);
        expect(stepRange(0.003, stops, -1, 'step')).toBe(0.001);
        // Big: the stop nearest value + 0.05, at least one stop.
        expect(stepRange(0, stops, 1, 'big')).toBe(0.05);
        expect(stepRange(0.05, stops, -1, 'big')).toBe(0);
        expect(stepRange(0.001, stops, 1, 'big')).toBe(0.05);
        expect(stepRange(0.05, stops, 1, 'big')).toBe(0.2);
    });

    it('snaps and parses to the nearest stop and reports a changed number', () => {
        expect(snapValue(0.03, stops)).toBe(0.05);
        expect(snapValue(0.004, stops)).toBe(0.001);
        expect(snapValue(-9, stops)).toBe(-0.2);
        expect(parseEntry('0.03', stops)).toEqual({ok: true, value: 0.05, snapped: true});
        expect(parseEntry('0,01', stops)).toEqual({ok: true, value: 0.01});
        expect(parseEntry('0.3', stops)).toEqual({ok: false, reason: 'range'});
        expect(entryDecimalsOf(stops)).toBe(3);
        expect(isRangeJump(0, 0.001, stops)).toBe(false);
        expect(isRangeJump(0, 0.05, stops)).toBe(true);
    });

    it('wraps a cyclic range in both directions across each boundary', () => {
        expect(stepRange(0, cyclic, -1, 'step')).toBe(359);
        expect(stepRange(359, cyclic, 1, 'step')).toBe(0);
        expect(stepRange(360, cyclic, 1, 'step')).toBe(1);
        expect(stepRange(5, cyclic, -1, 'big')).toBe(355);
        expect(stepRange(355, cyclic, 1, 'big')).toBe(5);
        expect(stepRange(100, cyclic, 1, 'step')).toBe(101);
        expect(snapValue(-1, cyclic)).toBe(359);
        expect(snapValue(361, cyclic)).toBe(1);
        expect(snapValue(360, cyclic)).toBe(360);
        const half = {...cyclic, entryDecimals: 2};
        expect(parseEntry('12.5', half)).toEqual({ok: true, value: 12.5});
        expect(parseEntry('360', half)).toEqual({ok: true, value: 360});
    });
});
