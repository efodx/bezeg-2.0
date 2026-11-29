import React from 'react';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {GraphHost} from '../base/GraphHost';
import {installBoardShims, puckControl, REAL_GRAPH_TEST_TIMEOUT, typePuck, waitForPucks} from '../base/realGraphTestHarness';
import type {LessonAction} from '../../learning/model';
import {setLanguage, t} from '../../localization';
import {renderDeclaration} from '../base/declare/declarationRender';
import {enterNumber} from '../../inputs/testEntry';
import {CountingTreeGraph} from './CountingTreeGraph';

beforeAll(installBoardShims);
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeEach(() => {
    window.localStorage.clear();
    setLanguage('sl');
});
afterEach(cleanup);

let current: CountingTreeGraph | undefined;
const mount = (): CountingTreeGraph => {
    const graph = new CountingTreeGraph();
    current = graph;
    render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    return graph;
};
const apply = (graph: CountingTreeGraph, action: LessonAction) => act(() => { graph.getLessonCapabilities().apply(action); });
const choices = (n: number, k: number, ordered: boolean, repetition: boolean): LessonAction =>
    ({kind: 'combinatorics', operation: 'set-counting-mode', view: 'choices', n, k, ordered, repetition});
const multiset = (counts: readonly [number, number, number, number]): LessonAction => ({kind: 'combinatorics', operation: 'set-counting-mode', view: 'multiset', counts});
/** The typed field of a control: a slider's exact field is named "<label>, vrednost" and shares the label with its range input. */
const field = (label: string) => (screen.queryAllByRole('spinbutton', {name: name => name === label || name.startsWith(`${label}, `)})[0] ?? screen.getByLabelText(label)) as HTMLInputElement;
const type = (label: string, value: string) => act(() => { enterNumber(field(label), value); });
const choose = (label: string, value: string) => act(() => { fireEvent.change(field(label), {target: {value}}); });
const flip = (key: 'ordered' | 'repetition') => act(() => { fireEvent.click(puckControl(key)); });
const readouts = () => renderDeclaration(current!.getDeclaration()).rows.map(row => `${row.id}=${row.value}`);
const status = () => renderDeclaration(current!.getDeclaration()).notes[0];
const stateOf = (graph: CountingTreeGraph) => JSON.parse(JSON.stringify(graph.state)) as Record<string, unknown>;

/** The state, the readouts, the status line and the drawn figure after running `edit` on a fresh graph and then unmounting it. */
async function after(edit: (graph: CountingTreeGraph) => void | Promise<void>) {
    const graph = mount();
    await waitForPucks('counting-n');
    await edit(graph);
    const result = {state: stateOf(graph), readouts: readouts(), status: status(), drawn: graph.drawnKey(), table: graph.table().map(row => String(row.count))};
    cleanup();
    return result;
}

test('set-counting-mode (choices) reaches the state, readouts and figure of the n and k fields and the two switches', async () => {
    // The controls are used in an order that never makes k exceed n on the way (a smaller n would lower k).
    const cases: [number, number, boolean, boolean, () => void][] = [
        [3, 2, true, false, async () => { typePuck('counting-n', '3'); typePuck('counting-k', '2'); }],
        [5, 5, true, false, async () => { typePuck('counting-n', '5'); typePuck('counting-k', '5'); }],
        [6, 3, true, true, async () => { flip('repetition'); }],
        [4, 3, true, true, async () => { flip('repetition'); typePuck('counting-n', '4'); }],
        [6, 3, false, false, async () => { flip('ordered'); }],
    ];
    for (const [n, k, ordered, repetition, control] of cases) {
        const viaAction = await after(graph => apply(graph, choices(n, k, ordered, repetition)));
        const viaControl = await after(control);
        expect({n, k, ordered, repetition, ...viaAction}).toEqual({n, k, ordered, repetition, ...viaControl});
        expect(viaAction.state).toEqual(expect.objectContaining({view: 'choices', n, k, ordered, repetition}));
    }
});

