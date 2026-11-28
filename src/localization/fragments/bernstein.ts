// Declaration text of the Bernstein basis graph (ADR 0066): the bare name of the degree puck (the symbol n is typeset next to it), the legend entry B_{i,n} and the refusal of a degree outside the range. `en` must have exactly `sl`'s keys.
const sl = {
    "bernstein_degree_name": "Stopnja",
    "bernstein_degree_refused": "Stopnja mora biti celo število od {value0} do {value1}.",
    "bernstein_legend_fn": "B{value0},{value1}",
} as const;

export const bernstein = {
    sl,
    en: {
        "bernstein_degree_name": "Degree",
        "bernstein_degree_refused": "The degree must be an integer from {value0} to {value1}.",
        "bernstein_legend_fn": "B{value0},{value1}",
    } satisfies Record<keyof typeof sl, string>,
};
