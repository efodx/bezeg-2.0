// Declaration text of the circle (n rational pieces) graph: its compact legend entry and the refusal of the piece-count puck. `en` must have exactly `sl`'s keys.
const sl = {
    "circle_pieces_legend": "Kosi kroga",
    "circle_pieces_refused": "Število lokov mora biti celo število od {value0} do {value1}.",
} as const;

export const circle = {
    sl,
    en: {
        "circle_pieces_legend": "Pieces of the circle",
        "circle_pieces_refused": "The number of arcs must be an integer from {value0} to {value1}.",
    } satisfies Record<keyof typeof sl, string>,
};
