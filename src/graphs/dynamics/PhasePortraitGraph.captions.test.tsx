import {act} from '@testing-library/react';
import {appStorage} from '../../storage/appStorage';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT, waitForPucks} from '../base/realGraphTestHarness';
import {PhasePortraitGraph} from './PhasePortraitGraph';
import {runAs} from '../base/writes/writeSource';

vi.mock('../../mathjax/loadMathJax', () => ({typesetMath: () => Promise.resolve(), loadMathJax: () => Promise.resolve({})}));

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);
beforeEach(() => appStorage.clear());
afterEach(() => vi.restoreAllMocks());

type Evented = {triggerEventHandlers(names: string[], args: unknown[]): void};

const CONFIGURATIONS: ReadonlyArray<ReadonlyArray<{X: number; Y: number}>> = [
    [{X: 1, Y: 1}, {X: -1, Y: 1}],
    [{X: 0, Y: 0}, {X: 1, Y: 0}, {X: 0, Y: 1}],
    [{X: 3, Y: -2}, {X: -3, Y: 2}, {X: 2, Y: 2}, {X: -2, Y: -2}],
];

test('after a drag and its release, every seed caption offset equals the freshly computed one', async () => {
    const graph = mountGraph(new PhasePortraitGraph()).graph as PhasePortraitGraph;
    await waitForPucks('phase-time');
    for (const seeds of CONFIGURATIONS) {
        act(() => { runAs('learner', () => graph.setState({seeds})); });
        const handle = graph.seedHandle(0)!;
        // Pointer down on a seed, then moves: the offsets stay as they were resolved.
        const before = seeds.map((_, i) => graph.storedCaptionOffset(i));
        act(() => { (handle as unknown as Evented).triggerEventHandlers(['down'], []); });
        handle.board.mode = handle.board.BOARD_MODE_DRAG; // as JSXGraph sets it while a point is dragged
        act(() => { runAs('learner', () => graph.setState({seeds: seeds.map((seed, i) => (i === 0 ? {X: seed.X + 1, Y: seed.Y - 1} : seed))})); });
        seeds.forEach((_, i) => expect(graph.storedCaptionOffset(i)).toBe(before[i]));
        // Release: resolved once for the final positions.
        handle.board.mode = handle.board.BOARD_MODE_NONE;
        act(() => { (handle.board as unknown as Evented).triggerEventHandlers(['up'], []); });
        seeds.forEach((_, i) => expect(graph.storedCaptionOffset(i)).toEqual(graph.seedCaptionOffset(i, graph.seedHandle(i)!)));
    }
});

test('a hold whose release never came (a cancelled touch) ends at the next update outside drag mode', async () => {
    const graph = mountGraph(new PhasePortraitGraph()).graph as PhasePortraitGraph;
    await waitForPucks('phase-time');
    const seeds = CONFIGURATIONS[2];
    act(() => { runAs('learner', () => graph.setState({seeds})); });
    const handle = graph.seedHandle(0)!;
    act(() => { (handle as unknown as Evented).triggerEventHandlers(['down'], []); });
    handle.board.mode = handle.board.BOARD_MODE_NONE; // no "up" arrives
    const moved = seeds.map((seed, i) => (i === 0 ? {X: -seed.X, Y: -seed.Y} : seed));
    act(() => { runAs('learner', () => graph.setState({seeds: moved})); });
    moved.forEach((_, i) => expect(graph.storedCaptionOffset(i)).toEqual(graph.seedCaptionOffset(i, graph.seedHandle(i)!)));
});
