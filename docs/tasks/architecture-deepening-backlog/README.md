# Architecture deepening work queue

Status: complete (platform feature stream), 2026-11-02. Source, evidence and shared acceptance: [specification](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/specs/architecture-deepening-backlog.md). Accepted: tasks 1, 9 (A9a; A9b `a628ceca`), 10 (`1b847578`), 4 (`c620ad48`), 7 (`be74f83e`, `f9b40c0d`–`19829899`), 6 (`a467c526`–`2d5b0a80`) 8 (`47434ed2`–`d1162c43`; S3 no change), 2 (`60321820`, `53e9ef8e`), 5 (`89a1dcb4`) and 3 (`dc071674`–`37e10c41`, review repair `ea1025a8`). Per-task evidence sits beside each task file.

Tasks are grouped into lanes by file ownership. Lanes can run in parallel. Within a lane, follow the order shown unless a dependency says otherwise.

| # | Task | Lane | Strength | Dependency |
| --- | --- | --- | --- | --- |
| 1 | [Preset storage integrity](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/01-preset-storage-integrity.md) | Host | Strong | None. Touches only BaseGraph's preset cluster. |
| 2 | [Figure export operation](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/02-figure-export-operation.md) | Host | Strong | After 1 if both edit `PresetSelector.tsx`; otherwise parallel. |
| 3 | [One scene replacement path](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/03-scene-replacement-path.md) | Host | Worth exploring | After 2 (same `applyFigurePreset` method). Task 5 is a useful pilot. |
| 4 | [Completed generic spline changes](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/04-generic-spline-changes.md) | Curves | Strong | None. |
| 5 | [PH auxiliary-board lifetime](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/05-ph-auxiliary-board.md) | Curves | Strong | None. Coordinate `GraphSession` edits with task 3. |
| 6 | [Curve editing gesture mathematics](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/06-curve-gesture-mathematics.md) | Curves | Worth exploring | After 4 (shared adapter hierarchy). |
| 7 | [One owner for function-model rules](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/07-function-model-rules.md) | Functions | Strong | None. |
| 8 | [Function graph shared drawing and analysis](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/08-function-graph-sharing.md) | Functions | Worth exploring | After 7 (both touch every function graph). |
| 9 | [One typed lesson action vocabulary](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/09-lesson-action-vocabulary.md) | Learning | Strong | None. Rebase over 7 if graph lesson handlers move. |
| 10 | [Derived Demonstration and lesson registration](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/architecture-deepening-backlog/10-derived-registration.md) | Learning | Worth exploring | After test-consolidation tasks 1–3 settle the smoke file. Can overlap 9 if `model.ts` edits are serialized. |

## Parallel waves

- **Wave 1 (five in parallel):** 1, 4, 5, 7, 9. These have disjoint primary files: presets, the spline adapter, PH, function models, and lesson content and catalog.
- **Wave 2:** 2, 6, 8, 10.
- **Wave 3:** 3. It benefits from 2 (export locks gone) and 5 (ownership pilot).

Start with task 1. It is small, it fixes a user-visible failure mode (one corrupt stored value can break the picker, save and backup), and it touches nothing else in wave 1.

## Working rules

Workers implement one task each and return evidence; the handler owns review, acceptance, commits and pushes. Two shared files need care:
- Edits to `BaseGraph.tsx`: tasks 1–3 run in sequence for the clusters they touch.
- Edits to `sl.ts` and `en.ts`: rebase, do not merge by hand.

Do not run competing Playwright jobs on the same port.

Record each task's evidence next to its file:
- callers' removed knowledge (the deletion test);
- before/after test names;
- reproduced defects;
- revision and commands.

Update status here rather than elsewhere.
