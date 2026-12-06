# Sweep-line algorithm tasks

Source: [sweep-algorithms-lessons.md](../../specs/sweep-algorithms-lessons.md). Stream: [geometry](../feature-streams/geometry.md). Slice kinds F0–F6: [family template](../feature-streams/README.md#family-template). Core contracts (predicates, point-set graph, trace model): [convexity tasks](../convexity-hulls/README.md); Voronoi value: [triangulation tasks](../triangulation-voronoi/README.md). Reviews and evidence: `docs/reviews/sweep-algorithms/`.

## Decisions (F0, 2026-10-31, handler)

- **Coordinates and exactness:** [ADR 0035](../../adr/0035-sweep-coordinates-and-exact-event-order.md). Grid input with \(|c|\le2^{10}\); derived positions are `RationalPoint`s of the shared `src/compgeo/rational.ts` ([ADR 0030](../../adr/0030-triangle-geometry-rationals-gliders-and-placement.md), written by triangle geometry task 01 in the maps stream); Fortune heights \(q-\sqrt r\) compared exactly by squaring.
- **Sweep direction:** downwards, events by decreasing \(y\) then increasing \(x\), as the spec proposes and de Berg et al. use. One convention for the family.
- **Status structure:** ordered array, as the spec decides; the lessons name the balanced tree.
- **Location:** kernels in `src/compgeo/sweep/`, graphs under `src/graphs/compgeo/`, Demonstration family **Računska geometrija / Computational geometry** as decided for convexity.
- **Terms:** the spec's table as written (one-shot lesson text rule), with *obalna črta* for *beach line*.
- **C6 (closest pair, overlay):** not scheduled; it stays an owner decision as the spec says.
- **Trace events:** the spec's kinds (`pop`, `status-insert`, `status-remove`, `status-swap`, `neighbour-test`, `schedule`, `cancel`, `report`) extend the core trace; convexity and triangulation traces are unchanged.

## Batch S0 — foundation (not gated by `G-REG`; needs convexity Batch 0, accepted 2026-10-31)

| # | Task | Kind | Depends on | Status |
| --- | --- | --- | --- | --- |
| 01 | F0 plan (this file, ADR 0035) | F0 (handler) | — | done |
| 02 | [Sweep trace model and event order](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/02-sweep-trace-model.md) | F1 | convexity 02 (`trace.ts`), triangle geometry 01 (`rational.ts`) | accepted 2026-11-01 |
| 03 | [Exact segment primitives and brute-force intersections](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/03-segment-primitives.md) | F1 | 02 | accepted 2026-11-01 |
| 04 | [Segment-set graph mode](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/04-segment-set-mode.md) | F2a | 03 | accepted 2026-11-01 (handler 10; Sonnet `medium`, engineering + UI/a11y review: two low findings repaired, focus after removal deferred) |

## Batch S1 — C1 and C2 (kernels and modes not gated by `G-REG`; graphs, registration and lessons follow when these are accepted)

| # | Task | Kind | Depends on | Status |
| --- | --- | --- | --- | --- |
| 05 | [Interval sweep kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/05-interval-sweep-kernel.md) | F1 | 02 | accepted 2026-11-01 |
| 06 | [Bentley–Ottmann kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/06-bentley-ottmann-kernel.md) | F1 | 02, 03 | accepted 2026-11-01 |
| 07 | [Interval graph mode](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/07-interval-mode.md) | F2a | 04, 05 | accepted 2026-11-01 |
| 08 | [Interval sweep graph](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/08-interval-sweep-graph.md) | F2a | 05, 07 | accepted 2026-11-01 (handler 14): engineering, math, UI/accessibility reviews, repairs |
| 09 | [Bentley–Ottmann graph](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/09-bentley-ottmann-graph.md) | F2a | 04, 06 | accepted 2026-11-01 (handler 15): engineering, math, UI/accessibility reviews, repairs |
| 10 | [Sweep registration](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/10-sweep-registration.md) | F2b | 08, 09, `G-REG` | accepted 2026-11-01 (handler 15); default-view follow-up |
| 11 | [Interval-sweep lesson C1](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/11-interval-sweep-lesson.md): `set-points` modes, `set-trace-step` | F3 | 08, 10 | accepted 2026-11-01 (handler 20) |
| 12 | [Bentley–Ottmann lesson C2](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/12-segment-intersections-lesson.md) | F3 | 09, 10, 11 | accepted 2026-11-02 (handler 21) |
| 13 | [Sweep-line algorithms chapter](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/13-sweep-chapter.md) | F4 | 11, 12 | accepted 2026-11-02 (handlers 22, 23) |
| F6 | [S1 acceptance (C1, C2)](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/geometry/f6-t1-s1-acceptance.md) | F6 | 02–13 | accepted 2026-11-02 (handler 24); S1 released |

## Batch S2 — C3 and C4 (planned 2026-11-02, handler 26)

S1 and triangulation T1 are released, so C4 makes the ear-clipping contrast. The kernels are independent of the triangulation T2 tasks and may interleave with them.

| # | Task | Kind | Depends on | Status |
| --- | --- | --- | --- | --- |
| 14 | [Monotone partition kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/14-monotone-partition-kernel.md) | F1 | 02 | accepted 2026-11-02 (handler 33): mathematical review |
| 15 | [Monotone triangulation kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/15-monotone-triangulation-kernel.md) | F1 | 14, triangulation 06 | accepted 2026-11-02 (handler 33): mathematical review |
| 16 | [Monotone partition graph](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/16-monotone-partition-graph.md) | F2a | 14, 09, triangulation 07 | accepted 2026-11-02 |
| 17 | [Monotone triangulation graph](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/17-monotone-triangulation-graph.md) | F2a | 15, 16 | accepted 2026-11-02 (handler 35, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/17-acceptance.md)) |
| 18 | [S2 registration](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/18-s2-registration.md) | F2b | 16, 17 | accepted 2026-11-03 (handler 36): registered by handler 35 (`just unit` full and build passed); [browser smoke](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/18-smoke.md) 8/8 passed on `538ce186`. Follow-ups (minor, task 19 or later): vertex-type labels overprint their point names; the "zgornje oglišče" label clips at the top edge in the default view |
| 19 | [Monotone partition lesson C3](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/19-monotone-partition-lesson.md) | F3 | 16, 18 | accepted 2026-11-03 (handler 37, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/19-acceptance.md)): interim owner `bezier-curves/geometric-properties` until task 21; lesson smoke 2/2 passed |
| 20 | [Monotone triangulation lesson C4](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/20-monotone-triangulation-lesson.md) | F3 | 17, 18, 19 | accepted 2026-11-03 (handler 37, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/20-acceptance.md)): interim owner as C3 until task 21; lesson smoke passed |
| 21 | [Chapter sections for S2](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/21-s2-chapter-sections.md) | F4 | 19, 20 | accepted 2026-11-03 (handler 39, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/21-acceptance.md)) |
| F6 | [S2 acceptance (C3, C4)](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/geometry/f6-s2-acceptance.md) | F6 | 14–21 | accepted 2026-11-03 (handler 40); S2 released |

