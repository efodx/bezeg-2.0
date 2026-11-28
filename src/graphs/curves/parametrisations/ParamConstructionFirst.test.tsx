/**
 * Construction first on the parametrization routes (graph-control first use, wave 3): each route's first task leads the
 * Edit panel and stays there while the curve is selected; the plan's Acceptance line is checked on the real graph.
 */
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {allGraphFactories as graphFactories} from '../../allGraphFactories';
import BaseGraph, {BaseGraphState} from '../../base/BaseGraph';
import {appStorage} from '../../../storage/appStorage';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../../base/realGraphTestHarness';
import {t} from '../../../localization';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => appStorage.clear());
afterEach(() => vi.restoreAllMocks());

interface Pt {X(): number; Y(): number}
type Run = BaseGraph<BaseGraphState> & {
    editing: {select(curve: unknown): void};
    jxgCurves: Array<{getCurve(): {getPoints(): Pt[]}}>;
    sampleMarkers?: Pt[];
    sampleJxgPoints?: Pt[];
};
type Key = 'spline-parameterization' | 'weighted-parameterization' | 'uniform-parameterization';

const mount = (key: Key) => mountGraph(graphFactories[key]()).graph as Run;
const inEdit = (text: string) => screen.queryAllByText(text).filter(element => element.closest('#inspector-edit'));
const select = (graph: Run) => act(() => graph.editing.select(graph.jxgCurves[0]));
const slider = (name: string) => screen.getByRole('slider', {name});
const setSlider = (name: string, value: string) => act(() => { fireEvent.change(slider(name), {target: {value}}); });
const markers = (graph: Run) => (graph.sampleMarkers ?? graph.sampleJxgPoints ?? []).map(p => [p.X(), p.Y()]);
const gaps = (points: number[][]) => points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));

/** The spline, weighted and uniform routes declare the workspace (task 08 lane L21): their first task is board pucks, not an Edit group. */
const pucked: Record<Key, string[]> = {
    'spline-parameterization': ['param-alpha', 'param-count'],
    'weighted-parameterization': ['param-alpha', 'param-count'],
    'uniform-parameterization': ['param-mode', 'param-count'],
};
describe.each(Object.keys(pucked) as (keyof typeof pucked)[])('%s first task as pucks', key => {
    test('the first task is on the puck strip and absent from Edit, with and without a selected curve', async () => {
        const graph = mount(key);
        const check = () => {
            const strip = document.querySelector('.puck-strip') as HTMLElement;
            for (const puck of pucked[key]) expect(strip.querySelector(`[data-puck-key="${puck}"]`), puck).not.toBeNull();
            expect(inEdit(t('number_of_points'))).toEqual([]);
            expect(screen.queryAllByRole('combobox', {name: t('choose_parametrization')})).toEqual([]);
            expect(inEdit(t('graph_commands'))).toEqual([]);
        };
        await waitFor(() => expect(document.querySelector('.puck-strip [data-puck-key]')).not.toBeNull());
        check();
        select(graph);
        check();
    });
});

describe('route acceptance', () => {
    test.each(['spline-parameterization', 'weighted-parameterization'] as const)('%s: two alpha values change the marker spacing, not the marker count', key => {
        const graph = mount(key);
        // The weighted route owns α as a board puck (arbiter key `param-alpha`); the spline route does the same.
        const setAlpha = (value: number) => act(() => { graph.parameters!.write('param-alpha', value, 'learner'); });
        setAlpha(0.3);
        const low = markers(graph);
        setAlpha(0.7);
        const high = markers(graph);
        expect(low.length).toBeGreaterThan(0);
        expect(high.length).toBe(low.length);
        const a = gaps(low), b = gaps(high);
        expect(a.some((g, i) => Math.abs(g - b[i]) > 0.05)).toBe(true);
    });

    test('uniform: switching methods keeps the curve and marker count while the spacing follows the method', () => {
        const graph = mount('uniform-parameterization');
        const curve = () => graph.jxgCurves[0].getCurve().getPoints().map(p => [p.X(), p.Y()]);
        // The method is a board puck (arbiter key `param-mode`); α stays a slider in Orodja.
        const setMethod = (value: string) => act(() => { graph.parameters!.write('param-mode', value, 'learner'); });
        const alpha = () => screen.queryByRole('slider', {name: t('parameter_alpha')});
        expect(alpha()).not.toBeNull();
        setSlider(t('parameter_alpha'), '0.2');
        const weightedCurve = curve(), weighted = markers(graph);
        setMethod('uniform');
        expect(alpha()).toBeNull();
        const uniform = markers(graph);
        expect(curve()).toEqual(weightedCurve);
        expect(uniform.length).toBe(weighted.length);
        expect(gaps(weighted).some((g, i) => Math.abs(g - gaps(uniform)[i]) > 0.05)).toBe(true);
        // Uniform arc-length spacing: the gaps between neighbouring markers are nearly equal.
        const ug = gaps(uniform);
        expect(Math.max(...ug) / Math.min(...ug)).toBeLessThan(1.25);
        setMethod('alpha');
        expect(alpha()).not.toBeNull();
        expect(markers(graph).length).toBe(weighted.length);
    });
});