test('set-counting-mode (multiset) reaches the state and readouts of the Vsebina select and the four letter counts', async () => {
    const viaAction = await after(graph => apply(graph, multiset([2, 3, 1, 4])));
    const viaControl = await after(() => {
        choose(t('combinatorics_view_label'), 'multiset');
        ['M', 'I', 'S', 'P'].forEach((letter, kind) => type(t('combinatorics_counting_letter_count', {value0: letter}), String([2, 3, 1, 4][kind])));
    });
    expect(viaAction).toEqual(viaControl);
    expect(viaAction.state).toEqual(expect.objectContaining({view: 'multiset', counts: [2, 3, 1, 4]}));
    // The multiset view keeps the choices values it left, as the select does; going back is a choices action.
    const back = await after(graph => { apply(graph, multiset([1, 4, 4, 2])); apply(graph, choices(6, 3, true, false)); });
    expect(back).toEqual(await after(() => undefined));
});

test('a scene runs its actions in one synchronous sequence: each action reads the state the earlier one wrote', () => {
    const graph = mount();
    const free = stateOf(graph);
    act(() => {
        const capabilities = graph.getLessonCapabilities();
        capabilities.apply(choices(4, 4, true, false));
        capabilities.apply(choices(6, 3, true, true));
        capabilities.apply(multiset([1, 4, 4, 2]));
        capabilities.apply(choices(4, 3, true, true));
    });
    expect(graph.state).toEqual(expect.objectContaining({view: 'choices', n: 4, k: 3, ordered: true, repetition: true}));
    expect(graph.drawnKey()).not.toBe('choices-table'); // 4^3 = 64 leaves draw the tree
    expect(stateOf(graph)).not.toEqual(free);
});

test('restoring the checkpoint after the actions returns the free state', () => {
    const graph = mount();
    const capabilities = graph.getLessonCapabilities();
    const free = stateOf(graph);
    const freeReadouts = readouts();
    const checkpoint = capabilities.captureState();
    apply(graph, choices(5, 5, true, false));
    apply(graph, multiset([2, 2, 2, 2]));
    expect(stateOf(graph)).not.toEqual(free);
    act(() => { capabilities.restoreState(checkpoint); });
    expect(stateOf(graph)).toEqual(free);
    expect(readouts()).toEqual(freeReadouts);
});

test('the graph supports the action; invalid scene data and the lattice graph\'s operations are lesson-content errors and change nothing', () => {
    const graph = mount();
    expect(graph.supportsLessonAction(choices(6, 3, true, false))).toBe(true);
    expect(graph.supportsLessonAction(multiset([1, 4, 4, 2]))).toBe(true);
    apply(graph, choices(4, 3, false, false));
    const before = stateOf(graph);
    const beforeReadouts = readouts();
    const bad: LessonAction[] = [
        choices(21, 3, true, false), choices(6, 21, true, true), choices(-1, 0, true, false), choices(6, -1, true, false),
        choices(3, 4, true, false), // k above n without repetition
        choices(2.5, 2, true, false), choices(6, 1.5, true, false), choices(Number.NaN, 2, true, false), choices(6, Number.NaN, true, false),
        choices(6, 3, JSON.parse('"yes"'), false),
        {kind: 'combinatorics', operation: 'set-counting-mode', view: JSON.parse('"row"'), n: 6, k: 3, ordered: true, repetition: false} as unknown as LessonAction,
        {kind: 'combinatorics', operation: 'set-counting-mode', view: JSON.parse('"spin"')} as unknown as LessonAction,
        multiset([21, 1, 1, 1]), multiset([1, -1, 1, 1]), multiset([1, 1.5, 1, 1]), multiset([1, 1, Number.NaN, 1]),
        {kind: 'combinatorics', operation: 'set-counting-mode', view: 'multiset', counts: JSON.parse('[1,2,3]')} as unknown as LessonAction,
        {kind: 'combinatorics', operation: 'set-target', a: 2, b: 2},
        {kind: 'combinatorics', operation: 'set-lattice-display', view: 'triangle', showCounts: true},
        {kind: 'combinatorics', operation: 'set-expansion', n: 5, c: 2},
        {kind: 'combinatorics', operation: JSON.parse('"set-row"')} as unknown as LessonAction,
    ];
    for (const action of bad) expect(() => apply(graph, action)).toThrow();
    expect(stateOf(graph)).toEqual(before);
    expect(readouts()).toEqual(beforeReadouts);
});