## Batch S3 — C5 Fortune (planned 2026-11-03, handler 43)

Release condition (spec): S1 released (done), triangulation T0 and T3 accepted, and the beach-line drawing measured (task 23). The kernel task needs only T0 and the Voronoi value (triangulation 05), so it starts now. The graph waits for T3's F6 record and the marker follow-view fix.

| # | Task | Kind | Depends on | Status |
| --- | --- | --- | --- | --- |
| 22 | [Fortune kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/22-fortune-kernel.md) | F1 | 02, triangulation 05 | accepted 2026-11-03 (handler 44, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/22-acceptance.md)) |
| 23 | [Fortune graph and beach-line measurement](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/23-fortune-graph.md) | F2a | 22, triangulation 18–19, T3 F6 | accepted 2026-11-03 (handler 44, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/23-acceptance.md)) |
| 24 | [Fortune registration](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/24-fortune-registration.md) | F2b | 23 | accepted 2026-11-03 (handler 45, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/24-acceptance.md)) |
| 25 | [Fortune lesson C5](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/25-fortune-lesson.md) | F3 | 23, 24 | accepted 2026-11-03 (handler 46, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/25-acceptance.md)) |
| 26 | [Fortune chapter section](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/sweep-algorithms/26-fortune-chapter-section.md) | F4 | 25 | accepted 2026-11-03 (handler 47, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/sweep-algorithms/26-acceptance.md)) |
| F6 | S3 acceptance | F6 | 22–26 | accepted 2026-11-03 (handler 48, [record](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/geometry/f6-s3-acceptance.md)): matrix gaps closed, C-7 highlight added, `fortune` poster recaptured; S3 released |

## Later batches

- **C6 (closest pair, overlay):** not scheduled; an owner decision.
