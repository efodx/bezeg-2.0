import {declaredReading} from '../base/declare/declaredReading.testutil';
import React from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {ComplexMultiplicationGraph} from './ComplexMultiplicationGraph';
import {GraphHost} from '../base/GraphHost';
import {setLanguage} from '../../localization';
import {enterNumber} from '../../inputs/testEntry';
import {sweepsFor} from '../../workspace/sweep/sweeps';
import {installBoardShims, openTools, typePuck, waitForPucks, waitUntil} from '../base/realGraphTestHarness';

// jsdom has no canvas and no matchMedia; JSXGraph touches both while creating a board.
// The shared shims also lay the board out, so the puck strip appears.
beforeAll(installBoardShims);

beforeEach(() => setLanguage('sl'));

/** A real graph through the real host and a real JSXGraph board (jsdom), so the host's mount, remount and unmount ordering is exercised. */
class ObservedComplexGraph extends ComplexMultiplicationGraph {
    liveBoard() {
        return this.board;
    }

    modelNow() {
        return this.model;
    }

    declaredParameters() {
        return this.declaration()?.parameters ?? [];
    }

    ownedObjects() {
        return this.generatedObjectCount;
    }
}

/** The graph under test: its readouts are read from its declaration, what the Odčitki card shows. */
let current: ObservedComplexGraph | undefined;
const readout = (id: string) => declaredReading(current!).value(id);
const statusIds = () => [...document.querySelectorAll('[data-complex-status]')].map(element => element.getAttribute('data-complex-status'));
const boardObjects = (graph: ObservedComplexGraph) => graph.liveBoard().objectsList.length;
/** The typed field of a control; a slider's exact field is named "<label>, vrednost", a point row's "<point>, <axis>". */
const field = (name: RegExp | string) => screen.getAllByRole('spinbutton', {name: accessible => {
    const label = accessible.replace(/, vrednost$/, '');
    return typeof name === 'string' ? label === name : name.test(label);
}})[0] as HTMLInputElement;

test('the visible statuses are plain text; the graph announces them through its one settled live region (decision 63)', () => {
    const graph = new ObservedComplexGraph();
    current = graph;
    render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    expect(statusIds()).toEqual(['hidden']);
    expect(document.querySelector('[data-complex-status]')!.closest('[role="status"], [aria-live]')).toBeNull();
    const live = document.querySelectorAll('[data-readout-live]');
    expect(live).toHaveLength(1);
    expect(live[0].textContent).toContain(document.querySelector('[data-complex-status]')!.textContent);
});

