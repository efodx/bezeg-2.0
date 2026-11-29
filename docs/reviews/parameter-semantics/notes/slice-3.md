# Slice 3: status lines have a presenter

## Changes
- `src/workspace/cards/StatusBody.tsx` (new): `StatusBody({lines})`, props only, no card-layout dependency. Each line is `<p data-card-row data-status-line=id data-tone>` with a mark besides colour (success `✓`, warning `!` in a ring, muted none). Polite live region (`SettledReadout` + `LiveReadout`, `data-card-status-live`) carrying only the warning lines; an unchanged text is not republished. No live region in the measure pass; renders nothing for no lines. `statusAnnouncement` exported.
- `src/workspace/cards/ReadoutsBody.tsx`: new `status` prop; `<StatusBody>` is the first child of `.ws-readouts`, so the fold planner's fixed-height sum and the measure pass count it.
- `src/workspace/presenter/cardSpecs.tsx` (~line 63-69): the Odčitki card now also exists when only `status` is declared; `shape` includes status ids and tones. `BoardCards.tsx` needed no change.
- `src/workspace/cards/cards.css`: `.ws-status*` styles (palette tokens, separator under the status).
- Tests: `src/workspace/cards/StatusBody.test.tsx` (4), `src/workspace/presenter/cardSpecsStatus.test.tsx` (2: Coons met, Coons moved corner).
- `tests/guided-lessons.smoke.spec.cjs` (Coons row): comment removed; the probe reads `#board-card-readouts [data-status-line]` at every step: `corners` + met text at steps 1-5 and 7, `corner-*` + `no-interpolation` with mismatch text at step 6. Regexes accept SL and EN, because the row walks both languages.

No new localization keys.

## Graphs whose declaration sets `status` (all become visible in Odčitki)
Coons, TensorDerivatives, CrossRatio, LinearMap, CircleConstruction (untoned lines), PhasePortrait, Accumulation, ComplexMultiplication, ComplexReciprocal, ComplexRoots, ConicFocal, Convexity, Darboux, Euler, Extrema, FixedPoint, FourierSeries, GeometricSeries, MeanValue, Quadrature, Sequence, UniformConvergence; and via `BaseFunctionGraph` `functionPanel().status`: BinomialNormal, Clt, Correlation, DensityArea, SummaryStatistics, LeastSquares, RootFinding. Not verified: ContourMap (a comment mentions status in its declaration). Many lines are untoned or muted status text that was previously invisible: the handler should look at a few (Euler, Quadrature, CircleConstruction) for noise. Only warnings are announced.

## Checks (observed)
- `just typecheck` passed; `just lint` on `src/workspace/cards src/workspace/presenter tests/guided-lessons.smoke.spec.cjs` passed.
- `just unit src/workspace/cards src/workspace/presenter src/graphs/patches` passed (1296 s, mostly queue); no existing test changed.
- `just build` passed (warnings present, see log).
- `just smoke-lesson patch-coons --port 4487 --workers=1`: 2 passed (sl walk, en 390x844 walk).
- Pre-fix failure: with `status={status}` removed from `cardSpecs.tsx`, both `cardSpecsStatus` tests failed (null status line; 0 warning lines). Restored afterwards. Not observed failing: StatusBody unit tests (written with the component) and the smoke assertion (no old build run).

Logs: `.command-logs/control-semantics/s3-*.log`.

## Screenshot for the handler
Start a preview of this worktree, then (route `patches/coons`; the default state is the met state):
`just shot --base http://127.0.0.1:<port>/bezeg-2.0 --width 310 --selector "#board-card-readouts" "patches/coons"`
The mismatch state needs the lesson step 6 (`?learn=1`, press Next to step 6; I found no step deep link) or the controls: unlink corners, move a boundary corner point. `just shot` cannot click, so for the warning either use the preview in a browser or add a step; I did not capture one.

## Doubts
- The en 390x844 lesson walk passed with the card present, so the phone viewport still uses BoardCards here; the phone sheet wiring is the phone stream's.
- `.ws-status-line.is-warning` reuses the note's `#8a4a35`; contrast not measured.
