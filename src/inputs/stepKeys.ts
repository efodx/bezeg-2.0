/** The one keymap for value steppers: an arrow is one step; Shift with an arrow, PageUp and PageDown are the big step. */
export interface StepKeyEvent {
    key: string;
    shiftKey: boolean;
}

/** How many steps the big step is when a control does not set `bigStep`. */
export const DEFAULT_BIG_STEP_COUNT = 10;

export function resolveBigStep(step: number, bigStep?: number): number {
    return bigStep !== undefined && bigStep > 0 ? bigStep : step * DEFAULT_BIG_STEP_COUNT;
}

/** A step key as a direction and a size, for controls that choose the next value themselves (`stepRange`). */
export function stepKeyMove(event: StepKeyEvent, horizontal = false): {readonly direction: 1 | -1; readonly size: 'step' | 'big'} | undefined {
    switch (event.key) {
        case "PageUp": return {direction: 1, size: 'big'};
        case "PageDown": return {direction: -1, size: 'big'};
        case "ArrowUp": return {direction: 1, size: event.shiftKey ? 'big' : 'step'};
        case "ArrowDown": return {direction: -1, size: event.shiftKey ? 'big' : 'step'};
        case "ArrowRight": return horizontal ? {direction: 1, size: event.shiftKey ? 'big' : 'step'} : undefined;
        case "ArrowLeft": return horizontal ? {direction: -1, size: event.shiftKey ? 'big' : 'step'} : undefined;
        default: return undefined;
    }
}

/**
 * The signed change a key asks for, or undefined when the key is not a step key.
 * `horizontal` also accepts Left and Right (a range input; in a text field they move the caret).
 */
export function stepKeyDelta(event: StepKeyEvent, step: number, bigStep?: number, horizontal = false): number | undefined {
    const big = resolveBigStep(step, bigStep);
    switch (event.key) {
        case "PageUp": return big;
        case "PageDown": return -big;
        case "ArrowUp": return event.shiftKey ? big : step;
        case "ArrowDown": return event.shiftKey ? -big : -step;
        case "ArrowRight": return horizontal ? (event.shiftKey ? big : step) : undefined;
        case "ArrowLeft": return horizontal ? (event.shiftKey ? -big : -step) : undefined;
        default: return undefined;
    }
}
