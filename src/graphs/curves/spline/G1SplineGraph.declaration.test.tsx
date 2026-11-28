import {act, within} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import G1SplineGraph from './G1SplineGraph';
import type {LessonAction} from '../../../learning/model';
import {installBoardShims, mountGraph, openTools, REAL_GRAPH_TEST_TIMEOUT, waitUntil} from '../../base/realGraphTestHarness';
import {checkDeclaration, type GraphDeclaration} from '../../base/declare/graphDeclaration';
import {setLanguage, t} from '../../../localization';
import {runAs} from '../../base/writes/writeSource';
import type {BezierSpline} from '../../../bezeg/impl/curve/bezier-spline';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));

/** Exposes the protected lesson replacement the way a lesson scene reaches it. */
class ReplacingGraph extends G1SplineGraph {
    act(action: LessonAction): void { this.applyLessonAction(action); }
    replaceCurve(points: [number, number][]): void {
        this.runLessonReplacement({
            importData: () => this.importPresetData([['JSXQuadraticG1SplineCurve', {points, state: {showingJxgPoints: true, showingControlPolygon: false, showingConvexHull: false}}]]),
            afterImport: () => undefined, state: () => ({...this.getInitialState(), ...this.lessonDefaultState()}), transientState: undefined,
        });
    }
}

type Probe = {performAction(id: string): void; drawnObject(id: string): {color: string; visible: boolean} | undefined};

function setup() {
    const graph = new ReplacingGraph();
    const {view} = mountGraph(graph);
    return {graph, view, declaration: () => graph.getDeclaration() as GraphDeclaration};
}

const four: [number, number][] = [[-4, -1], [-2, 2], [0, 0], [4, -1]];
const five: [number, number][] = [[-2.5, 1], [-4, -1.5], [-2.5, -2.5], [0, -1], [3, 1]];
const far: [number, number][] = [[-30, -2], [-20, 20], [0, -20], [10, 20], [30, -1]];

const joinsOf = (graph: G1SplineGraph) => (graph.getFirstCurve() as BezierSpline).getNonFreePoints().map(point => ({kind: 'point', x: point.X(), y: point.Y()}));

