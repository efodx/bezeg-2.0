# Lane L57 notes

## fixtures

Hits (undeclared-fixture use of complex-multiplication / rational-elevation; bernstein had none):
- src/workspace/presenter/BoardCards.test.tsx:405-407 (ComplexMultiplicationGraph, undeclared presenter: Orodja only, old inspector panels)
- src/workspace/presenter/LessonCard.test.tsx:137-138 (same, undeclared graph keeps Orodja open)
- src/graphs/base/controls/CurveOperationPanel.test.tsx:159 (RationalElevationGraph, old CurveOperation elevate button)
- src/graphs/curves/bezier/BezierCurveGraph.declaration.test.tsx:67 and src/graphs/curves/rational/RationalBezierCurveGraph.declaration.test.tsx:72 (getDeclaration() undefined)
- Not moved: src/graphs/curves/typedPointPaths.test.tsx:88-89 (loads the real graph by id; already branches on declared vs undeclared, passes both ways, comment names L57). Also real-graph tests that will need L57 updates, not fixtures: RationalOperationsConstructionFirst.test.tsx:49,115; PresetCatalog.test.tsx:101.

Stand-ins: src/graphs/undeclaredStandIns.testutil.ts (UndeclaredComplexMultiplicationGraph overrides declaration(); UndeclaredRationalElevationGraph overrides declaresRationalWorkspace() false and declaration()). Asserted values unchanged.

Proof: with temporary declaring edits on the real graphs (reverted), the 5 files passed, 63/63. With the stand-ins reduced to plain subclasses (the original behaviour), 4 failed (BoardCards, LessonCard, both declaration tests); CurveOperationPanel still passed.

Checks: tsc exit 0; just lint passed; just unit src/workspace src/graphs/base plus the two declaration tests passed.

## bernstein

Graph: `BernsteinGraph` (plain `BaseGraph`, `src/graphs/bernstein/BernsteinGraph.tsx`), route `/bezeg-2.0/bernstein`. Fixture grep: no undeclared-graph use (only registration, lesson and route tests).
Parity: the old panel shows no values (golden has no rows or notes), so parity is n/a and nothing was recorded.

