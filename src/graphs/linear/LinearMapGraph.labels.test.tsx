import {beforeAll, expect, test, vi} from 'vitest';
import {LinearMapGraph} from './LinearMapGraph';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../base/realGraphTestHarness';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);

type Point = {name?: string; label?: {evalVisProp(key: string): unknown}};

function labelOf(graph: LinearMapGraph, name: string): NonNullable<Point['label']> {
    const board = (graph as unknown as {board: {objectsList: Point[]}}).board;
    const point = board.objectsList.find(object => object.name === name);
    expect(point?.label, `a point named ${name} with a label`).toBeDefined();
    return point!.label!;
}

test('the labels of O and e1 stand above the x axis, off the row of its tick numbers', () => {
    const graph = new LinearMapGraph();
    mountGraph(graph);
    for (const name of ['$$O$$', '$$e_1$$']) {
        const label = labelOf(graph, name);
        expect(label.evalVisProp('anchory'), name).toBe('bottom');
        expect((label.evalVisProp('offset') as number[])[1], name).toBeGreaterThan(0);
    }
});
