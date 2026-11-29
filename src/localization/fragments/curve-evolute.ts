// Declaration text of the evolute graph: the E row of the Odčitki card, the legend entries of the trace and the normal, and the segments and refusal of the trace puck. The t puck,
// the kappa, R and angle rows, the circle entry and the line and singular notes are the curvature graph's keys. `en` must have exactly `sl`'s keys.
const sl = {
    "evolute_row_point": "Točka evolute",
    "evolute_point_pair": "({value0}; {value1})",
    "evolute_legend_trace": "Evoluta (sled središč krivinskih krožnic)",
    "evolute_legend_normal": "Normala v točki",
    "evolute_trace_hidden_short": "Skrita",
    "evolute_trace_to_parameter_short": "Do t",
    "evolute_trace_full_short": "Cela",
    "evolute_trace_invalid": "Sled evolute mora biti skrita, do parametra t ali cela.",
} as const;

export const curveEvolute = {
    sl,
    en: {
        "evolute_row_point": "Point of the evolute",
        "evolute_point_pair": "({value0}; {value1})",
        "evolute_legend_trace": "Evolute (the track of the centres of the osculating circles)",
        "evolute_legend_normal": "Normal at the point",
        "evolute_trace_hidden_short": "Hidden",
        "evolute_trace_to_parameter_short": "To t",
        "evolute_trace_full_short": "Full",
        "evolute_trace_invalid": "The evolute trace must be hidden, up to the parameter t or full.",
    } satisfies Record<keyof typeof sl, string>,
};
