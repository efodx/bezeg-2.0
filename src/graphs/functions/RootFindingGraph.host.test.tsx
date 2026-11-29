import React from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {RootFindingGraph, ROOT_FINDING_STEP_INTERVAL_MS} from './RootFindingGraph';
import {GraphHost} from '../base/GraphHost';
import {AnimationScheduler} from '../../learning/runtime/animation';
import {setLanguage} from '../../localization';
import {chooseOnPuck, installBoardShims, openTools, puckControl, typePuck, waitForPucks} from '../base/realGraphTestHarness';
import {declaredReading} from '../base/declare/declaredReading.testutil';

// The cards hold formulas; jsdom never loads MathJax, so the layout would wait for it forever and the pucks stay hidden.
vi.mock('../../mathjax/loadMathJax', () => ({typesetMath: () => Promise.resolve(), loadMathJax: () => Promise.resolve({})}));

// jsdom has no canvas and no matchMedia; JSXGraph touches both while creating a board.
beforeAll(() => {
    const context = new Proxy({}, {get: (_target, name) => name === 'measureText' ? () => ({width: 0}) : () => undefined});
    HTMLCanvasElement.prototype.getContext = (() => context) as unknown as HTMLCanvasElement['getContext'];
    window.matchMedia = (() => ({matches: false, addEventListener: () => undefined, removeEventListener: () => undefined,
        addListener: () => undefined, removeListener: () => undefined})) as unknown as typeof window.matchMedia;
});

beforeEach(() => setLanguage('sl'));
beforeAll(() => installBoardShims());

function manualScheduler() {
    let nextHandle = 0;
    let time = 0;
    const callbacks = new Map<number, FrameRequestCallback>();
    const scheduler: AnimationScheduler = {
        request: callback => {const handle = nextHandle++; callbacks.set(handle, callback); return handle;},
        cancel: handle => {callbacks.delete(handle);},
    };
    const frame = (elapsed: number) => {
        const entry = callbacks.entries().next().value as [number, FrameRequestCallback] | undefined;
        if (!entry) return false;
        callbacks.delete(entry[0]);
        time += elapsed;
        entry[1](time);
        return true;
    };
    return {scheduler, callbacks, frame};
}

/** A real graph through the real host and a real JSXGraph board (jsdom). */
class ObservedRootFindingGraph extends RootFindingGraph {
    modelNow() {
        return this.model;
    }

    playing() {
        return this.playback.isPlaying;
    }

    /** Whether the point named `name` and its label are drawn (JSXGraph keeps the label of a hidden point unless the label has its own rule). */
    shown(name: string) {
        const point = Object.values(this.board.objects).find(object => (object as JXG.Point).name === name) as JXG.Point | undefined;
        const visible = (element: unknown) => (element as {evalVisProp(name: string): boolean}).evalVisProp('visible');
        return point === undefined ? undefined : {point: visible(point), label: visible(point.label)};
    }
}

/** The graph under test: the readouts are read from its declaration, what the Odčitki card shows. */
let readGraph: Parameters<typeof declaredReading>[0] | undefined;
const reading = () => declaredReading(readGraph!);
const readout = (id: string) => reading().valueWithUnit(id);
const statusId = () => document.querySelector('[data-root-finding-status]')?.getAttribute('data-root-finding-status');

test('a real board shows the iteration: Next step, Play and Pause, Reset, the method switch and the readouts work through the real controls', async () => {
    const frames = manualScheduler();
    const graph = new ObservedRootFindingGraph(frames.scheduler);
    readGraph = graph;
    render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    await openTools();
    expect(graph.state.initialized).toBe(true);
    expect(readout('step')).toBe('0');
    expect(statusId()).toBe('ready');
    expect(screen.queryByLabelText('Drugi začetni približek x₁')).toBeNull();

    const nextButton = () => screen.getByRole('button', {name: 'Naslednji korak'}) as HTMLButtonElement;
    act(() => { fireEvent.click(nextButton()); });
    expect(readout('step')).toBe('1');
    expect(readout('iterate')).toBe('1,5'); // the decimal comma of Slovenian
    expect(readout('f-iterate')).toBe('0,25');
    expect(statusId()).toBe('running');
    expect(document.querySelectorAll('[data-iterate-row]').length).toBe(2);

    // Play runs the shared transition at the frame interval and ends at the root
    await openTools();
    act(() => { fireEvent.click(screen.getByRole('button', {name: 'Predvajaj'})); });
    expect(graph.playing()).toBe(true);
    expect(nextButton().getAttribute('aria-disabled')).toBe('true');
    act(() => { frames.frame(0); });
    for (let guard = 0; guard < 20 && graph.playing(); guard++) act(() => { frames.frame(ROOT_FINDING_STEP_INTERVAL_MS); });
    expect(graph.playing()).toBe(false);
    expect(statusId()).toBe('root-found');
    expect(readout('iterate')).toBe('1,414213562373');

    // a start edit through the real input restarts the history; Reset keeps the model
    await waitForPucks('root-x0');
    typePuck('root-x0', '0.5');
    expect(graph.modelNow()).toEqual({method: 'newton', example: 'square-minus-two', x0: 0.5, x1: 2, step: 0});
    expect(statusId()).toBe('ready');
    await openTools(); // the taller Odčitki card (the Funkcija row) folds Orodja while the puck is edited
    act(() => { fireEvent.click(nextButton()); });
    act(() => { fireEvent.click(screen.getByRole('button', {name: 'Ponastavi iteracijo'})); });
    expect(graph.modelNow().step).toBe(0);

    // the method switch keeps example and start, shows the second start, and restarts
    act(() => { fireEvent.click(nextButton()); });
    await chooseOnPuck('root-finding-method', 'secant');
    expect(graph.modelNow()).toEqual({method: 'secant', example: 'square-minus-two', x0: 0.5, x1: 2, step: 0});
    await waitForPucks('root-x1');
    expect(puckControl('root-x1')).not.toBeNull();
    expect(statusId()).toBe('ready');
});

test('the label of the second start x1 is drawn only with its point, in the secant method', async () => {
    const graph = new ObservedRootFindingGraph(manualScheduler().scheduler);
    readGraph = graph;
    render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    expect(graph.shown('$$x_1$$')).toEqual({point: false, label: false});
    expect(graph.shown('$$x_0$$')).toEqual({point: true, label: true});
    await chooseOnPuck('root-finding-method', 'secant');
    expect(graph.shown('$$x_1$$')).toEqual({point: true, label: true});
});

test('unmount leaves no timer and Play stops when the preset is replaced', async () => {
    const frames = manualScheduler();
    const graph = new ObservedRootFindingGraph(frames.scheduler);
    readGraph = graph;
    const view = render(<MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>);
    await openTools();
    act(() => { fireEvent.click(screen.getByRole('button', {name: 'Predvajaj'})); });
    expect(frames.callbacks.size).toBe(1);
    view.unmount();
    expect(frames.callbacks.size).toBe(0);
    expect(graph.playing()).toBe(false);
});
