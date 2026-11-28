import {act} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import DecasteljauGraph2, {type DecasteljauAlternativeIds} from './DecasteljauGraph2';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../../base/realGraphTestHarness';
import {checkDeclaration, type GraphDeclaration} from '../../base/declare/graphDeclaration';
import {setLanguage} from '../../../localization';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));

const mount = () => {
    const graph = new DecasteljauGraph2();
    mountGraph(graph);
    return graph;
};
const declared = (graph: DecasteljauGraph2) => graph.getDeclaration() as GraphDeclaration<DecasteljauAlternativeIds>;
const action = (graph: DecasteljauGraph2, id: string) => declared(graph).actions!.find(candidate => candidate.id === id)!;

describe('Alternative De Casteljau declares through the curve workspace', () => {
    test('the declaration is consistent and every legend entry resolves to a drawn object', () => {
        const graph = mount();
        const declaration = declared(graph);
        expect(checkDeclaration(declaration)).toEqual([]);
        expect(declaration.legend!.map(entry => entry.id)).toEqual(['curve-0', 'control-points-0', 'helper-first', 'helper-second', 'helper-segment', 'helper-point']);
        for (const entry of declaration.legend!) {
            expect(graph.drawnObject(entry.object), entry.id).toBeDefined();
            expect(graph.drawnObject(entry.object)!.visible, entry.id).toBe(true);
        }
        // the two helper curves are drawn in different colours
        expect(graph.drawnObject('helper-first')!.color).not.toBe(graph.drawnObject('helper-second')!.color);
    });

    test('t is the puck De Casteljau has, with Play and Reset on the board; the readouts stay empty', () => {
        const graph = mount();
        expect(declared(graph).parameters).toMatchObject([{key: 'decasteljau-t', kind: 'range', symbol: 't', placement: 'board', min: 0, max: 1}]);
        expect(action(graph, 'play')).toMatchObject({placement: 'board', pressed: false});
        expect(declared(graph).readouts ?? []).toEqual([]);
        expect(graph.parameters!.keys()).toContain('decasteljau-t');
    });

    test('a learner write of t moves the parameter and Reset follows it', () => {
        const graph = mount();
        act(() => { graph.parameters!.write('decasteljau-t', 0.25, 'learner'); });
        expect(graph.state.t).toBe(0.25);
        expect(action(graph, 'reset').enabled).toBe(true);
        act(() => graph.performAction('reset'));
        expect(graph.state.t).toBe(0);
        expect(action(graph, 'reset').enabled).toBe(false);
    });

    test('Play and Pause run as the learner and the pressed state follows', () => {
        const graph = mount();
        expect(action(graph, 'play').pressed).toBe(false);
        act(() => graph.performAction('play'));
        expect(action(graph, 'play').pressed).toBe(true);
        act(() => graph.performAction('play'));
        expect(action(graph, 'play').pressed).toBe(false);
        expect(() => graph.performAction('nothing')).toThrow();
    });

    test('the view follows a box around the control points and the curve', () => {
        const graph = mount();
        const [left, top, right, bottom] = declared(graph).followView!;
        const points = graph.getFirstCurve()!.getPoints();
        for (const point of points) {
            expect(point.X()).toBeGreaterThanOrEqual(left);
            expect(point.X()).toBeLessThanOrEqual(right);
            expect(point.Y()).toBeLessThanOrEqual(top);
            expect(point.Y()).toBeGreaterThanOrEqual(bottom);
        }
        // room above for the point tags, as the subdivision graphs
        expect(top - Math.max(...points.map(point => point.Y()))).toBeGreaterThan(Math.min(...points.map(point => point.Y())) - bottom);
    });
});
