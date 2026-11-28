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

### Phase 2: verified triage (worker, 2026-11-28)

Method: for each `violation:*` entry the asking sentence was read at its file:line and grepped in the demonstration's lesson
files; a violation stands only if a step or chapter prompt tells the learner to operate the control (imperative or "show/toggle
it"). A label that only appears in a title, definition or prose, or whose state a scene action sets, was reclassed to keep. All
verified entries carry `"decided": true` and a `note` (asking sentence or reason) in `08-orodja-controls.json`.

Counts (before -> after): lesson asks 58 -> 23, own readout 26 -> 21, own legend 1 -> 1 (violations 85 -> 45); keep: setup
chooser 47 -> 54, data editor 117 -> 147, no-lesson-ask 386 -> 389. All 104 `review` entries stayed keep except `waves|Kazalci`
("vklopi in izklopi kazalce", wavesGuidedLessons.ts:209) and `uniform-parameterization|Parameter α` ("Premikaj krmilnik α",
parameterizationGuidedLessons.ts:173); 28 knot-vector `Vozel u*` entries were reclassed to data editor.
Readout/legend checks: `Razkritja` (13 graphs) is an orphan heading: `BaseFunctionGraph.tsx:579` prints it while every reveal
button under it is a puck (`PuckOwned`, e.g. TaylorGraph.tsx:494). The 3 `(unlabelled)` readouts are `ReadoutScrollTable`
(visible tables, real); `LiveReadout` is visually hidden and not listed. Seznam daljic/intervalov are data editors; Voronoi
headings sit over choosers/steppers (keep). Bisection's `FunctionLegend` (FunctionReadout.tsx:56) lacks `declaredPanel`.

| Unit | Demonstrations | Kind | Size | Owner |
|---|---|---|---|---|
| U1 Razkritja heading | accumulation, complex-multiplication, complex-reciprocal, complex-roots, convexity, darboux, extrema, fixed-point, fourier-series, mean-value, sequence, taylor, uniform-convergence (13) | other: drop orphan heading in `BaseFunctionGraph.workspaceEdit` (one change) | S | stream B |
| U2 Bisection legend | bisection | own legend -> declared legend (BisectionGraph.tsx:358, ids `legend: never`) | S | stream B |
| U3 Spline hide-fixed | spline-c1, c2, cn, g1, g1-symmetric | new puck: `Skrij fiksne točke`, shared `BaseSplineCurveGraph.tsx:67` | S | stream B |
| U4 Spline G1 b params | spline-g1 (b1), spline-g1-symmetric (b1,b2,b3) | new pucks (sliders; familyChapters.ts:80-81) | S | stream B |
| U5 Curve geometry | curve-envelope (Premica pri t), curve-evolute (Normala, Sled), curve-offset (Število vzorcev, Graf faktorja) | new pucks: 2 toggles+1 choice+1 slider+1 toggle | M | stream B |
| U6 Geometric series | geometric-series (a slider, n count) | new pucks | S | stream B |
| U7 Triangulation toggle | point-set-triangulation | new puck (weak ask: "Preden prikažeš triangulacijo", compgeoGuidedLessons.ts:966); delaunay keeps it | S | stream B |
| U8 Linear map mode | linear-map (`Način prikaza`, lessons say "izberi način prikaza »Lastne smeri«") | new choice puck | S-M | stream B, decision |
| U9 Own tables/lists | root-finding (Približki), bezier-clipping, epicycles (tables), lattice-paths (route list + strings table) | own readout -> declared rows; declaration has no table/list kind | M-L | stream B, contract decision |
| U10 Contour surface | contour-map (`Ploskev z = f(x, y)` 3D preview in Orodja) | other: second view in Orodja | M | stream B, owner decision |

Report-only (A's areas, not fixed): waves (Faza 2. vala puck, Kazalci puck, 2 own readouts "Valovanje v času t"; undeclared),
spline-parameterization (`Skrij fiksne točke` shared with U3, `Število točk` weak ask), uniform-parameterization (`Parameter α`);
the last two are `parametrisations/**` though the generator does not flag them. circle, bspline-basis/deboor, curve-curvature,
mechanics-descent, unit-circle, prob-binomial-normal, counting-tree: no violations after verification (circle's two
`Kontrolne točke` entries were prose matches).

Decisions needed: (a) U9 declared table/list readout kind, or keep such tables as an accepted Orodja readout; (b) U8 whether
a mode picker the lessons ask for becomes a choice puck; (c) U10 keep the surface preview as an Orodja inset or move it onto
the board; (d) weak asks (U7, spline-parameterization Število točk) accepted as puck work or reverted to keep.

HANDOFF
- DONE: classes verified and written; `.md` regenerated; `just unit src/graphs/orodjaAudit.graphs.test.tsx` passes (41 s).
- UNVERIFIED: asks the text match missed (a prompt that operates a control without naming it); Voronoi "Gradnja celice" lesson ask;
  per-mode controls; the 389 no-ask keeps were not re-read, only the 104 flagged ones.
- NEXT: handler decides (a)-(d); fix U1-U7 one commit each, delete the fixed entries from the JSON, rerun the generator.

### U1 / U2

**U1 (Razkritja heading).** `BaseFunctionGraph.workspaceEdit` now takes the reveal area (heading + reveals) through
`PuckOwnedGroup` when the graph names its reveal pucks with the new `revealPucks()` hook (default `[]` = always shown). Twelve
graphs override it with the params of their `renderReveals` (complex-multiplication, complex-reciprocal, complex-roots,
accumulation, convexity, darboux, extrema, fixed-point, mean-value, sequence, taylor, uniform-convergence). fourier-series keeps
the heading: its reveal is the plain "Zoom to peak" button, not a puck, so its inventory entry stays (its note says "every
reveal is a puck", which is wrong for it; the entry is a real keep-or-fix question, not an orphan). Files: `BaseFunctionGraph.tsx`,
the 12 graphs, `BaseFunctionGraph.reveals.test.tsx` (new), `DarbouxGraph.test.ts` (pinned the old DOM shape). Red: with
accumulation's `revealPucks` returning `[]` the "left out while puck-owned" test failed; green with the real list.

**U2 (bisection legend).** `BisectionGraph` declares `legend` (function, retained, discarded; kind `line`, colours from the drawn
`functiongraph` and the two segments via `drawnObject`), `renderLegend()` returns null. It had no board captions left. Files:
`BisectionGraph.tsx`, `BisectionGraph.test.ts` (legend test now reads the declaration; red against HEAD's source),
`BisectionGraph.declaration.test.tsx` (legend entries and colours), `BisectionGraph.host.test.tsx` (in jsdom the extra Legenda card
folds Orodja, so the test opens it first).

Both: entries removed from `08-orodja-controls.json`/`.md` by regenerating (one regeneration covers both units, so the
inventory files are shared; commit them with whichever lands second or split by hand: 12 `Razkritja` entries vs the bisection
legend entries).

Seen, pre-existing: at 1440x900 bisection's Orodja starts folded (also before U2), so Next step/Play stay hidden until it is
unfolded; the playback pucks live in Orodja's body.

HANDOFF
- DONE: U1, U2, tests, inventory, tsc, lint, build, smoke-lesson bisection, graph-check bisection (parity/contract/declaration/fuzz pass; probe fails only on the known `valueWidthDrift null`).
- UNVERIFIED: graph-check accumulation result if not stated in the report; shot of Orodja's Legenda crop (selector never matched; full-page shot viewed instead).
- NEXT: handler commits U1 and U2 separately.
