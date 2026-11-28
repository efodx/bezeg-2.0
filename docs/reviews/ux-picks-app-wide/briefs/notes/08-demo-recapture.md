Demo recapture (h15): HANDOFF, partial. Nothing published; no poster, clip or manifest changed; 21 ids stale per .command-logs/h15-stale-ids.cjs plus convexity.
Done (scripts only): observers read pucks (concept-motion, analysis-motion); recipes.cjs button reveal + waves label; motion.cjs Farin label; curve-motion.cjs circle count puck + extrapolation step 0.01; analysis-motion light settle for area-between-curves/extrema; clip rows lightSettle for prob-density, prob-binomial-normal, unit-circle, convexity (convexity step 0.01, label 'Točka dotika t'); accumulation pi checkpoint 3,14 (concept-motion.cjs + its test); puck-control.cjs revealInTools waits for the Orodja fold; capture script captures in PREVIEW_RECAPTURE_IDS order. node tests 35 pass.
Remaining: (1) retry for the intermittent extrema poster/clip first-frame mismatch (about 660 anti-aliased pixels along the parabola): in capture-demonstration-previews.cjs the poster loop is lines ~683-821, the first/last-frame check ~837-843. Plan: on mismatch, recapture that id's poster and clip (fresh context) up to 2 more times, logging each retry, keeping exact equality; not started. (2) Run the batch with PREVIEW_RECAPTURE_VERIFIED_PRESENTATION=1 PREVIEW_RECAPTURE_PRESERVE_SOURCE_PROVENANCE=1 PREVIEW_BASE_URL=http://127.0.0.1:4474/bezeg-2.0 and ids extrema,complex-reciprocal,complex-roots,accumulation,sequence,uniform-convergence,prob-density,prob-binomial-normal,prob-clt,definite-integral,area-between-curves,unit-circle,lattice-paths,counting-tree,curve-comb,recursion-growth,contour-map,extrapolation,rational-extrapolation,rational-subdivision,farin,circle,convexity (about 12 min; a stale stored clip, like convexity was, only surfaces in the final validation). (3) Then stale lister 0, node tests, provenance comparison, changed paths here.


## h15 worker 2

Published 41 ids (poster and clip each) with PREVIEW_RECAPTURE_IDS from .command-logs/h15-demo-batch.sh into scripts/demonstration-previews/manifest.json: the 23 earlier ids plus 18 stored clips captured from older clip rows (inscribed-angle, simson-line, function-inverse, curve-evolute, curve-envelope, curve-parametric, curve-curvature, projective-pole-polar, conic-focal, interp-runge, geometric-series, point-in-polygon, hull-robustness, linear-map, linear-program, mechanics-descent, curve-kinematics, complex-euler). The waves row went back to its inspector label 'Faza 2. vala v stopinjah' (its board conversion was dropped), which matches its stored clip, so waves was not recaptured. Seven rows took lightSettle (preflight "Target crashed"). Both stale listers (h15-stale-ids.cjs for recipes, h15w2-stale-rows.cjs for clip rows) print 0.

Changed poster and clip paths (82, all modified, none new):