test('a real board shows z, w and zw: the fields, the polar pucks, the example and the switch pucks change the model and the readouts', async () => {
    const graph = new ObservedComplexGraph();
    current = graph;
    render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    expect(graph.state.initialized).toBe(true);
    expect(graph.ownedObjects()).toBeGreaterThan(0);
    expect(readout('z')).toBe('1 + i');
    expect(readout('w')).toBe('i');
    expect(readout('product')).toBe('skrito');
    expect(statusIds()).toEqual(['hidden']);
    const baseline = boardObjects(graph);

    // Show product reveals (1 + i) i = -1 + i
    // The product and the arcs are switch pucks on the board, so no Orodja button carries them while a puck exists.
    expect(screen.queryByRole('button', {name: /zmnožek/})).toBeNull();
    const toggle = () => act(() => graph.performAction('product'));
    expect(graph.modelNow()).toMatchObject({productVisible: false});
    toggle();
    expect(graph.modelNow()).toMatchObject({productVisible: true});
    expect(readout('product')).toBe('−1 + i');
    expect(readout('product-argument')).toBe('3π/4 ≈ 2,356');
    expect(statusIds()).toEqual(['not-reduced']);
    // Show arguments
    act(() => graph.performAction('arcs'));
    expect(graph.modelNow()).toMatchObject({anglesVisible: true});
    expect(screen.queryByRole('button', {name: /argumente/})).toBeNull();

    // Cartesian fields: a grid value is applied, an off-grid value is refused with the reason
    act(() => { enterNumber(field('w, Re'), '1'); });
    expect(graph.modelNow()).toMatchObject({wRe: 1, wIm: 1});
    expect(readout('product')).toBe('2i');
    act(() => { enterNumber(field('w, Im'), '0.123'); });
    expect(graph.modelNow()).toMatchObject({wIm: 1});
    expect(screen.getByText('Vrednost mora biti večkratnik števila 0,05 med −2 in 2.')).toBeInTheDocument();
    act(() => { enterNumber(field('w, Im'), '2.5'); });
    expect(graph.modelNow()).toMatchObject({wIm: 1});
    act(() => { enterNumber(field('z, Im'), '-1'); });
    expect(graph.modelNow()).toMatchObject({zIm: -1});
    // (1 - i)(1 + i) = 2: a real product has no imaginary part
    expect(readout('product')).toBe('2');
    expect(boardObjects(graph)).toBe(baseline);

    // the modulus and the argument are range pucks on the board (no Orodja field while they exist); a typed entry applies on Enter and snaps w
    await waitForPucks('complex-w-modulus');
    const withPucks = boardObjects(graph);
    expect(screen.queryByRole('spinbutton', {name: /^Modul/})).toBeNull();
    typePuck('complex-w-modulus', '1.5');
    expect(graph.modelNow()).toMatchObject({wRe: 1.05, wIm: 1.05});
    // a rejected value (above 2,83) leaves w alone
    typePuck('complex-w-modulus', '3');
    expect(graph.modelNow()).toMatchObject({wRe: 1.05, wIm: 1.05});

    // with w = 0 the argument field is disabled and described; its product and argument read "ni definiran"
    act(() => { fireEvent.change(screen.getByLabelText('Primer množenja'), {target: {value: 'zero'}}); });
    expect(graph.modelNow()).toEqual({example: 'zero', zRe: 1, zIm: 1, wRe: 0, wIm: 0, productVisible: false, anglesVisible: false});
    await openTools();
    await waitUntil(() => screen.queryByRole('slider', {name: 'Argument arg w (rad)'}) !== null);
    const argumentRange = screen.getByRole('slider', {name: 'Argument arg w (rad)'});
    expect(argumentRange).toHaveAttribute('aria-disabled', 'true');
    const reasonOf = () => (argumentRange.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.textContent ?? '').join(' ');
    expect(reasonOf()).toMatch(/ni definiran/);
    toggle();
    expect(readout('product')).toBe('0');
    expect(readout('product-argument')).toBe('ni definiran');
    expect(readout('w-argument')).toBe('ni definiran');
    expect(statusIds()).toEqual(['w-zero', 'product-zero']);
    expect(document.body.textContent).not.toMatch(/NaN|Infinity/);
    // JSXGraph adds one text label lazily on the first draw at the origin; toggling again must not add more
    const settled = boardObjects(graph);
    expect(settled).toBeLessThanOrEqual(withPucks + 1);
    toggle();
    toggle();
    expect(boardObjects(graph)).toBe(settled);

    // the English labels follow a live language switch, and the board is asked to redraw its texts
    const update = vi.spyOn(graph as unknown as { boardUpdate: () => void }, 'boardUpdate');
    act(() => { setLanguage('en'); });
    expect(update).toHaveBeenCalled();
    expect(screen.getByLabelText('Multiplication example')).toBeInTheDocument();
    expect(readout('product-argument')).toBe('undefined');
    expect(graph.captionPlainLines()).toEqual([]);
    expect(reasonOf()).toMatch(/undefined/);
    act(() => { setLanguage('sl'); });
    expect(graph.captionPlainLines()).toEqual([]);
});

test('the polar pucks are coupled through w, so neither offers a sweep and the sweeps refuse both keys', async () => {
    const graph = new ObservedComplexGraph();
    render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    await waitForPucks('complex-w-argument');
    expect(document.querySelector('.puck-strip [data-puck-key="complex-w-modulus"]')).not.toBeNull();
    expect(document.querySelector('.puck-strip .puck-sweep')).toBeNull();
    const sweeps = sweepsFor(graph.parameters!);
    const polar = graph.declaredParameters().filter(parameter => parameter.key.startsWith('complex-w-'));
    expect(polar.map(parameter => parameter.key)).toEqual(['complex-w-modulus', 'complex-w-argument']);
    for (const parameter of polar) {
        if (parameter.kind !== 'range') throw new Error('a polar parameter is a range');
        expect(sweeps.start(parameter)).toBe(false);
        expect(sweeps.isRunning(parameter.key)).toBe(false);
    }
});
