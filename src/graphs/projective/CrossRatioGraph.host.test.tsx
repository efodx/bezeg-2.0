import React from 'react';
import {act, fireEvent, render} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {CrossRatioGraph} from './CrossRatioGraph';
import {CROSS_RATIO_EXAMPLES} from './crossRatioModel';
import {GraphHost} from '../base/GraphHost';
import {selectedPointKeyBehaviour} from '../base/selectedPointKeyBehaviour';
import {projectiveInspectorBehaviour} from './projectiveInspectorBehaviour';
import {installBoardShims, REAL_GRAPH_TEST_TIMEOUT} from '../base/realGraphTestHarness';
import {renderMessage, setLanguage} from '../../localization';
import type {GraphDeclaration} from '../base/declare/graphDeclaration';
import {chooseOption, typeNumber} from './controlsTest';

beforeAll(installBoardShims);
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeEach(() => {
    window.localStorage.clear();
    setLanguage('sl');
});

class Observed extends CrossRatioGraph {
    liveBoard() { return this.board; }
}

type Shown = {elType: string; name?: string; X?: () => number; Y?: () => number; plaintext?: string; visProp?: {visible?: boolean; visPropCalc?: {visible?: boolean}}; visible?: boolean; visPropCalc?: {visible?: boolean}};
const objects = (graph: Observed) => graph.liveBoard().objectsList as Shown[];
const handles = (graph: Observed) => ['A', 'B', 'C', 'D', 'O', 'M', 'N'].map(name => objects(graph).find(o => o.elType === 'point' && o.name === name)!);
const coordinates = (graph: Observed) => handles(graph).map(p => [p.X!(), p.Y!()]);
const boardTexts = (graph: Observed) => objects(graph).filter(o => o.elType === 'text').map(o => o.plaintext ?? '');
const container = (graph: Observed) => graph.liveBoard().containerObj as HTMLElement;
let readGraph: Observed | undefined;
const mount = (graph: Observed, strict = false) => {
    readGraph = graph;
    const tree = <MemoryRouter><GraphHost create={() => graph}/></MemoryRouter>;
    return render(strict ? <React.StrictMode>{tree}</React.StrictMode> : tree);
};
const declared = () => readGraph!.getDeclaration() as GraphDeclaration;
/** The declared sentence of that id (a note, or the status line), as the Odčitki card shows it. */
const line = (name: string) => {
    const note = declared().notes?.find(entry => entry.id === name) ?? declared().status?.find(entry => entry.id === name);
    return note ? renderMessage(note.text) : '';
};
/** The kind of the projection the status states: undefined (warning), ideal (an image at infinity, the limit sentence) or ok. */
const statusKind = () => declared().status?.[0]?.tone === 'warning' ? 'undefined' : declared().notes?.some(entry => entry.id === 'limit') ? 'ideal' : 'ok';
type Triggerable = {triggerEventHandlers(names: string[], args: unknown[]): void};
const trigger = (target: object, name: string, args: unknown[]): void => {
    if (!('triggerEventHandlers' in target) || typeof target.triggerEventHandlers !== 'function') throw new Error('Not a JSXGraph element.');
    const handlers: Triggerable['triggerEventHandlers'] = target.triggerEventHandlers.bind(target);
    handlers([name], args);
};

test('the default scene draws the handles at the grid positions and reads 9/8 as text and on the board', () => {
    const graph = new Observed();
    mount(graph);
    expect(coordinates(graph)).toEqual([[0, 0], [1, 0], [3, 0], [4, 0], [0, 5], [0, 1], [2, 2]]);
    expect(line('original-ratio')).toContain('9/8');
    expect(line('original-ratio')).toContain('1,125');
    expect(line('image-ratio')).toContain('9/8');
    expect(line('images')).toContain('B′ = (8/11, 15/11)');
    expect(statusKind()).toBe('ok');
    expect(boardTexts(graph).some(text => text.includes('9/8'))).toBe(true);
});

test('hovering a handle shows the pointer cursor and leaving restores the default', () => {
    const graph = new Observed();
    mount(graph);
    trigger(handles(graph)[0], 'over', []);
    expect(container(graph).style.cursor).toBe('pointer');
    trigger(handles(graph)[0], 'out', []);
    expect(container(graph).style.cursor).toBe('default');
});