describe('spline-g1 declares through BaseSplineCurveGraph', () => {
    for (const [name, points] of [['four points (the lesson spline)', four], ['five points (the default)', five]] as const) {
        test(`${name}: consistent, the legend resolves, marks hold the free points, the computed junctions and every piece`, () => {
            const {graph, declaration, view} = setup();
            act(() => runAs('lesson', () => graph.replaceCurve([...points])));
            const current = declaration();
            expect(checkDeclaration(current)).toEqual([]);
            expect(current.legend?.map(entry => entry.id)).toEqual(['curve-0', 'control-points-0']);
            for (const entry of current.legend ?? []) expect((graph as unknown as Probe).drawnObject(entry.object), entry.id).toBeDefined();

            const must = current.marks!.must;
            for (const [x, y] of points) expect(must, `free point ${x},${y}`).toContainEqual({kind: 'point', x, y});
            const derived = joinsOf(graph);
            expect(derived.length).toBeGreaterThan(0);
            for (const point of derived) expect(must, 'derived point').toContainEqual(point);

            const polyline = current.marks!.nice![0];
            expect(polyline.kind).toBe('polyline');
            if (polyline.kind === 'polyline') {
                expect(polyline.points[0]).toEqual(points[0]);
                expect(polyline.points[polyline.points.length - 1]).toEqual(points[points.length - 1]);
            }
            view.unmount();
        });
    }

    test('a changed b moves the computed point, and its mark follows', () => {
        const {graph, declaration, view} = setup();
        act(() => runAs('lesson', () => graph.replaceCurve([...four])));
        const before = joinsOf(graph);
        act(() => runAs('lesson', () => graph.act({kind: 'spline-beta', index: 0, value: 0.25})));
        const after = joinsOf(graph);
        expect(after).not.toEqual(before);
        for (const point of after) expect(declaration().marks!.must).toContainEqual(point);
        view.unmount();
    });

    test('followView is a box around the free points and the computed junctions, so the spline fills the card-free strip', () => {
        const {graph, declaration, view} = setup();
        act(() => runAs('lesson', () => graph.replaceCurve([...four])));
        const [left, top, right, bottom] = declaration().followView!;
        for (const [x, y] of four) {
            expect(x).toBeGreaterThan(left);
            expect(x).toBeLessThan(right);
            expect(y).toBeGreaterThan(bottom);
            expect(y).toBeLessThan(top);
        }
        act(() => runAs('lesson', () => graph.replaceCurve([...far])));
        const moved = declaration().followView!;
        expect(moved[0]).toBeLessThan(-30);
        expect(moved[2]).toBeGreaterThan(30);
        expect(moved[1]).toBeGreaterThan(20);
        view.unmount();
    });

    test('the control polygon and convex hull are board pucks that flip `pressed`; labels and points stay in Orodja', () => {
        const {graph, declaration, view} = setup();
        const probe = graph as unknown as Probe;
        const actions = () => new Map((declaration().actions ?? []).map(action => [action.id as string, action]));
        expect([...actions().keys()]).toEqual(['point-labels', 'control-polygon-0', 'convex-hull-0', 'control-points-0', 'hide-fixed']);
        expect(actions().get('control-polygon-0')).toMatchObject({placement: 'board', puck: true});
        expect(actions().get('convex-hull-0')).toMatchObject({placement: 'board', puck: true});
        expect(actions().get('control-points-0')).toMatchObject({placement: 'tools', section: 'display'});
        expect(actions().get('hide-fixed')).toMatchObject({placement: 'board', puck: true, pressed: false});
        for (const id of ['point-labels', 'control-polygon-0', 'convex-hull-0', 'control-points-0', 'hide-fixed']) {
            const was = actions().get(id)!.pressed;
            act(() => probe.performAction(id));
            expect(actions().get(id)!.pressed, id).toBe(!was);
            act(() => probe.performAction(id));
            expect(actions().get(id)!.pressed, id).toBe(was);
        }
        view.unmount();
    });

    test('the control polygon and hull are pucks and Orodja holds no second copy of them', async () => {
        const {view} = setup();
        await waitUntil(() => document.querySelector('.puck-strip [data-puck-key="control-polygon-0"]') !== null);
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        for (const key of ['control-polygon-0', 'convex-hull-0']) expect(strip.querySelector(`[data-puck-key="${key}"]`), key).not.toBeNull();
        expect(within(root).queryAllByLabelText(new RegExp(`^${t('control_polygon')}`))).toEqual([]);
        expect(within(root).queryAllByLabelText(new RegExp(`^${t('convex_hull')}`))).toEqual([]);
        expect(within(root).getAllByLabelText(new RegExp(`^${t('label_all_points')}`)).length).toBeGreaterThan(0);
        view.unmount();
    });

    test('the hide-fixed switch and b 1 are pucks and Orodja holds no copy of them; b 2 stays a slider', async () => {
        const {view} = setup();
        await waitUntil(() => document.querySelector('.puck-strip [data-puck-key="hide-fixed"]') !== null);
        await openTools();
        const root = document.querySelector('#board-card-tools') as HTMLElement;
        const strip = document.querySelector('.puck-strip') as HTMLElement;
        for (const key of ['hide-fixed', 'param-b-0']) expect(strip.querySelector(`[data-puck-key="${key}"]`), key).not.toBeNull();
        expect(strip.querySelector('[data-puck-key="param-b-1"]')).toBeNull();
        expect(within(root).queryAllByLabelText(new RegExp(`^${t('hide_fixed_points')}`))).toEqual([]);
        expect(within(root).queryAllByLabelText(new RegExp(`^${t('spline_parameter_b')} 1`))).toEqual([]);
        expect(within(root).getAllByLabelText(new RegExp(`^${t('spline_parameter_b')} 2`)).length).toBeGreaterThan(0);
        view.unmount();
    });

    test('b 1 is a declared range puck bound to the curve: a learner write moves b and the junction, a bad value is refused', () => {
        const {graph, declaration, view} = setup();
        act(() => runAs('lesson', () => graph.replaceCurve([...four])));
        expect(declaration().parameters?.map(parameter => parameter.key)).toEqual(['param-b-0']);
        expect(declaration().parameters?.[0]).toMatchObject({kind: 'range', placement: 'board', min: 0.01, max: 3});
        const before = joinsOf(graph);
        act(() => { graph.parameters!.write('param-b-0', 0.5, 'learner'); });
        expect(graph.getFirstCurve().getB(0)).toBe(0.5);
        expect(joinsOf(graph)).not.toEqual(before);
        for (const bad of [0, 3.5, Number.NaN, '1']) expect(graph.parameters!.write('param-b-0', bad, 'learner').status, String(bad)).toBe('refused-domain');
        expect(graph.getFirstCurve().getB(0)).toBe(0.5);
        view.unmount();
    });
});