const setRow = (n: number, k?: number, t?: number): LessonAction => ({kind: 'combinatorics', operation: 'set-row', n, ...(k === undefined ? {} : {k}), ...(t === undefined ? {} : {t})});

test('set-row reaches the state, readouts and figure of the view select, the n and k fields and the t slider', async () => {
    // The controls run in an order that never makes k exceed n on the way (a smaller n lowers k, as the n field does).
    const rowView = () => choose(t('combinatorics_view_label'), 'row');
    const cases: [LessonAction, () => void][] = [
        [setRow(6), async () => { rowView(); }], // the free state: k = 3 stays, t = 0,5 stays
        [setRow(10, 5), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '10'); typePuck('counting-k', '5'); }],
        [setRow(7, 3), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '7'); typePuck('counting-k', '3'); }],
        [setRow(5, 2, 0.5), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '5'); typePuck('counting-k', '2'); }],
        [setRow(20, 10, 0.5), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '20'); typePuck('counting-k', '10'); }],
        [setRow(5, 2, 0.25), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '5'); typePuck('counting-k', '2'); typePuck('counting-t', '0,25'); }],
        [setRow(0), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '0'); }], // n lowers k to 0
        [setRow(2), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '2'); }], // k = 3 lowered to 2
        [setRow(1, undefined, 1), async () => { rowView(); await waitForPucks('counting-t'); typePuck('counting-n', '1'); typePuck('counting-t', '1'); }],
    ];
    for (const [action, control] of cases) {
        const viaAction = await after(graph => apply(graph, action));
        const control_ = await after(control);
        // The controls announce a lowered k in the status line; the action sets the row silently, so only that notice is dropped from the comparison.
        const viaControl = {...control_, status: control_.status?.replace(/ k je znižan na \d+\.$/, '')};
        expect({action, ...viaAction}).toEqual({action, ...viaControl});
        expect(viaAction.state).toEqual(expect.objectContaining({view: 'row', n: (action as {n: number}).n}));
    }
    expect((await after(graph => apply(graph, setRow(5, 2, 0.07)))).state).toEqual(expect.objectContaining({t: 7}));
});

test('a scene with set-counting-mode then set-row runs synchronously; the checkpoint restore returns the free state', () => {
    const graph = mount();
    const capabilities = graph.getLessonCapabilities();
    const free = stateOf(graph);
    const freeReadouts = readouts();
    const checkpoint = capabilities.captureState();
    act(() => {
        capabilities.apply(choices(4, 3, true, true));
        capabilities.apply(multiset([2, 2, 2, 2]));
        capabilities.apply(choices(5, 5, false, false));
        capabilities.apply(setRow(10));
        expect(graph.state).toEqual(expect.objectContaining({view: 'row', n: 10, k: 5, t: 50}));
        capabilities.apply(setRow(7, 3, 0.5));
        expect(graph.state).toEqual(expect.objectContaining({view: 'row', n: 7, k: 3, t: 50}));
    });
    expect(graph.state).toEqual(expect.objectContaining({view: 'row', n: 7, k: 3, t: 50}));
    expect(readouts().join('|')).toContain('hockey=');
    act(() => { capabilities.restoreState(checkpoint); });
    expect(stateOf(graph)).toEqual(free);
    expect(readouts()).toEqual(freeReadouts);
});

test('set-row refuses n, k and t off their ranges or grid and changes nothing', () => {
    const graph = mount();
    expect(graph.supportsLessonAction(setRow(10))).toBe(true);
    apply(graph, setRow(8, 2, 0.25));
    const before = stateOf(graph);
    const beforeReadouts = readouts();
    const bad: LessonAction[] = [
        setRow(21), setRow(-1), setRow(2.5), setRow(Number.NaN), setRow(5, 6), setRow(5, -1), setRow(5, 1.5), setRow(5, Number.NaN),
        setRow(5, 2, 1.01), setRow(5, 2, -0.01), setRow(5, 2, 0.005), setRow(5, 2, 0.333), setRow(5, 2, Number.NaN), setRow(5, 2, Number.POSITIVE_INFINITY),
    ];
    for (const action of bad) expect(() => apply(graph, action), JSON.stringify(action)).toThrow(/^combinatorics set-row: /);
    expect(stateOf(graph)).toEqual(before);
    expect(readouts()).toEqual(beforeReadouts);
});
