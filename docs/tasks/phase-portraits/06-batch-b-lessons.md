# 06 Batch B: PP3 lesson (F3–F6)

Source: [phase-portraits spec](../../specs/phase-portraits-lessons.md), concept contract PP3, and the [batch-wide acceptance gate](../../specs/phase-portraits-lessons.md#batch-wide-acceptance-gate). Graph: the phase-portrait graph, route `/analysis/phase-portrait`. Depends on 05.

Slices F3–F6 as in [07](07-batch-c-lessons.md), which runs first; the lessons join its chapter, and the `phase` action kind gains `set-matrix` and `set-system`.

Acceptance: the spec's acceptance for PP3; every number quoted in lesson text matches the scene; scene actions tested in one synchronous sequence and restore on exit returns the free state; notation test, `tsc`, scene sweeps and the production build pass.

Status: F6 gate passed 2026-11-13 (handler 18): `just check` on f6838e11, hosted CI green (run 43441198607), Presentation mode sl/en for all five lessons and the English chapter page smoke-checked (summary in the [PP3 note](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/families-prep/notes/pp-b-s2.md)). Done. Earlier: F3 PP3 written and joined; F5 card captured (handler 18). Earlier: F3 slice 1 done 2026-11-13 (handler 17): scene actions `set-zoom` and `set-equilibrium` with host tests and a probe of the PP3 openings ([note](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/families-prep/notes/pp-b-s1.md)); the lesson content, tests, join, smoke and card are next.
