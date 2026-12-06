# 05 Batch B: L3–L4 lessons (F3–F6)

Source: [analytic lines spec](../../specs/analytic-lines-lessons.md), concept contracts L3–L4, and the [batch-wide acceptance gate](../../specs/analytic-lines-lessons.md#batch-wide-acceptance-gate). Graph: `LineGeometryGraph` (task 02), route `/line-geometry`. Depends on 04 (Batch A released).

Slices F3–F6 as in [04](04-batch-a-lessons.md); the lessons join the chapter of task 04.

Acceptance: the spec's acceptance for L3–L4; every number quoted in lesson text matches the scene; scene actions tested in one synchronous sequence and restore on exit returns the free state; notation test, `tsc`, scene sweeps and the production build pass.

Status: F3 done 2026-11-12 (handler 14; L3 `line-geometry-angle`, L4 `line-geometry-distance` on `line-geometry`, sections `angle-between-lines` and `distance-point-line` in the chapter `analytic-lines`, action kind `lines` unchanged; evidence in the [F3 note](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/families-prep/notes/f3-lines-b.md)); F4 done with F3 (chapter sections with guided examples); F5 cards captured (handler 20); catalog clip and F6 next. Owed: no browser look at the new sections or at the angle and distance modes during the lessons (one default smoke row per Demonstration); the Slovenian prose has no second reader. F6 gate passed (handler 29: `just check` green at `29294b57`; live smoke `.command-logs/lines-f6/f6/report.md`: direct open and refresh sl/en, labelled inputs per mode and handle drag, restore on exit sl/en in the forms and angle lessons, Presets with file export and import, Presentation mode, `linear-function` lesson unchanged, figure export).
