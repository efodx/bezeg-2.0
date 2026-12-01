/**
 * A lesson step (`morphStep`) is one board update batch: the restore, the view box and the scene actions inside it
 * redraw the board once, not once per board write. Walking the Taylor lesson (Next x12, Back x3, as the probe does)
 * leaves no board objects, board listeners or rendered nodes behind.
 */
import {act} from '@testing-library/react';
import {allGraphFactories as graphFactories} from '../allGraphFactories';
import {getLessonForDemonstration} from '../../learning/runtime/lessonCatalog';
import {LessonSession} from '../../learning/runtime/LessonSession';
import {GLIDE_MAX_MS} from '../../workspace/view/motion';
import {installBoardShims, mountGraph, REAL_GRAPH_TEST_TIMEOUT} from './realGraphTestHarness';
import {internals} from './realGraphScenes';

vi.setConfig({testTimeout: REAL_GRAPH_TEST_TIMEOUT});
beforeAll(installBoardShims);

type CountedBoard = JXG.Board & {eventHandlers: Record<string, unknown>; objectsList: unknown[]};

const footprint = (board: CountedBoard) => ({
    objects: board.objectsList.length,
    listeners: Object.values(board.eventHandlers).reduce((sum: number, handlers) => sum + (Array.isArray(handlers) ? handlers.length : 0), 0),
    nodes: (board.containerObj as HTMLElement).querySelectorAll('*').length,
});

test('a Taylor lesson walk redraws the board once per step and leaves no objects, listeners or nodes behind', ({onTestFinished}) => {
    vi.useFakeTimers({toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame']});
    onTestFinished(() => { vi.useRealTimers(); });
    const mounted = mountGraph(graphFactories.taylor());
    try {
        const capabilities = mounted.graph.getLessonCapabilities();
        const board = internals(mounted.graph).board as CountedBoard;
        const session = new LessonSession(getLessonForDemonstration('taylor')!, capabilities);
        // A step can leave a temporary fade-out overlay. Sample the board after it has had time to disappear.
        const settleMotion = () => {
            act(() => {
                vi.advanceTimersByTime(GLIDE_MAX_MS);
                vi.advanceTimersToNextFrame();
            });
            expect(board.containerObj.querySelector('.scene-reveal')).toBeNull();
        };
        act(() => capabilities.morphStep!(() => session.start()));
        settleMotion();
        const redraws: number[] = [];
        const renderer = vi.spyOn(board, 'updateRenderer');
        const step = (move: () => void) => {
            renderer.mockClear();
            act(() => capabilities.morphStep!(move));
            redraws.push(renderer.mock.calls.length);
            settleMotion();
        };
        // The probe's walk, twice from the first frame. JSXGraph makes some nodes on first display (a label shown in a
        // later step), so the first walk sets each position's footprint and the second must match it exactly.
        const walks: ReturnType<typeof footprint>[][] = [[], []];
        for (const walk of walks) {
            while (session.snapshot().stepIndex > 0 || session.snapshot().frameIndex > 0) step(() => session.back());
            walk.push(footprint(board));
            for (let i = 0; i < 12; i++) { step(() => session.next()); walk.push(footprint(board)); }
            for (let i = 0; i < 3; i++) { step(() => session.back()); walk.push(footprint(board)); }
        }
        expect(session.snapshot().error).toBeUndefined();
        expect(walks[1]).toEqual(walks[0]);
        // One full redraw when the batch ends; a step's own board writes no longer redraw each.
        expect(redraws.every(count => count <= 1), `redraws per step: ${redraws.join(',')}`).toBe(true);
        renderer.mockRestore();
    } finally {
        mounted.view.unmount();
    }
});
