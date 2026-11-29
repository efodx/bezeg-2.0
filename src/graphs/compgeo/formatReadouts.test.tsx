import React from 'react';
import {render} from '@testing-library/react';
import {DelaunayStatus} from './DelaunayControls';
import {delaunayNotes} from './delaunayNotes';
import {triangulationNotes} from './triangulationNotes';
import {DecasteljauAnimationControls} from '../curves/bezier/DecasteljauAnimationControls';
import {renderMessage, setLanguage, type Message} from '../../localization';

beforeEach(() => {
    window.localStorage.clear();
    setLanguage('sl');
});

const noop = () => undefined;
const sentence = (notes: readonly {id: string; text: Message}[], id: string) => {
    const note = notes.find(candidate => candidate.id === id);
    return note ? renderMessage(note.text) : undefined;
};

test('Delaunay angles read 30° and 45,5° without trailing zeros (Slovenian) and with a decimal point (English)', () => {
    const status: DelaunayStatus = {
        step: 0, length: 2, note: 'phase-start', flips: 0, illegalCount: 0, minNow: 30, minStart: 45.5,
        anglesNow: [30, 45.5, 104.5], anglesStart: [30, 45.5, 104.5], triangles: [],
    };
    const notes = () => delaunayNotes({status, event: undefined, readout: undefined, triangulationShown: true});
    expect(sentence(notes(), 'min-now')).toBe('Najmanjši kot zdaj: 30°');
    expect(sentence(notes(), 'min-start')).toContain('45,5°');
    expect(sentence(notes(), 'angles-now')).toContain('30; 45,5; 104,5');
    setLanguage('en');
    expect(sentence(notes(), 'min-start')).toContain('45.5°');
});

test('Triangulation minimum angle reads 30° without trailing zeros', () => {
    const notes = triangulationNotes(undefined, {n: 3, boundary: {k: 3, corners: 3, collinear: 0}, counts: {points: 3, triangles: 1, edges: 3, interiorEdges: 0, hullEdges: 3}, minAngle: 30, minAngleBefore: 12.5}, true);
    expect(sentence(notes, 'angle')).toBe('Najmanjši kot zdaj: 30°');
    expect(sentence(notes, 'angle-before')).toContain('12,5°');
});

test('De Casteljau keeps two decimals in t with the language separator', () => {
    const props = {parameter: 0.5, speed: 1, status: 'ready' as const, onPlay: noop, onPause: noop, onStop: noop, onParameterChange: noop, onSpeedChange: noop};
    const view = render(<DecasteljauAnimationControls {...props}/>);
    expect(view.container.querySelector('output')!.textContent).toBe('t = 0,50');
    view.unmount();
    setLanguage('en');
    const english = render(<DecasteljauAnimationControls {...props}/>);
    expect(english.container.querySelector('output')!.textContent).toBe('t = 0.50');
});