Placement: board: degree `n` as the count puck `bernstein-degree` (min 0, max 5): lesson step 5 (bernstein-analysis, observation frame) asks the learner to try different degrees and the four chapter prompts (familyChapters.ts, reading-bernstein, worked-weight, why-weights x2) ask for degree 2 then 3. Orodja (Prikaz): the stacked-area switch stays (`workspaceGraphDisplay`, unchanged): the lessons set it by a scene action and no step asks the learner to flip it. The Orodja stepper is wrapped in `PuckOwned` (key `polynomial_degree_label` kept).
Legend: one entry per function B_{i,n} (kind line/dashed, or area when stacked); frame `bernstein-basis-functions-observation` opens it (the step asks to tell the functions apart). The graph had no legend panel, so none to silence. The board texts B^n_i(t) (hidden by `showLabels`, which nothing sets) were left: they never show, so they repeat nothing.
Marks: must box [0,1]x[0,1]; `followView` is the padded box [-0.1, 1.2, 1.1, -0.1] the graph already set as its view intent.
Fragment: `src/localization/fragments/bernstein.ts` (`bernstein_degree_name`, `bernstein_degree_refused`, `bernstein_legend_fn`), one registration in `fragments/index.ts`.
Frames: `foundationGuidedLessons.ts` local `frame()` gained an optional `declare`; `bernsteinFrame` on step 1 observation (`open: ['legend']`) and step 5 observation (`uses: ['bernstein-degree']`).
Reworded Slovenian (sl / en):
- familyChapters why-weights: "Spremeni stopnjo z izbirnikom in opazuj, kako ..." -> "S krmilnikom Stopnja spreminjaj vrednost in opazuj, kako ..."; "Change the degree with its selector and watch ..." -> "With the Degree control change the value and watch ..."
- reading-bernstein: "Izberi stopnjo dve in primerjaj ..." -> "S krmilnikom Stopnja izberi dve in primerjaj ..."; "Select degree two and compare ..." -> "With the Degree control select two and compare ..."
- worked-weight: "Spremeni stopnjo na dve in nato na tri: primerjaj ..." -> "S krmilnikom Stopnja nastavi dve in nato tri: primerjaj ..."; "Change the degree to two and then three: compare ..." -> "With the Degree control set two and then three: compare ..."
- chapter 186: "Z izbirnikom stopnje nastavi dve, nato tri." -> "S krmilnikom Stopnja nastavi dve, nato tri."; "Set the degree to two and then three. Compare ..." -> "With the Degree control set two and then three. Compare ..."
- lesson step 5 observationPrompt: "Spreminjaj stopnjo in preštej funkcije; preveri, ..." -> "S krmilnikom Stopnja poskusi različne vrednosti in preštej funkcije; preveri, ..."; "Change the degree, count the functions, and check ..." -> "With the Degree control try different values, count the functions, and check ..."
Removed captions: none (see above). Shared tests: none changed (no fixtures). Own tests: `BernsteinGraph.placement.test.tsx` follows PuckOwned wrapper; new `BernsteinGraph.declaration.test.tsx`.
Specs: `tests/guided-lessons.smoke.spec.cjs` `degree()` helper now reads the puck. `tests/count-setter.smoke.spec.cjs` lines 3-60 and 80-115 test the Orodja CountSetter on `/bernstein` ("Stopnja polinomov" spinbutton): the stepper is now a puck, so they need a retarget (not done, see report). `tests/curve-ownership.smoke.spec.cjs` l.207 (Bernstein preset/figure export) reads only board curves; not changed.
Handoff (budget): DONE: conversion, declaration test (red once on marks box and on followView; colour change cannot be shown red because the stacked curve strokeColor equals its fillColor), wide `just unit` (only 2 failures, both fixed: `DemonstrationWorkspace.test.tsx` l.147 now looks for 'With the Degree control change the value'; the worked-weight chapter frame prompt is part of the preview scene fingerprint, so `src/images/learning/examples/manifest.json` (sceneFingerprint f32eb0d6... -> 4b6d101a...; fingerprints.inventory 3f134d27... -> 579649db...) and `docs/reviews/illustrated-chapter-examples/capture-inventory.json` (sceneFingerprint) were updated by hand, the PNG is unchanged because captures hide the cards), `just unit FirstTask`, preset round trip `-t bernstein`, graph-check (contract, parity n/a, golden, declaration, shared 37, fuzz pass; probe FAIL: `page.waitForFunction` timeout 20 s on `/bezeg-2.0/bernstein` at the start, no console errors in my own capture run of the same route, so likely a slow load, to rerun), browser captures `.command-logs/l57-bern-shots/` (1440x900 n2, n5, n6, n8, last; 1280x720 same): nothing watched is under a card; the left-lower puck sits over the negative axis labels only; Legenda card lists B0,n..Bn,n with swatches (lines, dashes, areas when stacked).
UNVERIFIED: `just lint` and `npx tsc` after the last edits (DemonstrationWorkspace.test, manifest/inventory JSON, spec); `just build`; `just smoke-lesson bernstein --port 4395 --workers=1` (the spec's `degree()` helper edit is untested); `tests/count-setter.smoke.spec.cjs` (retarget needed, see above); a shot with Legenda opened by the learner; golden: graph-check golden passed, no difference listed.
NEXT: rerun probe; run lint, tsc, build, smoke-lesson, the count-setter spec after retargeting its two Bernstein tests (Orodja CountSetter -> another undeclared graph, or puck keyboard checks).
Stale scripts: `scripts/demonstration-preview-recipes.cjs:13` (bernstein: `button('Povečaj število', 2)` clicks the Orodja stepper) and `scripts/demonstration-preview-curve-motion.cjs` bernstein rows.

### bernstein finish (worker 2)
- Fingerprints: restored manifest.json and capture-inventory.json to HEAD, ran `node scripts/generate-guided-example-inventory.cjs` (only the foundations.worked-weight.bernstein.degree-comparison sceneFingerprint changed in the inventory). The generator does not write manifest.json (the capture script does, stream A recaptures), so fingerprints.inventory, fingerprints.entries and the capture sceneFingerprint of that entry were recomputed with the capture script own fingerprintInventory/fingerprintEntries (.command-logs/l57-bern-manifest.cjs). Same 3 lines the hand edit touched. `just unit src/learning/chapter` passes.
- tests/count-setter.smoke.spec.cjs retargeted to the degree puck (data-puck-key bernstein-degree): +/- buttons, typed value via Enter entry, ArrowUp, limit 5, aria-disabled plus at max, Home/End 0..5, refusal of 9, Escape drops draft. Dropped: Orodja layout size asserts (puck is 22 px buttons), blur commit (puck has none), the status message at the bound. Red (expected 6 at End) then green.
- All checks green after last edit; legend card is open by default and readable at 1280x720, no overlap with the Stopnja puck.
