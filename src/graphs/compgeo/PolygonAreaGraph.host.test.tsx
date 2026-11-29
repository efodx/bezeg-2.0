import React from 'react';
import {act, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {HULL_PENTAGON_MODEL, NOTCHED_PENTAGON_MODEL, PolygonAreaGraph} from './PolygonAreaGraph';
import {GraphHost} from '../base/GraphHost';
import {installBoardShims, REAL_GRAPH_TEST_TIMEOUT} from '../base/realGraphTestHarness';
import {PointSetModel} from '../../compgeo/pointSetModel';
import {setLanguage} from '../../localization';
import {noteIds, noteText, shownGraph, showing} from './declaredText';
import {areaReadout} from './areaReadout';

beforeAll(installBoardShims);
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeEach(() => {
    window.localStorage.clear();
    setLanguage('sl');
});

class Observed extends PolygonAreaGraph {
    liveBoard() { return this.board; }
}

type Shown = {elType: string; name?: string; plaintext?: string; X?: () => number; Y?: () => number; visProp?: Record<string, unknown>; dataX?: number[]; dataY?: number[]; rendNode?: SVGElement};
const all = (graph: Observed) => graph.liveBoard().objectsList as Shown[];
const named = (graph: Observed, prefix: string) => all(graph).filter(o => (o.name ?? '').startsWith(prefix));
const mount = (graph: Observed, strict = false) => {
    const tree = <MemoryRouter><GraphHost create={() => showing(graph)}/></MemoryRouter>;
    return render(strict ? <React.StrictMode>{tree}</React.StrictMode> : tree);
};
const load = (graph: Observed, next: PointSetModel) => act(() => { graph.loadModel(next); });
/** A board value as plain digits: the grid-unit integer times 2^exponent. */
const scaledText = (value: bigint, exponent = 0): string => exponent === 0 ? String(value) : String(Number(value) * 2 ** exponent);
/** The readout: the sentences of the declaration's notes joined, and what they say as machine values (from the kernel). */
const readout = () => {
    const hidden = noteIds()[0] === 'hidden';
    const kernel = areaReadout(shownGraph<Observed>().model);
    return {
        textContent: noteIds().map(id => noteText(id)).join(' '),
        dataset: {
            areaReadout: hidden ? '' : kernel.kind,
            areaDoubled: hidden ? '' : kernel.kind === 'simple' ? scaledText(kernel.doubledSigned, kernel.areaExponent)
                : kernel.kind === 'signed-sum' ? scaledText(kernel.doubledSum, kernel.areaExponent) : '',
        },
    };
};
const text = () => readout().textContent;
const reverse = () => act(() => { screen.getByRole('button', {name: /Obrni vrstni red|Reverse order/}).click(); });
const CROSSED: PointSetModel = {
    mode: 'polygon', closed: true, gridStepExponent: 0, points: [{x: 0, y: 0}, {x: 6, y: 0}, {x: 0, y: 6}, {x: 3, y: 6}],
};

test('the default is the hull pentagon: doubled area 42, area 21, B = 8, I = 18 and Pick holds', () => {
    const graph = new Observed();
    mount(graph);
    expect(graph.model).toEqual(HULL_PENTAGON_MODEL);
    // The sentence is the declaration's note; the shared hidden live region announces it once.
    expect(document.querySelector('[data-readout-live]')!.textContent).toBe('Ploščina: 21.');
    expect(readout().dataset.areaDoubled).toBe('42');
    expect(text()).toContain('+42');
    expect(text()).toContain('Ploščina: 21');
    expect(text()).toContain('B: 8');
    expect(text()).toContain('I: 18');
    expect(text()).toContain('2I + B − 2 = 42');
    expect(text()).toContain('nasprotni smeri');
});

test('the notched pentagon shows doubled area 36, B = 16, I = 11', () => {
    const graph = new Observed();
    mount(graph);
    load(graph, NOTCHED_PENTAGON_MODEL);
    expect(readout().dataset.areaDoubled).toBe('36');
    expect(text()).toContain('Ploščina: 18');
    expect(text()).toContain('B: 16');
    expect(text()).toContain('I: 11');
});

test('Reverse order negates the signed area only, and twice restores the polygon', () => {
    const graph = new Observed();
    mount(graph);
    reverse();
    expect(readout().dataset.areaDoubled).toBe('-42');
    expect(text()).toContain('−42');
    expect(text()).toContain('Ploščina: 21');
    expect(text()).toContain('B: 8');
    expect(text()).toContain('I: 18');
    expect(text()).toContain('v smeri urinega kazalca');
    expect(text()).not.toContain('nasprotni smeri');
    expect(graph.model.points[0]).toEqual(HULL_PENTAGON_MODEL.points[0]);
    reverse();
    expect(graph.model).toEqual(HULL_PENTAGON_MODEL);
});

test('the crossed quadrilateral shows the winding-number label, the signed sum 18 and no Pick', () => {
    const graph = new Observed();
    mount(graph);
    load(graph, CROSSED);
    expect(readout().dataset.areaReadout).toBe('signed-sum');
    expect(readout().dataset.areaDoubled).toBe('18');
    expect(text()).toContain('ovojnega števila in ploščine');
    expect(text()).not.toContain('Pickov izrek: 2I');
    expect(text()).not.toContain('Ploščina:');
    expect(text()).not.toContain('B:');
    act(() => { setLanguage('en'); });
    expect(text()).toContain('Signed sum of winding number times area');
    expect(text()).not.toContain('theorem: 2I');
    expect(named(graph, 'lattice-')).toHaveLength(0);
});

test('open and too-short polygons say why there is no area, in both languages', () => {
    const graph = new Observed();
    mount(graph);
    act(() => { graph.setPolygonClosed(false); });
    expect(readout().dataset.areaReadout).toBe('message');
    expect(text()).toContain('sklenite večkotnik');
    act(() => { setLanguage('en'); });
    expect(text()).toContain('close the polygon');
    load(graph, {...HULL_PENTAGON_MODEL, points: HULL_PENTAGON_MODEL.points.slice(0, 2)});
    expect(text()).toContain('at least 3 vertices');
    expect(named(graph, 'fan-')).toHaveLength(0);
    expect(named(graph, 'lattice-')).toHaveLength(0);
});

test('lattice markers: B squares and I crosses at integer nodes, with different shapes', () => {
    const graph = new Observed();
    mount(graph);
    const markers = named(graph, 'lattice-marker');
    expect(markers).toHaveLength(8 + 18);
    for (const marker of markers) {
        expect(Number.isInteger(marker.X!()) && Number.isInteger(marker.Y!())).toBe(true);
    }
    const faces = markers.map(m => String(m.visProp?.face));
    expect(faces.filter(f => f === '[]')).toHaveLength(8);
    expect(faces.filter(f => f === 'x')).toHaveLength(18);
    expect(graph.model.points.every(p => Number.isInteger(p.x) && Number.isInteger(p.y))).toBe(true);
});

test('fan triangles are labelled with their signed doubled areas, which sum to the signed area', () => {
    const graph = new Observed();
    mount(graph);
    const labels = named(graph, 'fan-label').map(o => o.plaintext ?? '');
    expect(labels).toHaveLength(HULL_PENTAGON_MODEL.points.length - 2);
    expect(labels.map(l => Number(l.replace('+', '').replace('−', '-'))).reduce((a, b) => a + b, 0)).toBe(42);
    expect(named(graph, 'fan-triangle')).toHaveLength(3);
});

test('the fan exposes exactly its two internal diagonals as visible straight boundaries', () => {
    const graph = new Observed();
    mount(graph);
    const diagonals = () => named(graph, 'fan-diagonal');
    expect(diagonals().map(o => [o.dataX, o.dataY])).toEqual([
        [[-1, 4], [3, 0]],
        [[-1, 5], [3, 3]],
    ]);
    for (const diagonal of diagonals()) {
        const node = diagonal.rendNode;
        expect(node).toBeDefined();
        expect(node!.getAttribute('d')).toMatch(/M.+L/);
        expect(node!.getAttribute('stroke')).not.toMatch(/^(none|transparent)$/);
        expect(Number.parseFloat(node!.getAttribute('stroke-width') ?? '')).toBeGreaterThan(0);
        expect(node!.getAttribute('display')).not.toBe('none');
    }
    act(() => { graph.movePointTo(2, {x: 3, y: 0}); });
    expect(diagonals().map(o => [o.dataX, o.dataY])).toEqual([
        [[-1, 3], [3, 0]],
        [[-1, 5], [3, 3]],
    ]);
    act(() => { graph.setOverlay('fan', false); });
    expect(diagonals()).toHaveLength(0);
});

test('overlay objects are exact: removed when hidden, restored identically, and gone after unmount', () => {
    const graph = new Observed();
    const view = mount(graph, true);
    const list = () => all(graph).length;
    const full = list();
    act(() => { graph.setOverlay('fan', false); });
    const noFan = list();
    expect(noFan).toBeLessThan(full);
    expect(named(graph, 'fan-')).toHaveLength(0);
    expect(named(graph, 'lattice-marker')).toHaveLength(26);
    act(() => { graph.setOverlay('lattice', false); });
    const bare = list();
    expect(named(graph, 'lattice-')).toHaveLength(0);
    expect(bare).toBeLessThan(noFan);
    for (let i = 0; i < 3; i++) {
        act(() => { graph.setOverlay('fan', true); graph.setOverlay('lattice', true); });
        expect(list()).toBe(full);
        act(() => { graph.setOverlay('fan', false); graph.setOverlay('lattice', false); });
        expect(list()).toBe(bare);
    }
    act(() => { graph.setOverlay('fan', true); graph.setOverlay('lattice', true); });
    expect(named(graph, 'lattice-marker')).toHaveLength(26);
    // The board is freed as a whole on unmount (the base owns the disposal); overlay objects are not removed one by one.
    const box = graph.liveBoard().containerObj as HTMLElement;
    const remove = vi.spyOn(box, 'removeEventListener');
    view.unmount();
    expect(remove.mock.calls.filter(([type, listener]) => type === 'keydown' && listener === graph['onKeyDown'])).toHaveLength(1);
    expect(box.hasAttribute('tabindex')).toBe(false);
    expect(box.hasAttribute('aria-label')).toBe(false);
});

test('a tiny fan triangle gets no label and no label overlaps a normal one', () => {
    const graph = new Observed();
    mount(graph);
    // (0,0),(6,0),(6,4),(6,3): the second fan triangle is degenerate (collinear on x = 6), the first is 3.3 tall
    load(graph, {...HULL_PENTAGON_MODEL, points: [{x: 0, y: 0}, {x: 6, y: 0}, {x: 6, y: 4}, {x: 6, y: 3}]});
    expect(named(graph, 'fan-label')).toHaveLength(1);
    load(graph, HULL_PENTAGON_MODEL);
    expect(named(graph, 'fan-label')).toHaveLength(3);
});

test('moving a vertex keeps the readout exact and the markers on lattice nodes', () => {
    const graph = new Observed();
    mount(graph);
    act(() => { graph.movePointTo(1, {x: 0, y: 1}); });
    expect(readout().dataset.areaDoubled).toBe('37');
    expect(text()).toContain('Ploščina: 18,5');
    expect(named(graph, 'lattice-marker').every(m => Number.isInteger(m.X!()) && Number.isInteger(m.Y!()))).toBe(true);
});

test('values off: the readout is a neutral sentence with empty data and the fan has no numbers, shading and lattice stay; on restores both', () => {
    const graph = new Observed();
    mount(graph);
    expect(graph.overlayShown('values')).toBe(true);
    expect(named(graph, 'fan-label')).toHaveLength(3);
    act(() => { graph.setOverlay('values', false); });
    expect(text()).toBe('Številske vrednosti so skrite. Vklopi jih v stikalu prekrivanj.');
    expect(readout().dataset.areaDoubled).toBe('');
    expect(readout().dataset.areaReadout).toBe('');
    expect(named(graph, 'fan-label')).toHaveLength(0);
    expect(named(graph, 'fan-triangle')).toHaveLength(3);
    expect(named(graph, 'lattice-marker').length).toBeGreaterThan(0);
    act(() => { graph.setOverlay('values', true); });
    expect(readout().dataset.areaDoubled).toBe('42');
    expect(text()).toContain('21');
    expect(named(graph, 'fan-label')).toHaveLength(3);
});

/** What a student sees: every board object's place and text, and the status text with its machine value. */
function seen(graph: Observed) {
    const objects = (graph.liveBoard().objectsList as (Shown & {coords?: {usrCoords: number[]}})[])
        .filter(o => !['label', 'ticks', 'axis'].includes(o.elType))
        .map(o => ({type: o.elType, name: o.name ?? '', coords: o.coords?.usrCoords, text: o.plaintext}));
    return {objects, panel: text(), doubled: readout().dataset.areaDoubled};
}
const scaled = (model: PointSetModel, exponent: number): PointSetModel => ({
    ...model, gridStepExponent: exponent, points: model.points.map(p => ({x: p.x * 2 ** -exponent, y: p.y * 2 ** -exponent})),
});

test.each([[-2], [-8]])('the hull pentagon on a grid of 2^%i is drawn and worded exactly like the unit grid', exponent => {
    const graph = new Observed();
    mount(graph);
    const unit = seen(graph);
    load(graph, scaled(HULL_PENTAGON_MODEL, exponent));
    const fine = seen(graph);
    expect(unit.panel).toContain('B: 8');
    expect(named(graph, 'lattice-marker')).toHaveLength(8 + 18);
    expect(fine).toEqual(unit);
});

test('with a vertex off the board lattice the areas are rounded board values, the Pick lines are left out and the markers stay', () => {
    const graph = new Observed();
    mount(graph);
    const moved = scaled(HULL_PENTAGON_MODEL, -8);
    load(graph, {...moved, points: moved.points.map((p, i) => i === 0 ? {x: p.x + 1, y: p.y} : p)});
    expect(text()).toContain('Ploščina:');
    expect(text()).not.toContain('B:');
    expect(text()).not.toContain('I:');
    expect(text()).not.toContain('2I');
    // The markers stay: the 7 other boundary nodes and the 18 interior ones; only the old vertex node (-1, 3) falls outside.
    const markers = named(graph, 'lattice-marker');
    expect(markers).toHaveLength(7 + 18);
    for (const marker of markers) expect(Number.isInteger(marker.X!()) && Number.isInteger(marker.Y!())).toBe(true);
    expect(readout().dataset.areaDoubled).toMatch(/^4[12]\.\d+$/);
    expect(text()).toMatch(/\+4[12],\d\d/);
});

test('a triangle of one grid step on the finest grid never shows an area of zero', () => {
    const graph = new Observed();
    mount(graph);
    load(graph, {...scaled(HULL_PENTAGON_MODEL, -8), points: [{x: 0, y: 0}, {x: 1, y: 0}, {x: 0, y: 1}]});
    expect(text()).toContain('+1,5·10⁻⁵');
    expect(text()).toContain('Ploščina: 7,6·10⁻⁶');
    expect(readout().dataset.areaDoubled).toBe(String(2 ** -16));
});

test('wiring: Reverse is a shared unavailable button below two points and its press shows the reason alone', () => {
    const graph = new Observed();
    mount(graph);
    expect(screen.getByRole('button', {name: 'Obrni vrstni red'}).getAttribute('aria-disabled')).toBe('false');
    load(graph, {mode: 'polygon', closed: true, gridStepExponent: 0, points: [{x: 0, y: 0}]});
    const button = screen.getByRole('button', {name: 'Obrni vrstni red'});
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('title')).toBe('Za obračanje sta potrebni vsaj dve točki.');
    act(() => { button.click(); });
    expect(graph.model.points).toEqual([{x: 0, y: 0}]);
    expect(document.querySelector('[data-refusal-notice]')!.textContent).toBe('Za obračanje sta potrebni vsaj dve točki.');
});

test('a Reverse refusal clears with its reason and does not return when the polygon drops below two points again', () => {
    const graph = new Observed();
    mount(graph);
    const one = {mode: 'polygon' as const, closed: true, gridStepExponent: 0, points: [{x: 0, y: 0}]};
    load(graph, one);
    act(() => { screen.getByRole('button', {name: 'Obrni vrstni red'}).click(); });
    expect(document.querySelector('[data-refusal-notice]')!.textContent).toBe('Za obračanje sta potrebni vsaj dve točki.');
    load(graph, {...one, points: [{x: 0, y: 0}, {x: 1, y: 0}]});
    expect(document.querySelector('[data-refusal-notice]')!.textContent).toBe('');
    load(graph, one);
    expect(document.querySelector('[data-refusal-notice]')!.textContent).toBe('');
});
