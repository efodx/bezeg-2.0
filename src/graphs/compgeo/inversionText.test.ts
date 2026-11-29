import {boardChipText, inversionNotes, inversionTexts, lineText} from './inversionText';
import {Rational} from '../../compgeo/rational';
import {buildInversionView, type InversionInputs} from './inversionView';
import {renderMessage, t} from '../../localization';

const line = (a: number, b: number, c: number) => lineText({kind: 'line', a: Rational.of(a), b: Rational.of(b), c: Rational.of(c)} as Parameters<typeof lineText>[0]);

test('a line prints as a x + b y = c with signs, unit coefficients dropped and zero terms omitted', () => {
    expect(line(1, 0, 2)).toBe('x = 2');
    expect(line(1, -1, 0)).toBe('x − y = 0');
    expect(line(-1, 0, 2)).toBe('−x = 2');
    expect(line(2, 3, 6)).toBe('2x + 3y = 6');
    expect(line(-2, 3, -6)).toBe('−2x + 3y = −6');
    expect(line(0, 1, 4)).toBe('y = 4');
});

describe('the board chip never repeats a visible Odčitki row', () => {
    const base: InversionInputs = {
        centre: {x: 0, y: 0}, radius: 2, focus: 'point', x: {x: 1, y: 0},
        source: {kind: 'circle', centre: {x: 3, y: 0}, radius: 1},
        power: {circle: {centre: {x: 3, y: 0}, radius: 1}, thetaDeg: 0},
        angle: {first: {centre: {x: 3, y: 0}, radius: 1}, second: {centre: {x: 4, y: 0}, radius: 2}, which: 0},
    };
    const cases: [string, InversionInputs][] = [
        ['no centre', {...base, centre: undefined}],
        ['point', base],
        ['point at the centre', {...base, x: {x: 0, y: 0}}],
        ['circle', {...base, focus: 'source'}],
        ['circle through the centre', {...base, focus: 'source', source: {kind: 'circle', centre: {x: 1, y: 0}, radius: 1}}],
        ['line', {...base, focus: 'source', source: {kind: 'line', p: {x: 1, y: 0}, q: {x: 1, y: 1}}}],
        ['line through the centre', {...base, focus: 'source', source: {kind: 'line', p: {x: 0, y: 0}, q: {x: 1, y: 1}}}],
        ['power', {...base, focus: 'power'}],
        ['angle', {...base, focus: 'angle'}],
        ['angle, disjoint circles', {...base, focus: 'angle', angle: {...base.angle, second: {centre: {x: 9, y: 0}, radius: 1}}}],
    ];
    test.each(cases)('%s', (_name, inputs) => {
        const view = buildInversionView(inputs);
        const board = boardChipText(view, t, 'sl', new Set(), inputs.radius);
        for (const note of inversionNotes(view, 'sl')) expect(board).not.toBe(renderMessage(note.text));
        // the state sentence itself stays: it is the live announcement and the first Odčitki row
        expect(inversionTexts(view, t, 'sl', new Set(), inputs.radius).chip).not.toBe('');
    });
});
