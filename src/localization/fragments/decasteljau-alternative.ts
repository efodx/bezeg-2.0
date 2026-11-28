// Declaration text of the alternative De Casteljau recursion graph: the legend entries of its helper curves, the segment between their points and the curve point. `en` must have exactly `sl`'s keys.
const sl = {
    "decasteljau_alt_legend_first": "Prva pomožna krivulja",
    "decasteljau_alt_legend_second": "Druga pomožna krivulja",
    "decasteljau_alt_legend_segment": "Daljica med pomožnima točkama",
    "decasteljau_alt_legend_point": "Točka krivulje",
} as const;

export const decasteljauAlternative = {
    sl,
    en: {
        "decasteljau_alt_legend_first": "First helper curve",
        "decasteljau_alt_legend_second": "Second helper curve",
        "decasteljau_alt_legend_segment": "Segment between the helper points",
        "decasteljau_alt_legend_point": "Curve point",
    } satisfies Record<keyof typeof sl, string>,
};
