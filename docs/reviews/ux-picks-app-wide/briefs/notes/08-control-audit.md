# Task 08 control audit (stream B)

Acceptance line (`docs/tasks/ux-picks-app-wide/08-convert-all-graphs.md:65`): "No demonstration renders its own readout,
legend, or range, count, choice or toggle control; controls left in Orodja by decision are listed by the inventory."
Assigned by A, 2026-11-28. Avoid waves and A's fuzz-triage files (circle `RationalBezierCurveCircleGraphN`, bspline
deboor/basis, curve-geometry descent, unit-circle, binomial-normal, counting tree): audit them, but report, do not fix.

## Inputs (Explore, 2026-11-28)

- Inventory: `scripts/inventory/inventory.cjs` (`node scripts/inventory/inventory.cjs`; writes
  `docs/reviews/ux-picks-app-wide/inventory/inventory.{json,md}`). Per demonstration: `controls` {Slider, CountSetter,
  PointListInput, NumberInput, checkbox, select, other, rows[file,line]}, `readout`, `legend`, ... No field for "kept in
  Orodja by decision".
- Only keep-list today: `docs/tasks/control-choice/decisions.json` (13 NumberInput sites, `"<file>#<owner>#<label>":
  "keep: <reason>"`), read by `scripts/controls-inventory.cjs` (`--check`).
- Rendering: pucks via declaration; Orodja via `renderControls()` / `renderReadout()` / `functionPanel()` /
  `renderLegend()` (`src/graphs/functions/BaseFunctionGraph.tsx:262-354,577-584`); `PuckOwned`/`PuckOwnedGroup`
  (`src/graphs/base/controls/PuckOwnership.tsx`) hide Orodja duplicates of pucks.
- Component classes (`docs/controls.md:11-70`): range `Slider`/`AngleSlider`; count `CountSetter`; choice `ChoiceSelect`,
  segmented groups, `CheckboxGroup`; toggle `OnOffSwitch`/`BooleanField`. Own readout/legend: `ReadoutHeading`,
  `ReadoutList`, `LiveReadout`, `FunctionLegend`.
- Grep estimate: `renderLegend` overrides in 20 files (4 return `FunctionLegend`: Bisection, FunctionTransformation,
  Taylor, LinearMap); `renderReadout` in 42 files; 31 files render range/count/choice/toggle with no PuckOwned token.
- No existing all-graph check of own readouts/legends/controls.

## Plan

1. Tool + triage (one worker): runtime all-graph audit (mount every registered demonstration, list Orodja controls not
   hidden by PuckOwned, own readout/legend renders) written into the inventory; draft classification per lane rules
   (puck only if a lesson step or chapter prompt asks the learner to set/show it; data editors and setup choosers stay
   in Orodja by decision; own readouts/legends are violations); a guard test so new unlisted controls fail.
2. Handler reviews the classification; fixes one family per commit.

## Findings

### Phase 1: tool + triage (worker, 2026-11-28)

DONE
- Runtime audit: `src/graphs/orodjaAudit.graphs.test.tsx` + `orodjaAudit.testutil.ts` mount all 138 registered demonstrations
  and read Orodja (Uredi + Prikaz panels) outside `[data-declared-panel]` (CSS hides those while the board cards show).
  Leaves the raw scan in `.command-logs/audit/orodja-scan.json`.
- Inventory: `node scripts/inventory/08-orodja-controls.cjs` writes `inventory/08-orodja-controls.{json,md}` (635 entries;
  `"decided": true` keeps a hand-set class on regeneration). Only undeclared demonstration: `waves`.
- Guard: the same test compares each demonstration with the JSON (both ways: unlisted and stale entries fail). Green on the
  list; shown red once by dropping `geometric-series|edit|slider|Prvi člen a`.
- Checks: audit test pass (about 50 s), `tsc --noEmit` 0, `just lint` 0. Logs in `.command-logs/audit/`.

UNVERIFIED / blind spots
- Default state only; per-mode controls (a mode that adds controls) are not seen. Surface/patch graphs run on the fake view.
- Pucks come from a 400 ms wait for `.puck-strip`; a puck laid out later would show its Orodja twin as a false entry.
- Prikaz items rendered by 8 or more graphs (6 labels, `shellDisplay`) are treated as shell and not listed.
- Lesson check is a text match of the label stem in the demonstration's lesson files and its `familyChapters.ts` line; one-word
  stems are only a review lead (`review` field, 104 entries). A prompt that asks for the control without naming it is missed.
- `param` is found for only about 20 entries (nearby `param=`), `source` for about 480; unlabelled items show `(unlabelled)`.
- Report-only ids assumed: circle, bspline-basis, bspline-deboor, curve-curvature (for "curve geometry"), mechanics-descent,
  unit-circle, prob-binomial-normal, counting-tree, waves.

NEXT: handler reviews classes (especially `review` entries and `keep: no lesson step...`), fixes one family per commit and
deletes the fixed entries from the JSON (rerun the generator after the audit test).
