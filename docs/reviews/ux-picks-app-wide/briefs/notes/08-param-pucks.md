# 08 parameter pucks (spline-parameterization, uniform-parameterization)

Decisions
- spline-parameterization `Parameter α` + `Število točk`: pucks `param-alpha`, `param-count` (board). Justification: step
  "sp-alpha-sweep" (splineGuidedLessons.ts ~1117, "Z drsnikom α preleti ...") and the chapter prompt familyChapters.ts:85 naming both
  controls. The audit's keep for α was a text-match miss (the step says "drsnikom α").
- spline-parameterization `Skrij fiksne točke`: stays in Orodja (asks at splineGuidedLessons.ts:113/:492 are other demonstrations).
- uniform-parameterization `Parameter α`: stays. The flagged ask "Premikaj krmilnik α" (parameterizationGuidedLessons.ts:173) is in the
  weighted-parameterization lesson (already a puck); up-* steps only set α by scene action. Inventory entry carries the reason.

Files: SplineAlphaParametrizationGraph.tsx (+declaration test, ParamConstructionFirst.test.tsx), inventory 08-orodja-controls.{json,md}.
Red: param-alpha read +0.1 -> "expected 0.6 to be 0.5" in the declaration test.
Checks: tsc clean; lint parametrisations pass; graph-check spline-parameterization PASS (parity n/a, golden 1 passed, declaration 8);
parityGolden spline-parameterization passed (file __parity__/spline-parameterization.golden.json, unchanged); orodjaAudit guard passes;
unit curves+base+content+localization+FirstTask: 1 fail = BSplineBasisGraph.test.tsx (fuzz I5, other worker); build ok; smoke-lesson both ids passed.
Recipes (not recaptured): scripts/demonstration-preview-recipes.cjs:40 (fields Parameter α, Število točk), demonstration-preview-curve-motion.cjs:437
(control label 'Parameter α', kind range) now drive pucks. guidedExampleHighlights.ts names no controls: no inventory regeneration needed.
