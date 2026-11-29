import {act, cleanup, render} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, test, vi} from 'vitest';
import type CoonsPatchGraph from '../../graphs/patches/CoonsPatchGraph';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from '../../graphs/base/realGraphTestHarness';
import {createGraph} from '../../graphs/base/createTestGraph';
import type {GraphDeclaration} from '../../graphs/base/declare/graphDeclaration';
import {setLanguage} from '../../localization';
import {buildCardSpecs, READOUTS_ID, type PresentedGraph} from './cardSpecs';

vi.mock('../../mathjax/loadMathJax', () => ({typesetMath: () => Promise.resolve(), loadMathJax: () => Promise.resolve({})}));
vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => setLanguage('sl'));
afterEach(cleanup);

// The Coons graph declares its corner status as status lines; the Odčitki card presents them at the top.
function readoutsCard(graph: CoonsPatchGraph): HTMLElement {
    const declaration = graph.getDeclaration() as GraphDeclaration;
    const spec = buildCardSpecs(graph as unknown as PresentedGraph, declaration, []).find(card => card.id === READOUTS_ID)!;
    expect(spec).toBeDefined();
    return render(<div>{spec.body}</div>).container;
}

describe('the Odčitki card presents the declared status', () => {
    test('corners met: the success line sits above the readout rows', () => {
        const graph = createGraph('patch-coons') as unknown as CoonsPatchGraph;
        mountGraph(graph as never);
        const card = readoutsCard(graph);
        const line = card.querySelector<HTMLElement>('[data-status-line="corners"]')!;
        expect(line.textContent).toContain('Vse štiri robne krivulje se stikajo v vogalih.');
        expect(line.dataset.tone).toBe('success');
        expect(card.querySelector('.ws-warning, .is-warning')).toBeNull();
        const children = [...card.querySelector('.ws-readouts')!.children];
        expect(children[0].matches('[data-card-status]')).toBe(true);
        expect(card.querySelector('[data-card-readout="centre"]')).not.toBeNull();
    });

    test('a moved corner shows the mismatch warning and that the patch does not interpolate', () => {
        const graph = createGraph('patch-coons') as unknown as CoonsPatchGraph;
        mountGraph(graph as never);
        act(() => {
            graph.setLinkedCorners(false);
            graph.selectBoundaryPoint('d0', 0);
            graph.setSelectedCoordinates([-0.5, 0.5, 0.9]);
        });
        const card = readoutsCard(graph);
        const lines = [...card.querySelectorAll<HTMLElement>('.ws-status-line.is-warning')];
        expect(lines.length).toBeGreaterThanOrEqual(2);
        expect(lines[0].textContent).toMatch(/^!?Vogal \(u, v\) = .*: krajišči sta narazen za /);
        expect(card.textContent).toContain('Coonsova ploskev S ne interpolira');
        expect(card.querySelector('[data-status-line="corners"]')).toBeNull();
    });
});
