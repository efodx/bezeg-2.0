import {act} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import RationalElevationGraph from './RationalElevationGraph';
import {UndeclaredRationalElevationGraph} from '../../undeclaredStandIns.testutil';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../../base/realGraphTestHarness';
import {checkDeclaration, type GraphDeclaration} from '../../base/declare/graphDeclaration';
import {setLanguage} from '../../../localization';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));

type Probe = {
    drawnObject(id: string): {color: string; visible: boolean} | undefined;
    performAction(id: string): void;
};

const mount = () => {
    const graph = new RationalElevationGraph();
    mountGraph(graph);
    return {graph, probe: graph as unknown as Probe};
};
const declared = (graph: RationalElevationGraph) => graph.getDeclaration() as GraphDeclaration;
const actions = (graph: RationalElevationGraph) => new Map((declared(graph).actions ?? []).map(action => [action.id as string, action]));

/** Task 08 lane L57: the rational elevation route opts in to the rational curve workspace. */
describe('Rational elevation declares through the rational curve workspace', () => {
    test('the declaration is consistent and every legend entry resolves to a drawn object', () => {
        const {graph, probe} = mount();
        const declaration = declared(graph);
        expect(checkDeclaration(declaration)).toEqual([]);
        expect(declaration.legend?.map(entry => entry.id)).toEqual(['curve-0', 'control-points-0']);
        for (const entry of declaration.legend ?? []) expect(probe.drawnObject(entry.object), entry.id).toBeDefined();
    });

    test('no lesson step asks for a value, so there is no parameter puck; the display switches follow the rational base', () => {
        const {graph} = mount();
        expect(declared(graph).parameters ?? []).toEqual([]);
        expect(actions(graph).get('control-polygon-0')).toMatchObject({placement: 'board', puck: true});
        expect(actions(graph).get('weights-0')).toMatchObject({placement: 'tools', section: 'display'});
    });

    test('one elevation adds a control point to the marks, the box still follows the curve', () => {
        const {graph} = mount();
        expect(declared(graph).marks?.must).toHaveLength(4);
        const box = declared(graph).followView!;
        // Control points span [-4, 4] x [-3, 3]; the box has room around them and more above for the weight labels.
        expect(box[0]).toBeLessThan(-4);
        expect(box[2]).toBeGreaterThan(4);
        expect(box[3]).toBeLessThan(-3);
        expect(box[1]).toBeGreaterThan(3 + (3 - box[3]) / 10);
        act(() => graph.elevate());
        expect(declared(graph).marks?.must).toHaveLength(5);
        expect(declared(graph).followView).toBeDefined();
        expect(checkDeclaration(declared(graph))).toEqual([]);
    });

    test('the stand-in that has not opted in stays undeclared', () => {
        const graph = new UndeclaredRationalElevationGraph();
        mountGraph(graph);
        expect(graph.getDeclaration()).toBeUndefined();
    });
});
