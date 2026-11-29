# Slice 3f1 checks

- `just typecheck`: passed. `just lint src tests`: passed. `just build`: passed.
- `just unit src/workspace src/graphs src/learning`: 4 failed of 16928 under load. `LinearMapIteration.host` failed on a real
  consequence (its matchMedia stub matched every query, so the phone presenter replaced Orodja; fixed to match the reduced-motion
  query only). `RecursionCobwebGraph`, `DeBoorGraph` and `pointCountSceneLifecycle` timed out. Rerun of those four files plus
  `PlaybackRoutes` and `UserActionAvailability` alone: all passed.
- Browser (`3f1-check.cjs`, production preview on 4496, stopped afterwards): output in `3f1-checks-browser.txt`, 28 checks, all ok.
- Smoke: `tests/demonstration-motion.smoke.spec.cjs`, `library-picker.smoke.spec.cjs`, `lesson-graph-access.smoke.spec.cjs`
  first run 2 failed (picker tests that clicked the removed header button at 390 px), 20 passed, 3 skipped. After
  the fix, `demonstration-motion -g picker`: passed.
- Acceptance 9 search: `grep -rnE "matchMedia|max-width: ?700|max-height: ?500|is-phone|phone-|\(max-width" src/graphs src/learning/content`
  excluding `src/graphs/base/` and tests: only `src/graphs/compgeo/SweepSideLists.css:11` (`@media (max-width: 400px)`, a layout
  rule that predates the phone presenter, not the phone boundary) and a test helper.
