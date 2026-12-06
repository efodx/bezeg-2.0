# 04 Batch A: L1–L2 lessons (F3–F6)

Source: [analytic lines spec](../../specs/analytic-lines-lessons.md), concept contracts L1–L2, and the [batch-wide acceptance gate](../../specs/analytic-lines-lessons.md#batch-wide-acceptance-gate). Graph: `LineGeometryGraph` (task 02), route `/line-geometry`. Depends on 03 (F2b done).

Slices, following the [F3 recipe](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/families-prep/notes/f3-trig-a.md) of trigonometry Batch A:

- **F3**: scene actions on `LineGeometryGraph` (a `LessonAction` union entry), the two lessons with [one-shot lesson text](../../specs/new-lesson-families.md#one-shot-lesson-text--owner-decision-2026-10-31), and the chapter skeleton *Analitična geometrija premice* / *Analytic geometry of lines* owning them (the catalog keeps one lesson per Demonstration, and all five lessons share `line-geometry`); `lesson: false` removed from the row.
- **F4**: chapter guided examples. **F5**: catalog clip, example cards, Learn thumbnail. **F6**: batch gate, `just check`, smoke in both languages, hosted CI.

Acceptance: the spec's acceptance for L1–L2; every number quoted in lesson text matches the scene; scene actions tested in one synchronous sequence and restore on exit returns the free state; notation test, `tsc`, scene sweeps and the production build pass.

Status: F3 done 2026-11-12 (handler 10; engineering and mathematical review, Sonnet, no blocking findings; one cast in `applyLinesAction` replaced by an exhaustive check). Owed: chapter guided examples (F4), poster, clip and Learn thumbnail (F5). L1 (forms of a line) and L2 (normal vector, parallel and perpendicular) are written: five steps each, sl+en, scene actions `lines` `set-mode` / `set-points` on LineGeometryGraph, chapter `analytic-lines` in the plane-geometry strand; host test and lesson test show every quoted number against the real readout. F4–F6 remain.

F4 done with F3 (chapter sections with guided examples); F5 cards captured (handler 20); catalog clip `line-geometry` (handler 24); F6 gate passed (handler 29: `just check` green at `29294b57`; live smoke `.command-logs/lines-f6/f6/report.md`: direct open and refresh sl/en, labelled inputs per mode and handle drag, restore on exit sl/en in the forms and angle lessons, Presets with file export and import, Presentation mode, `linear-function` lesson unchanged, figure export).
