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
