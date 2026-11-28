/**
 * Rational family, first use (graph-control first use, wave 3 batch 1). The circle leads with its number of arcs; the rational curve
 * and the Farin route keep their order (the weight editor is a selected-curve control and the Farin switch is a Display switch).
 * The plan's Acceptance line of each route is checked on the real graph.
 */
import {act, fireEvent, screen, within} from '@testing-library/react';
import {allGraphFactories as graphFactories} from '../../allGraphFactories';
import BaseGraph, {BaseGraphState} from '../../base/BaseGraph';
import {appStorage} from '../../../storage/appStorage';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT, typePuck, waitForPucks} from '../../base/realGraphTestHarness';
import {t} from '../../../localization';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => appStorage.clear());
afterEach(() => vi.restoreAllMocks());

interface Pt {X(): number; Y(): number}
interface Slider extends Pt {setValue(v: number): void}
interface Rational {
    getCurve(): {getPoints(): Pt[]; eval(u: number): Pt; getEffectiveWeights(): number[]};
    getJxgPoints(): Pt[];
    sliders: Slider[];
    isShowingFarinPoints(): boolean;
}
type Run = BaseGraph<BaseGraphState> & {editing: {select(curve: unknown): void}; jxgCurves: Rational[]};

const mount = (key: 'rational' | 'farin' | 'circle') => mountGraph(graphFactories[key]()).graph as Run;
const inEdit = (text: string) => screen.queryAllByText(text).filter(element => element.closest('#inspector-edit'));
const select = (graph: Run, index = 0) => act(() => graph.editing.select(graph.jxgCurves[index]));
const xy = (p: Pt) => [p.X(), p.Y()];
const follows = (a: Element, b: Element) => expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
const typeInto = (field: HTMLElement, value: string) => act(() => { fireEvent.change(field, {target: {value}}); fireEvent.blur(field); });

describe('circle: the number of arcs is a count puck', () => {
    const strip = () => document.querySelector('[data-puck-strip]') as HTMLElement;
    const countPuck = () => strip().querySelector('[data-puck-key="circle-pieces"]') as HTMLElement;

    // Task 08 (lane L48): the count is a puck on the strip, not a CountSetter leading Edit; the arc selection and the weight follow as before.
    test('the count is a puck on the strip, absent from Edit, before and after selecting an arc', async () => {
        const graph = mount('circle');
        await waitForPucks('circle-pieces');
        const check = () => {
            expect(strip().textContent).toContain(t('rational_circle_arc_count'));
            expect(within(countPuck()).getByRole('spinbutton')).toBeTruthy();
            expect(inEdit(t('rational_circle_arc_count'))).toEqual([]);
            expect(inEdit(t('construction'))).toEqual([]);
            expect(document.getElementById('inspector-edit')!.querySelector('input[type="number"][aria-label="' + t('rational_circle_arc_count') + '"]')).toBeNull();
        };
        check();
        select(graph);
        check();
        expect(screen.getAllByRole('spinbutton', {name: t('weight_value')}).length).toBe(1);
    });

    test('acceptance: changing the arc count keeps every arc point on the same circle', async () => {
        const graph = mount('circle');
        await waitForPucks('circle-pieces');
        const radius = 3;
        const onCircle = () => {
            for (const arc of graph.jxgCurves) {
                for (let i = 0; i <= 8; i++) {
                    const [x, y] = xy(arc.getCurve().eval(i / 8));
                    expect(Math.hypot(x, y)).toBeCloseTo(radius, 8);
                }
            }
        };
        expect(graph.jxgCurves.length).toBe(3);
        onCircle();
        act(() => { fireEvent.click([...countPuck().querySelectorAll<HTMLElement>('.puck-step')].at(-1)!); });
        expect(graph.jxgCurves.length).toBe(4);
        onCircle();
        typePuck('circle-pieces', '9');
        expect(graph.jxgCurves.length).toBe(9);
        onCircle();
    });
});

describe('rational: selection first, then the weight', () => {
    test('the weight editor comes after the curve selection and the typed point fields (it is a selected-curve control)', () => {
        const graph = mount('rational');
        expect(screen.queryByRole('spinbutton', {name: t('weight_value')})).toBeNull();
        select(graph);
        const weight = screen.getByRole('spinbutton', {name: t('weight_value')});
        follows(inEdit(t('curve_selection'))[0], weight);
        follows(inEdit(t('selected_curve_25'))[0], weight);
        for (const typed of screen.queryAllByRole('spinbutton')) if (typed !== weight) follows(typed, weight);
    });

    test('acceptance: raising one positive weight pulls the curve toward its point and leaves the control points', () => {
        const graph = mount('rational');
        select(graph);
        const curve = graph.jxgCurves[0];
        const points = () => curve.getCurve().getPoints().map(xy);
        const before = points();
        const index = 1;
        const w0 = curve.getCurve().getEffectiveWeights().slice();
        const gap = () => Math.min(...Array.from({length: 201}, (_, i) => {
            const p = xy(curve.getCurve().eval(i / 200));
            return Math.hypot(p[0] - before[index][0], p[1] - before[index][1]);
        }));
        const d0 = gap();
        const field = () => screen.getByRole('spinbutton', {name: t('weight_value')});
        typeInto(field(), '4');
        const w1 = curve.getCurve().getEffectiveWeights();
        expect(w1[index]).toBeCloseTo(4, 8);
        expect(w1[index]).toBeGreaterThan(w0[index]);
        w1.forEach((w, i) => { if (i !== index) expect(w).toBeCloseTo(w0[i], 8); });
        expect(gap()).toBeLessThan(d0 - 0.2);
        points().forEach((p, i) => { expect(p[0]).toBeCloseTo(before[i][0], 10); expect(p[1]).toBeCloseTo(before[i][1], 10); });
    });
});

