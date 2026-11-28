import {act} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import {BernsteinGraph, type BernsteinIds} from './BernsteinGraph';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../base/realGraphTestHarness';
import {checkDeclaration, type GraphDeclaration} from '../base/declare/graphDeclaration';
import {renderMessage, setLanguage} from '../../localization';
import {basisCurveColor, basisCurveDash} from '../styles/GraphPalette';
import {runAs} from '../base/writes/writeSource';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));

/** The stacked-area switch is not declared, so the test flips it through the lesson action a lesson step uses. */
class Probe extends BernsteinGraph {
    stack(visible: boolean) { this.applyLessonAction({kind: 'bernstein-stacked-area', visible}); }
}

function setup(degree: number, stacked: boolean) {
    const graph = new Probe();
    const {view} = mountGraph(graph);
    act(() => {
        runAs('learner', () => {
            graph.parameters!.write('bernstein-degree', degree, 'learner');
            graph.stack(stacked);
        });
    });
    return {graph, view, declaration: () => graph.getDeclaration() as GraphDeclaration<BernsteinIds>};
}

describe('Bernstein declaration', () => {
    for (const [degree, stacked] of [[0, false], [1, false], [2, false], [3, true], [4, false], [5, true]] as const) {
        test(`degree ${degree}, ${stacked ? 'stacked areas' : 'lines'}: consistent, bound and one drawn legend entry per function`, () => {
            const {graph, declaration} = setup(degree, stacked);
            const current = declaration();

            expect(checkDeclaration(current)).toEqual([]);
            for (const parameter of current.parameters ?? []) expect(graph.parameters!.keys()).toContain(parameter.key);
            expect(graph.parameters!.read('bernstein-degree')).toBe(degree);
            expect(current.parameters).toMatchObject([{key: 'bernstein-degree', kind: 'count', symbol: 'n', placement: 'board', min: 0, max: 5}]);

            // the graph shows no values, so it declares no readouts, notes or actions
            expect(current.readouts ?? []).toEqual([]);
            expect(current.notes ?? []).toEqual([]);
            expect(current.actions ?? []).toEqual([]);

            // one entry B_{i,n} per function, resolving to its drawn curve or region in the palette colour of its index
            expect((current.legend ?? []).map(entry => renderMessage(entry.label))).toEqual(Array.from({length: degree + 1}, (_, i) => `B${i},${degree}`));
            (current.legend ?? []).forEach((entry, i) => {
                expect(entry.kind, entry.id).toBe(stacked ? 'area' : basisCurveDash(i) === 0 ? 'line' : 'dashed');
                expect(graph.drawnObject(entry.object), entry.id).toEqual({color: basisCurveColor(i), visible: true});
            });

            // the unit square is kept clear of the cards and the view follows its padded box
            expect(current.marks?.must).toEqual([{kind: 'box', left: 0, top: 1, right: 1, bottom: 0}]);
            expect(current.followView).toEqual([-0.1, 1.2, 1.1, -0.1]);
        });
    }

    test('a degree outside 0 to 5 is refused and leaves the scene unchanged', () => {
        const {graph, declaration} = setup(2, false);
        for (const value of [-1, 6, 1.5, Number.NaN]) {
            const result = graph.parameters!.write('bernstein-degree', value, 'learner');
            expect(result.status, String(value)).toBe('refused-domain');
        }
        expect(graph.parameters!.read('bernstein-degree')).toBe(2);
        expect(declaration().legend).toHaveLength(3);
    });

    test('the stacked switch is not declared (it stays in Orodja) and no action exists', () => {
        const {graph} = setup(2, false);
        expect(() => graph.performAction('stacked')).toThrow();
    });
});
