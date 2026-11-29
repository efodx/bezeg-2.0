/** How fine a phone range row's drag is (spec phone-graph-workspace, "Fine enough"). Pure: no React, no DOM. */

/** Window margin the mapping subtracts (16 px each side). */
export const WINDOW_MARGIN = 32;
/** The span maps to at least this many track widths. */
export const TRACK_FACTOR = 2.5;

/** Pixels the whole span maps to: 2.5 times the track or the window less margins, whichever is larger. */
export function mappedWidth(trackWidth: number, windowWidth: number): number {
    return Math.max(TRACK_FACTOR * trackWidth, windowWidth - WINDOW_MARGIN, 1);
}

/** The change of value for a horizontal drag of `dx` pixels: `dx / mappedWidth * span`. */
export function dragDelta(dx: number, span: number, trackWidth: number, windowWidth: number): number {
    return dx / mappedWidth(trackWidth, windowWidth) * span;
}