test('an image at infinity is marked in the text and the readout names the limit formula', () => {
    const graph = new Observed();
    mount(graph);
    act(() => { graph.loadExample('infinity'); });
    expect(statusKind()).toBe('ideal');
    expect(line('limit')).toContain('33/20');
    expect(line('images')).toContain('D′: točka v neskončnosti');
    expect(boardTexts(graph).some(text => text.includes('33/20'))).toBe(true);
    // the ideal point is never drawn as a finite point: every board coordinate stays small
    for (const object of objects(graph)) {
        if (object.elType !== 'point' || !object.X) continue;
        expect(Math.abs(object.X())).toBeLessThan(40);
        expect(Math.abs(object.Y!())).toBeLessThan(40);
    }
});

test('a centre on a line states that the projection is undefined and shows no ratio', () => {
    const graph = new Observed();
    mount(graph);
    act(() => { graph.moveHandleTo(4, 2, 0); });
    expect(statusKind()).toBe('undefined');
    expect(line('status')).toContain('ni določena');
    expect(line('original-ratio')).toBe('');
    expect(boardTexts(graph).join(' ')).not.toMatch(/NaN|Infinity/);
});

test('dragging snaps to the grid, keeps A-D on the line and keeps model and board equal', () => {
    const graph = new Observed();
    mount(graph);
    const [, b] = handles(graph) as unknown as JXG.Point[];
    act(() => { b.moveTo([2.6, 3.4], 0); trigger(b, 'drag', []); });
    expect(graph.model.params).toEqual([0, 3, 3, 4]);
    expect([b.X(), b.Y()]).toEqual([3, 0]);
    expect(graph.selectedHandle).toBe(1);
    expect(graph.model.example).toBe('custom');
    const centre = handles(graph)[4] as unknown as JXG.Point;
    act(() => { centre.moveTo([1.4, 6.6], 0); trigger(centre, 'drag', []); });
    expect(graph.model.centre).toEqual({x: 1, y: 7});
    expect([centre.X(), centre.Y()]).toEqual([1, 7]);
});

const crossRatioKeys = (select: number, position: (graph: Observed) => [number, number]) => () => {
    const graph = new Observed();
    mount(graph);
    return {
        graph,
        board: () => container(graph),
        select: () => graph.select(select),
        position: () => position(graph),
        snapshot: () => graph.model,
    };
};
selectedPointKeyBehaviour('cross ratio, point handle 2 (on the line)', crossRatioKeys(2, graph => [graph.model.params[2], 0]), {
    step: [1, 0],
    extra: ({graph}, press) => {
        press('ArrowRight');
        press('ArrowUp');
        expect(coordinates(graph)[2]).toEqual([4, 0]);
    },
});
selectedPointKeyBehaviour('cross ratio, centre handle 4', crossRatioKeys(4, graph => [graph.model.centre.x, graph.model.centre.y]), {
    step: [1, 1], modified: [{key: 'ArrowDown', modifier: 'ctrlKey', delta: [0, 0]}],
});

test('the example select and the point list edit the model', () => {
    const graph = new Observed();
    mount(graph);
    chooseOption('Primer', 'Harmonična četverka');
    expect(graph.model).toEqual(CROSS_RATIO_EXAMPLES.harmonic);
    expect(line('original-ratio')).toContain('−1');
    typeNumber('Točka C, x', 5);
    expect(graph.model.params[2]).toBe(5);
    expect(graph.model.example).toBe('custom');
});

test('a language switch updates the controls, the aria label and the board text and keeps the model', () => {
    const graph = new Observed();
    mount(graph);
    const model = graph.model;
    expect(container(graph).getAttribute('aria-label')).toContain('Središčna projekcija');
    expect(boardTexts(graph).some(text => text.includes('Dvorazmerje'))).toBe(true);
    act(() => { setLanguage('en'); });
    expect(container(graph).getAttribute('aria-label')).toContain('Central projection');
    expect(boardTexts(graph).some(text => text.includes('Cross-ratio of the original points'))).toBe(true);
    expect(boardTexts(graph).some(text => text.includes('Dvorazmerje'))).toBe(false);
    expect(line('original-ratio')).toContain('1.125');
    expect(graph.model).toBe(model);
});

