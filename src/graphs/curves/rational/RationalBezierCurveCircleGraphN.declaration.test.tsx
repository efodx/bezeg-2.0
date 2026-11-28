import {act} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import CircleGraph from './RationalBezierCurveCircleGraphN';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../../base/realGraphTestHarness';
import {checkDeclaration, type GraphDeclaration} from '../../base/declare/graphDeclaration';
import type {ParameterBinding} from '../../base/writes/parameterArbiter';
import {runAs} from '../../base/writes/writeSource';
import {setLanguage} from '../../../localization';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));

type Probe = {drawnObject(id: string): {color: string; visible: boolean} | undefined; parameterBindings(): Readonly<Record<string, ParameterBinding>>};

const mount = () => {
    const graph = new CircleGraph();
    mountGraph(graph);
    return {graph, probe: graph as unknown as Probe, pieces: () => (graph as unknown as {jxgCurves: unknown[]}).jxgCurves.length};
};
const declared = (graph: CircleGraph) => graph.getDeclaration() as GraphDeclaration;
const setN = (probe: Probe, value: number) => act(() => runAs('learner', () => probe.parameterBindings()['circle-pieces'].apply(value)));

describe('The circle declares through the rational curve workspace', () => {
    test('the declaration is consistent; the legend is two entries however many pieces there are', () => {
        const {graph, probe} = mount();
        const declaration = declared(graph);
        expect(checkDeclaration(declaration)).toEqual([]);
        expect(declaration.legend?.map(entry => entry.id)).toEqual(['pieces', 'control-points']);
        for (const entry of declaration.legend ?? []) expect(probe.drawnObject(entry.object), entry.id).toBeDefined();
        setN(probe, 12);
        expect(declared(graph).legend?.map(entry => entry.id)).toEqual(['pieces', 'control-points']);
    });

    test('the number of pieces is a count puck from 3 to 12 and Orodja has no construction group', () => {
        const {graph} = mount();
        expect(declared(graph).parameters).toEqual([expect.objectContaining({key: 'circle-pieces', kind: 'count', placement: 'board', symbol: 'n', min: 3, max: 12})]);
        expect(graph.getGraphCommands()).toEqual([]);
    });

    test('the puck builds the pieces and refuses a count outside 3..12 or not whole', () => {
        const {probe, pieces} = mount();
        const binding = probe.parameterBindings()['circle-pieces'];
        expect(binding.read()).toBe(3);
        setN(probe, 7);
        expect(pieces()).toBe(7);
        expect(binding.read()).toBe(7);
        expect(() => binding.apply(2)).toThrow('Število lokov mora biti celo število od 3 do 12.');
        expect(() => binding.apply(13)).toThrow();
        expect(() => binding.apply(4.5)).toThrow();
        expect(pieces()).toBe(7);
    });

    test('the view follows a box around the control points, which is a square for a circle', () => {
        const {graph, probe} = mount();
        const reach = (n: number) => {
            setN(probe, n);
            const box = declared(graph).followView!;
            return {width: box[2] - box[0], height: box[1] - box[3], box};
        };
        // Three pieces: middle points at distance 6 (x to +-5.196, y from -3 up to 6); twelve: about 3.106.
        const three = reach(3);
        expect(three.box[0]).toBeLessThan(-5.196);
        expect(three.box[2]).toBeGreaterThan(5.196);
        expect(three.box[3]).toBeLessThan(-3);
        expect(three.box[1]).toBeGreaterThan(6);
        const twelve = reach(12);
        expect(twelve.width).toBeLessThan(three.width);
        expect(twelve.box[2]).toBeGreaterThan(3.1);
    });
});
