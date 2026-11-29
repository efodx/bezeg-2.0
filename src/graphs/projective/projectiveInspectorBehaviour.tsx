/**
 * Test-only (never imported by app code): the status region and inspector-selection behaviour the three projective graphs
 * with a selectable handle (cross ratio, Pascal, pole and polar) share. One call registers one test on one mount:
 *
 *   inspector      (first, while nothing is selected) pressing the "Izberi" button of `selectLabel` moves keyboard focus to the board container;
 *   arrow step     the separate `[data-projective-live]` nudge region does not yet hold `notYet`, and after each step
 *                  (select, press the key, wait out the readout settle time) it matches the step's `text`;
 *
 * Which lines are status, which handle moves and what is announced are the graph's; they are the spec.
 */
import {act, fireEvent, screen} from '@testing-library/react';
import {expect, test, vi} from 'vitest';
import {READOUT_SETTLE_MS} from '../base/controls/LiveReadout';

export interface ProjectiveInspectorSpec<G> {
    /** The board container that receives the keys. */
    container: (graph: G) => HTMLElement;
    /** A pattern the nudge region must not hold before any step. */
    notYet: RegExp;
    /** Each step selects a handle, presses one arrow key and expects the nudge text to match. */
    steps: ReadonlyArray<{select: (graph: G) => void; key: string; text: RegExp}>;
    /** Accessible name of the inspector's select button, and graph-specific assertions after pressing it. */
    selectLabel: string;
    afterSelect?: (graph: G) => void;
}

export function projectiveInspectorBehaviour<G>(name: string, mount: () => G, spec: ProjectiveInspectorSpec<G>): void {
    test(`${name}: an arrow step announces just the position, and selecting from the inspector focuses the board`, () => {
        const graph = mount();
        const button = screen.getByRole('button', {name: spec.selectLabel});
        button.focus();
        act(() => { fireEvent.click(button); });
        expect(document.activeElement).toBe(spec.container(graph));
        spec.afterSelect?.(graph);
        const nudge = () => document.querySelector('[data-projective-live]')!.textContent ?? '';
        expect(nudge()).not.toMatch(spec.notYet);
        vi.useFakeTimers();
        try {
            for (const step of spec.steps) {
                act(() => { step.select(graph); });
                act(() => { fireEvent.keyDown(spec.container(graph), {key: step.key}); });
                act(() => { vi.advanceTimersByTime(READOUT_SETTLE_MS + 50); });
                expect(nudge()).toMatch(step.text);
            }
        } finally { vi.useRealTimers(); }
    });
}
