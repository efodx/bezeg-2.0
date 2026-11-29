import {declaredReading} from '../base/declare/declaredReading.testutil';
import {act} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {ComplexMultiplicationGraph, type ComplexMultiplicationIds} from './ComplexMultiplicationGraph';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../base/realGraphTestHarness';
import {checkDeclaration, type GraphDeclaration} from '../base/declare/graphDeclaration';
import {runAs} from '../base/writes/writeSource';
import {renderMessage, setLanguage} from '../../localization';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));

type Mult = {setExample(id: string): void; setOperand(which: 'z' | 'w', re: number, im: number): void;
    setProductVisible(v: boolean): void; setAnglesVisible(v: boolean): void};

function setup(example: string, change: (graph: Mult) => void = () => undefined) {
    const graph = new ComplexMultiplicationGraph();
    const {view} = mountGraph(graph);
    act(() => runAs('learner', () => { const g = graph as unknown as Mult; g.setExample(example); change(g); }));
    return {graph, view, declaration: () => graph.getDeclaration() as GraphDeclaration<ComplexMultiplicationIds>};
}

/** The text of one readout row of the inspector (label then value), which the declared rows must equal. */
const rowText = (graph: ComplexMultiplicationGraph, id: string) => { const reading = declaredReading(graph); return reading.has(id) ? `${reading.name(id)}${reading.value(id)}` : 'missing'; };

const states: {name: string; example: string; change?: (g: Mult) => void; params: string[]; legend: string[]; status: string[]; row: string; value: string}[] = [
    {name: 'default, product hidden', example: 'rotation-i', params: ['complex-w-modulus', 'complex-w-argument'], legend: ['z', 'w'], status: ['hidden'],
        row: 'product', value: 'Zmnožek zwskrito'},
    {name: 'product shown', example: 'rotation-i', change: g => g.setProductVisible(true), params: ['complex-w-modulus', 'complex-w-argument'], legend: ['z', 'w', 'product'],
        status: ['not-reduced'], row: 'product', value: 'Zmnožek zw−1 + i'},
    {name: 'product and arcs shown', example: 'rotation-i', change: g => { g.setProductVisible(true); g.setAnglesVisible(true); }, params: ['complex-w-modulus', 'complex-w-argument'],
        legend: ['z', 'w', 'product', 'arcs'], status: ['not-reduced'], row: 'product-argument', value: 'Argument arg zw3π/4 ≈ 2,356'},
    {name: 'w at the origin, no argument puck', example: 'zero', params: ['complex-w-modulus'], legend: ['z'], status: ['hidden', 'w-zero'],
        row: 'w-argument', value: 'Argument arg wni definiran'},
    {name: 'product at the origin is not drawn', example: 'zero', change: g => g.setProductVisible(true), params: ['complex-w-modulus'], legend: ['z'],
        status: ['w-zero', 'product-zero'], row: 'product', value: 'Zmnožek zw0'},
];

describe('Complex multiplication declaration', () => {
    for (const {name, example, change, params, legend, status, row, value} of states) {
        test(`${name}: consistent, the pucks, the legend, the status and a row`, () => {
            const {graph, declaration, view} = setup(example, change);
            const current = declaration();
            expect(checkDeclaration(current)).toEqual([]);
            expect((current.parameters ?? []).map(entry => entry.key)).toEqual(params);
            for (const entry of current.parameters ?? []) expect(graph.parameters!.keys()).toContain(entry.key);
            // the polar keys are coupled through w, so a lesson step must not glide them one at a time
            for (const entry of current.parameters ?? []) expect(entry.kind === 'range' ? entry.morph : undefined, entry.key).toBe(false);
            expect((current.actions ?? []).map(action => action.id)).toEqual(['product', 'arcs']);
            for (const action of current.actions ?? []) expect(renderMessage(action.label).length).toBeLessThanOrEqual(16);
            for (const entry of current.parameters ?? []) expect(renderMessage(entry.label).length).toBeLessThanOrEqual(16);
            expect((current.legend ?? []).map(entry => entry.id).sort()).toEqual([...legend].sort());
            const drawn = (current.legend ?? []).filter(entry => graph.drawnObject(entry.object)?.visible).map(entry => entry.id);
            expect(drawn.sort()).toEqual([...legend].sort());
            expect((current.status ?? []).map(line => line.id)).toEqual(status);
            expect(rowText(graph, row)).toBe(value);
            expect(current.marks!.must!.length).toBeGreaterThan(0);
            view.unmount();
        });
    }

    test('the marks are the origin, z, w and the product only while it is shown', () => {
        const {declaration, view} = setup('rotation-i');
        expect(declaration().marks!.must).toEqual([{kind: 'point', x: 0, y: 0}, {kind: 'point', x: 1, y: 1}, {kind: 'point', x: 0, y: 1}]);
        view.unmount();
        const shown = setup('rotation-i', g => g.setProductVisible(true));
        expect(shown.declaration().marks!.must).toEqual([{kind: 'point', x: 0, y: 0}, {kind: 'point', x: 1, y: 1}, {kind: 'point', x: 0, y: 1}, {kind: 'point', x: -1, y: 1}]);
        shown.view.unmount();
    });

    test('the follow box is the default square, and a square again when the product leaves it', () => {
        const {declaration, view} = setup('rotation-i');
        expect(declaration().followView).toEqual([-4.5, 4.5, 4.5, -4.5]);
        view.unmount();
        // (2 + 2i)(2 + 2i) = 8i: the box grows to |8| + 0.6 on every side, so the axes keep equal scales
        const wide = setup('rotation-i', g => { g.setOperand('z', 2, 2); g.setOperand('w', 2, 2); g.setProductVisible(true); });
        expect(wide.declaration().followView).toEqual([-8.6, 8.6, 8.6, -8.6]);
        act(() => runAs('learner', () => (wide.graph as unknown as Mult).setProductVisible(false)));
        expect(wide.declaration().followView).toEqual([-4.5, 4.5, 4.5, -4.5]);
        wide.view.unmount();
    });

    test('the switch pucks report the state and flip it as the learner', () => {
        const {graph, declaration, view} = setup('rotation-i');
        const pressed = (id: string) => declaration().actions!.find(action => action.id === id)!.pressed;
        expect([pressed('product'), pressed('arcs')]).toEqual([false, false]);
        act(() => graph.performAction('product'));
        act(() => graph.performAction('arcs'));
        expect([pressed('product'), pressed('arcs')]).toEqual([true, true]);
        act(() => graph.performAction('product'));
        expect([pressed('product'), pressed('arcs')]).toEqual([false, true]);
        expect(() => graph.performAction('nothing')).toThrow();
        view.unmount();
    });

    test('the modulus and the argument of w are bound, written as the learner and refused out of range', () => {
        const {graph, view} = setup('rotation-i');
        expect([...graph.parameters!.keys()].filter(key => key !== 'view')).toEqual(['complex-w-modulus', 'complex-w-argument']);
        act(() => { graph.parameters!.write('complex-w-modulus', 1.5, 'learner'); });
        expect(graph.parameters!.read('complex-w-modulus')).toBe(1.5);
        const kept = graph.state;
        expect(graph.parameters!.write('complex-w-modulus', 3, 'learner').status).not.toBe('applied');
        expect(graph.state).toBe(kept);
        view.unmount();
    });
});