- src/images/demonstrations/catalog/accumulation.png
- src/images/demonstrations/catalog/accumulation.webm
- src/images/demonstrations/catalog/area-between-curves.png
- src/images/demonstrations/catalog/area-between-curves.webm
- src/images/demonstrations/catalog/circle.png
- src/images/demonstrations/catalog/circle.webm
- src/images/demonstrations/catalog/complex-euler.png
- src/images/demonstrations/catalog/complex-euler.webm
- src/images/demonstrations/catalog/complex-reciprocal.png
- src/images/demonstrations/catalog/complex-reciprocal.webm
- src/images/demonstrations/catalog/complex-roots.png
- src/images/demonstrations/catalog/complex-roots.webm
- src/images/demonstrations/catalog/conic-focal.png
- src/images/demonstrations/catalog/conic-focal.webm
- src/images/demonstrations/catalog/contour-map.png
- src/images/demonstrations/catalog/contour-map.webm
- src/images/demonstrations/catalog/convexity.png
- src/images/demonstrations/catalog/convexity.webm
- src/images/demonstrations/catalog/counting-tree.png
- src/images/demonstrations/catalog/counting-tree.webm
- src/images/demonstrations/catalog/curve-comb.png
- src/images/demonstrations/catalog/curve-comb.webm
- src/images/demonstrations/catalog/curve-curvature.png
- src/images/demonstrations/catalog/curve-curvature.webm
- src/images/demonstrations/catalog/curve-envelope.png
- src/images/demonstrations/catalog/curve-envelope.webm
- src/images/demonstrations/catalog/curve-evolute.png
- src/images/demonstrations/catalog/curve-evolute.webm
- src/images/demonstrations/catalog/curve-kinematics.png
- src/images/demonstrations/catalog/curve-kinematics.webm
- src/images/demonstrations/catalog/curve-parametric.png
- src/images/demonstrations/catalog/curve-parametric.webm
- src/images/demonstrations/catalog/definite-integral.png
- src/images/demonstrations/catalog/definite-integral.webm
- src/images/demonstrations/catalog/extrapolation.png
- src/images/demonstrations/catalog/extrapolation.webm
- src/images/demonstrations/catalog/extrema.png
- src/images/demonstrations/catalog/extrema.webm
- src/images/demonstrations/catalog/farin.png
- src/images/demonstrations/catalog/farin.webm
- src/images/demonstrations/catalog/function-inverse.png
- src/images/demonstrations/catalog/function-inverse.webm
- src/images/demonstrations/catalog/geometric-series.png
- src/images/demonstrations/catalog/geometric-series.webm
- src/images/demonstrations/catalog/hull-robustness.png
- src/images/demonstrations/catalog/hull-robustness.webm
- src/images/demonstrations/catalog/inscribed-angle.png
- src/images/demonstrations/catalog/inscribed-angle.webm
- src/images/demonstrations/catalog/interp-runge.png
- src/images/demonstrations/catalog/interp-runge.webm
- src/images/demonstrations/catalog/lattice-paths.png
- src/images/demonstrations/catalog/lattice-paths.webm
- src/images/demonstrations/catalog/linear-map.png
- src/images/demonstrations/catalog/linear-map.webm
- src/images/demonstrations/catalog/linear-program.png
- src/images/demonstrations/catalog/linear-program.webm
- src/images/demonstrations/catalog/mechanics-descent.png
- src/images/demonstrations/catalog/mechanics-descent.webm
- src/images/demonstrations/catalog/point-in-polygon.png
- src/images/demonstrations/catalog/point-in-polygon.webm
- src/images/demonstrations/catalog/prob-binomial-normal.png
- src/images/demonstrations/catalog/prob-binomial-normal.webm
- src/images/demonstrations/catalog/prob-clt.png
- src/images/demonstrations/catalog/prob-clt.webm
- src/images/demonstrations/catalog/prob-density.png
- src/images/demonstrations/catalog/prob-density.webm
- src/images/demonstrations/catalog/projective-pole-polar.png
- src/images/demonstrations/catalog/projective-pole-polar.webm
- src/images/demonstrations/catalog/rational-extrapolation.png
- src/images/demonstrations/catalog/rational-extrapolation.webm
- src/images/demonstrations/catalog/rational-subdivision.png
- src/images/demonstrations/catalog/rational-subdivision.webm
- src/images/demonstrations/catalog/recursion-growth.png
- src/images/demonstrations/catalog/recursion-growth.webm
- src/images/demonstrations/catalog/sequence.png
- src/images/demonstrations/catalog/sequence.webm
- src/images/demonstrations/catalog/simson-line.png
- src/images/demonstrations/catalog/simson-line.webm
- src/images/demonstrations/catalog/uniform-convergence.png
- src/images/demonstrations/catalog/uniform-convergence.webm
- src/images/demonstrations/catalog/unit-circle.png
- src/images/demonstrations/catalog/unit-circle.webm

## h15 worker 3

Recaptured bernstein and complex-multiplication (poster and clip) on 4474 with .command-logs/h15w3-demo-batch.sh; both stale listers print 0. Rows: recipes.cjs:13 bernstein now `field('Stopnja n', 3, 'number')` (the count puck's spoken name carries the symbol, plain 'Stopnja' was not found); :14 complex-multiplication now `toggle('Zmnožek'), toggle('Loki')`; curve-motion.cjs:229 bernstein checkpoints drive 'Stopnja n' 3/4/3. motion.cjs complex-multiplication check: the board caption lines ("z = ..., w = ...") no longer exist (captionPlainLines is empty), so that text assertion was dropped; the drawn z, w, zw points stay checked. Guided example bernstein.degree-comparison is `kind: 'start'` with no control label; `just unit src/learning/chapter` green, so no inventory regeneration or guided capture. node --test (121) pass; smoke-built demonstrations --grep provenance passed.

rational-elevation (after 72e97f09d): no row edit needed. The recipe's `toggle('Kontrolni poligon')` falls back to the base polygon puck automatically, and motion.cjs:1869-1871 press only Krivulja1/Uteži/Prekliči izbiro, not the polygon. Both listers were already 0. Recaptured the id anyway (exit 0, listers 0); node tests 121 pass; smoke-built provenance passed after a rebuild (first run failed on a stale build).