test('unmount removes the listener and attributes and leaves no scene objects; a StrictMode remount draws the scene once', () => {
    const graph = new Observed();
    const view = mount(graph, true);
    const box = container(graph);
    expect(handles(graph)).toHaveLength(7);
    expect(objects(graph).filter(o => o.elType === 'point' && o.name === 'A')).toHaveLength(1);
    expect(box.getAttribute('tabindex')).toBe('0');
    const board = graph.liveBoard();
    const remove = vi.spyOn(box, 'removeEventListener');
    view.unmount();
    const handlesLeft = (board.objectsList as Shown[]).filter(o => o.elType === 'point' && ['A', 'B', 'C', 'D', 'O', 'M', 'N'].includes(o.name ?? ''));
    expect(remove.mock.calls.filter(([type, listener]) => type === 'keydown' && listener === graph['onKeyDown'])).toHaveLength(1);
    expect(box.hasAttribute('tabindex')).toBe(false);
    expect(box.hasAttribute('aria-label')).toBe(false);
    expect(() => fireEvent.keyDown(box, {key: 'ArrowRight'})).not.toThrow();
    expect(handlesLeft).toEqual([]);
});

test('an import and Reset replace the model, move the handles, update the readout and clear the selection', () => {
    const graph = new Observed();
    mount(graph);
    act(() => { graph.select(2); });
    expect(graph.selectedHandle).toBe(2);
    act(() => { graph.importPresetData({...CROSS_RATIO_EXAMPLES.harmonic}); });
    expect(graph.model.params).toEqual([0, 6, 2, -6]);
    expect(coordinates(graph).slice(0, 4)).toEqual([[0, 0], [6, 0], [2, 0], [-6, 0]]);
    expect(line('original-ratio')).toContain('−1');
    expect(graph.selectedHandle).toBeUndefined();
    act(() => { graph.select(1); graph.importPresetData(graph.defaultPreset()); });
    expect(graph.model.params).toEqual([0, 1, 3, 4]);
    expect(line('original-ratio')).toContain('9/8');
    expect(graph.selectedHandle).toBeUndefined();
});

projectiveInspectorBehaviour('cross ratio', () => {
    const graph = new Observed();
    mount(graph);
    return graph;
}, {
    container,
    notYet: /C: x/,
    steps: [
        {select: graph => graph.select(2), key: 'ArrowRight', text: /C: x = 4/},
        {select: graph => graph.select(4), key: 'ArrowUp', text: /O: x = 0, y = 6/},
    ],
    selectLabel: 'Izberi: Točka B',
});

test('both lines carry a text label on the board', () => {
    const graph = new Observed();
    mount(graph);
    const names = objects(graph).filter(o => o.elType === 'line').map(o => o.name);
    expect(names).toEqual(['p', 'p′']);
});

test('the on-board ratio text is hidden on a narrow board (the status region carries it) and shown on a wide one', () => {
    const graph = new Observed();
    mount(graph);
    const ratioTexts = () => objects(graph).filter(o => o.elType === 'text' && (o.plaintext ?? '').includes('9/8'));
    const board = graph.liveBoard() as unknown as {canvasWidth: number; update(): void};
    board.canvasWidth = 1000;
    act(() => { board.update(); });
    expect(ratioTexts().length).toBeGreaterThan(0);
    expect(ratioTexts().every(o => o.visPropCalc?.visible)).toBe(true);
    board.canvasWidth = 390;
    act(() => { board.update(); });
    expect(ratioTexts().some(o => o.visPropCalc?.visible)).toBe(false);
    expect(line('original-ratio')).toContain('9/8');
});

type LabelOf = {label?: {plaintext?: string; visProp: {usemathjax?: boolean; parse?: boolean}}};
const labelOf = (graph: Observed, elType: string, name: string) => (objects(graph).find(o => o.elType === elType && o.name === name) as unknown as LabelOf).label;

test('names of points and lines are typeset through the shared MathJax label path while the elements keep their plain names', () => {
    const graph = new Observed();
    mount(graph);
    expect(labelOf(graph, 'point', 'A')?.plaintext).toBe('$$A$$');
    expect(labelOf(graph, 'point', 'A′')?.plaintext).toBe("$$A'$$");
    expect(labelOf(graph, 'line', 'p')?.plaintext).toBe('$$p$$');
    expect(labelOf(graph, 'line', 'p′')?.plaintext).toBe("$$p'$$");
    expect(labelOf(graph, 'point', 'A')?.visProp.usemathjax).toBe(true);
    expect(labelOf(graph, 'point', 'A')?.visProp.parse).toBe(false);
});
