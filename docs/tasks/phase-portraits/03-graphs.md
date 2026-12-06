# 03 Measurement, state model and graphs (F2a, gated on Controls step 5)

Gate: Controls step 5 `accepted` in [controls.md](../feature-streams/controls.md). Before dispatch, recheck this file against the playback and stepper controls step 5 settles, and check whether #11's `LinearMapGraph` eigen-direction mode has landed.

Reviewed and landed in [`9d3600103`](https://github.com/efodx/bezeg-2.0/commit/9d3600103de6ac45b4a9a058d68b2473b3c16222) on 2026-11-11. Engineering, mathematics, and UI reviews repaired the findings recorded in the [F2a review evidence](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/families-prep/notes/f2a-phase-03.md). Focused unit tests, lint, typecheck, and build passed. F2a had no route, so it had no browser smoke; the jsdom timing was only a placeholder. The F2b Chromium measurement and its limits are recorded in [ADR 0054, section 2](../../adr/0054-phase-portraits-separate-graphs-rk4-integer-classification.md#2-trajectories-drawn-as-one-polyline-array-curve-measured): the seed drag is at the throttled-phone limit, and the planned 12/24/48-seed cases could not be measured because the graph caps seeds at 6. The reduced-motion Play reason remains separately filed in the [Controls stream](../feature-streams/controls.md).

Spec: Implementation Decisions (state, actions); PP1–PP5 "Scene"; Testing Decisions (performance). Decisions: ADR 0054 §1–3.

Scope, in order:

1. The measurement, done first: 12, 24 and 48 trajectories of 500 steps while dragging a matrix handle and while dragging a seed, per [the performance plan](../../performance-plan.md). Record the results in ADR 0054. If the budget fails, stop and report.
2. New `src/dynamics/phaseModel.ts`, with Preset round trip and actionable errors.
3. New `PhasePortraitGraph.tsx` (PP1–PP3) and `LogisticMapGraph.tsx` (PP4–PP5).
4. Tests for each.

No route and no lesson scenes. Locale keys go in one new block, in the same position in `sl.ts` and `en.ts`, using the [task README terms](README.md#slovenian-terms-f0-decision).

Acceptance:

1. Type labels come from the exact classification. Computed periods and trajectories are labelled computed. Stops are shown, never silently clipped.
2. Every handle has a numeric input. Playback works by keyboard and touch, with reduced motion.
3. Explicit ownership and disposal. Component tests cover mount, unmount and a state change.
4. `npx tsc --noEmit --pretty false`, `just lint` and the production build pass.

Review: engineering plus UI and accessibility, and a mathematical review of the readouts.