describe('farin: the switch is a board puck', () => {
    // Task 08 (lane L48): the Farin points switch is a declared puck on the strip, no longer a Display checkbox.
    const farinPuck = () => document.querySelector('[data-puck-strip] [data-puck-key="farin-points"] [role="switch"]') as HTMLElement;
    test('a fresh visit shows the Farin points with the puck on; the control points drag and switching off restores the typed inputs', () => {
        const graph = mount('farin');
        const curve = graph.jxgCurves[0];
        const locked = () => (graph as unknown as {inputsDisabled: boolean}).inputsDisabled;
        expect(screen.queryByRole('checkbox', {name: t('farin_points')})).toBeNull();
        expect(farinPuck().getAttribute('aria-checked')).toBe('true');
        expect(curve.isShowingFarinPoints()).toBe(true);
        expect(curve.sliders.length).toBe(3);
        expect(locked()).toBe(true);

        const w0 = curve.getCurve().getEffectiveWeights().slice();
        act(() => { curve.sliders[1].setValue(0.8); graph.boardUpdate(); });
        expect(curve.getCurve().getEffectiveWeights()).not.toEqual(w0);
        act(() => { fireEvent.click(farinPuck()); });
        expect(curve.isShowingFarinPoints()).toBe(false);
        expect(locked()).toBe(false);
    });

    test('shown Farin points keep the stored weights exactly, across rebuilds, until a Farin point moves', () => {
        const graph = mount('farin');
        const curve = graph.jxgCurves[0];
        expect(curve.isShowingFarinPoints()).toBe(true);
        // Exact equality: a slider-position round trip drifts in the last bits (1.9999999999999947), which broke the Preset round trip.
        expect(curve.getCurve().getEffectiveWeights()).toEqual([1, 2, 1, 1]);
        act(() => { fireEvent.click(farinPuck()); });
        act(() => { fireEvent.click(farinPuck()); });
        expect(curve.isShowingFarinPoints()).toBe(true);
        expect(curve.getCurve().getEffectiveWeights()).toEqual([1, 2, 1, 1]);
        act(() => { curve.sliders[2].setValue(0.75); graph.boardUpdate(); });
        const moved = curve.getCurve().getEffectiveWeights();
        expect(moved.slice(0, 3)).toEqual([1, 2, 1]);
        expect(moved[3]).toBeCloseTo(3, 10);
    });

    test('the weight editor changes a weight while the Farin points are shown', () => {
        const graph = mount('farin');
        const curve = graph.jxgCurves[0];
        expect(curve.isShowingFarinPoints()).toBe(true);
        select(graph);
        // The preset selects weight w₁.
        act(() => { fireEvent.click(screen.getByRole('button', {name: t('increase_weight')})); });
        expect(curve.getCurve().getEffectiveWeights()).toEqual([1, 2.25, 1, 1]);
        expect(curve.isShowingFarinPoints()).toBe(true);
        expect(curve.sliders.length).toBe(3);
    });

    test('acceptance: changing the ratio of adjacent weights moves the Farin point on their edge and the curve', () => {
        const graph = mount('farin');
        const curve = graph.jxgCurves[0];
        expect(curve.isShowingFarinPoints()).toBe(true);
        const points = curve.getJxgPoints().map(xy);
        expect(curve.sliders.length).toBe(3);
        const edge = 1;
        const slider = curve.sliders[edge];
        // The Farin point of an edge splits it as w[e] : w[e+1]; its place along the edge is w[e+1] / (w[e] + w[e+1]).
        const fraction = (w: number[]) => w[edge + 1] / (w[edge] + w[edge + 1]);
        const [a, b] = [points[edge], points[edge + 1]];
        const along = (p: number[]) => ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
        const w0 = curve.getCurve().getEffectiveWeights().slice();
        const mid0 = xy(curve.getCurve().eval(0.5));
        const at0 = along(xy(slider));
        expect(at0).toBeCloseTo(fraction(w0), 6);
        act(() => { slider.setValue(0.8); graph.boardUpdate(); });
        const w1 = curve.getCurve().getEffectiveWeights();
        const at1 = along(xy(slider));
        expect(at1).toBeCloseTo(0.8, 6);
        expect(at1).toBeCloseTo(fraction(w1), 6);
        expect(w1[edge + 1] / w1[edge]).toBeCloseTo(4, 6);
        expect(Math.abs(at1 - at0)).toBeGreaterThan(0.05);
        const mid1 = xy(curve.getCurve().eval(0.5));
        expect(Math.hypot(mid1[0] - mid0[0], mid1[1] - mid0[1])).toBeGreaterThan(0.01);
    });
});
