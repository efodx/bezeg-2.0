# Lesson sweep, rounds 1-10 (stream B)

Scope (A, 2026-11-28): for every guided lesson step of the rounds 1-10 demonstrations, at 1440x900 and 1280x720 on a
production preview of lane-b, is the content the step is about under a card (Lekcija, Odčitki, Orodja, Legenda) or the
strip? Fix framing per lane rules (must marks, tight followView/watchedBox), one commit per family. List what only more
lesson-mode room would fix (owner question; never change the 2.2 zoom cap or the card layout).

Rounds: `docs/tasks/ux-picks-app-wide/08-convert-all-graphs.md:73-104`. Tooling: `scripts/lesson-crawl/crawl.cjs`
(`--base <url> --out <dir> <chapterId>... [--viewport 1280x720]`, chapter ids, not demonstration ids;
`scripts/lesson-crawl/REVIEWER-BRIEF.md`), `scripts/capture-guided-example-previews.cjs` (steps with Next/Back).
Do not touch `scripts/demonstration-*`, `capture-demonstration-previews.cjs`, `puck-control.cjs` (A owns them).

Growth at 1280: `briefs/notes/08-h13-board-legends.md:9,17,27` (analysis/growth y-axis title and leftmost bars under the
lesson card at 1280, step 2).

## Demonstrations and lesson files (src/learning/content)

- R1: bspline-blossom (bsplineBlossomGuidedLessons.ts:34), elevation (additionalGuidedLessons.ts:238), function-inverse (schoolFunctionGraphsGuidedLessons.ts:257)
- R2: root-finding (numericalMethodsGuidedLessons.ts:112), bezier-clipping (bezierClippingGuidedLessons.ts:70); functionGuidedLessons.ts: linear-function :30, trigonometric-functions :535, continuity :853, derivative :1108, definite-integral :1351, area-between-curves :1593, arc-length :1836
- R3: bspline-extraction (bsplineExtractionGuidedLessons.ts:32), interp-least-squares (interpolationLeastSquaresLesson.ts:42), reduction (degreeReductionGuidedLessons.ts:43)
- R4: bspline-insertion (bsplineInsertionGuidedLessons.ts:32), circle-construction (circleGeometryGuidedLessons.ts:420, 445, 652, 843), euler-method (numericalEulerGuidedLesson.ts:86)
- R5: bspline-nurbs (bsplineNurbsGuidedLessons.ts:38), fourier-coefficients (fourierCoefficientsGuidedLessons.ts:112), fourier-series (fourierSeriesGuidedLessons.ts:73)
- R6: isometries (isometriesFriezeGuidedLessons.ts:254; isometriesGuidedLessons.ts:511, 536, 561; isometriesRosetteGuidedLessons.ts:204), line-geometry (analyticLinesGuidedLessons.ts:643, 668, 699, 731; analyticLinesIntersectGuidedLessons.ts:297), linear-program (levelSetsGuidedLessons.ts:278)
- R7: projective-five-point (projectiveFivePointGuidedLesson.ts:65), quadrature (numericalQuadratureGuidedLesson.ts:84), recursion-growth (recursionGuidedLessons.ts:497, 522; recursionLogScaleGuidedLessons.ts:253)
- R8: projective-three-views (projectiveThreeViewsGuidedLesson.ts:58), triangle-solver (trigSolveGuidedLessons.ts:233; trigTriangleGuidedLessons.ts:415, 443), arc-length-param (arcLengthGuidedLessons.ts:47)
- R9: unit-circle (trigUnitCircleGuidedLessons.ts:385, 410), bspline-deboor (bsplineDeBoorGuidedLessons.ts:35), logistic-map (phasePortraitsGuidedLessons.ts:1101, 1121)
- R10: complex-euler (complexEulerGuidedLessons.ts:270), complex-reciprocal (complexMapsChapterLessons.ts:36), complex-roots (complexMapsChapterLessons.ts:90), contour-map (levelSetsContourGuidedLessons.ts:442, 466; levelSetsOptimizationGuidedLessons.ts:481, 509)

38 demonstrations, 57 guided lessons.

## Findings

### Phase 1 (measure and triage; no product fixes)

Tool: `node scripts/lesson-crawl/crawl.cjs --frames-only --cards --routes <route slugs> --viewport WxH ...` (new `--cards`
tests every visible point, non-numeric text and sampled curve/polygon/segment points against `[data-card-id]` rects and
`[data-puck-strip]`; `--routes` filters examples by graph route). Run script `.command-logs/sweep/run.sh`; raw output
`.command-logs/sweep/{1440x900,1280x720}/<chapter>/`; summary `node scripts/lesson-crawl/sweep-summary.cjs <dir> [minCurvePct=70]`,
output in `.command-logs/sweep/flags-<viewport>.txt`. Declared `must` marks are not readable from the DOM; the cross-check
with the graph declarations below is manual.

Counts (57 lessons, 818 frames each): 1440x900 flagged 265 frames / 129 steps, 66 steps after dropping curves under 70 %
covered; 1280x720 flagged 272 frames / 129 steps, 79 after the filter. Most are incidental: axis captions ("Re", "t (leta)"),
board texts that are not drawn (arc-length-param "t = ..., s(t) = ...", bspline-deboor "vozelni razpon", reduction error
texts: checked by screenshot, nothing visible under the card), long curves that cross a card (fourier-series, trig).
Real (checked by screenshot, 16 images): below.

Real findings

- recursion-growth, compound-interest lesson (route `analysis/growth`), steps 2-3 (more at 1280): the premica/krivulja
  (straight line vs compound curve) lies almost entirely under Lekcija and Odcitki at 1440 and at 1280; only a sliver between
  the cards is visible; the y-axis title "vrednost" and the leftmost axis sit under the lesson card (1440 and 1280).
  Fix class: (b) needs more lesson-mode room, plus (a) check: `GrowthGraph.tsx:646` must polyline already spans the data, so the
  director cannot place it clear of two wide cards. Entry `src/graphs/recursion/GrowthGraph.tsx:646`.
- recursion-growth, log-scale lesson, step 4 at 1280 (strip hit): the dots and line of ln y (the step's subject) sit on the bottom
  edge under the puck strip and the lesson card; the y range reads 8-28 while the data is near 7.4. Step 3 dots under the lesson
  card at both viewports. Fix class: (a) framing, tighter y window on the ln y data; `GrowthGraph.tsx:648` (must polyline of
  ns, lnY) is not honoured by the view, so look at the view fit for the log panel first.
- recursion-growth, sequences lesson, step 6 (geometric, q = 0.6), both viewports: the first bars (largest terms) are under the
  lesson card and cut by the strip, and the axis captions "a_k"/"k" are under Lekcija/Legenda. Fix class: (a) framing,
  `GrowthGraph.tsx:642` must polyline; (b) if the polyline fits already.
- logistic-map and bifurcation lessons (route `phase-portrait` logistic), step 4 and step 5 at 1440 and 1280: the period-4 and
  chaos part of the bifurcation diagram (r above 3.4, the step's subject) is under Odcitki; "r = 4" caption under the card.
  Fix class: (a) must box is the whole diagram `LogisticMapGraph.tsx:837` (box 0..diagramX(max)), so it is already declared; the
  cards win => (b) needs more lesson-mode room, or a narrower lesson `followView` that keeps the r range 3-3.6 clear.
- definite-integral lesson, step 5 at 1280: the right end `b = 2*pi` (the point and its label) is under Odcitki; the step is
  about the full [0, 2pi]. Fix class: (a) `DefiniteIntegralGraph.tsx:295` already marks a and b as must; with cards both sides
  the window is too narrow => (b) at 1280 (OK at 1440).
- arc-length (functions-and-calculus) step 5 at 1280: point B under Odcitki. Same class as definite-integral, (b) at 1280.
- fourier-coefficients lesson, steps 1-7 at 1280 (point P57/P64/P66 and the right half of the plot under Odcitki, the
  b_1 bars on x above 2): no must marks declared in `FourierCoefficientsGraph.tsx`; fix class (a): add a must box over
  the plotted [-pi, pi] so the director fits it (check the fit leaves the right half visible; may need (b)).
- linear-program lesson, step 6 (both viewports; the constraint labels "Pogoj 1" under the lesson card, "Pogoj 2" under
  Odcitki, step 1-5 "Pogoj 1: x + 2y <= 8" under Odcitki): labels only; the feasible polygon and the vertices are clear.
  Fix class: (a) minor, label offsets; low severity.
- arc-length-param lesson, step 2: nothing covered but the curve is about 80 px across (the y range is -7..12 for a curve
  height 3); framing (a) `ArcLengthParametrizationGraph.tsx:506`: too generous window, not a card problem. Out of this
  sweep's scope; recorded only.

Not real after screenshot: least-squares step 2 ("curve 100 %" is an off-screen residual curve; data points clear),
complex-reciprocal/complex-roots "Re" axis caption, contour-map "Začetek (2, 1)" text (not viewed; text only, step 1).

Phase 1b (visual triage of the remaining flagged families, `.command-logs/sweep/phase1b-verdicts.md`): 14 steps, 0 real.
reduction 1-7 (Odčitki text rows only; step 3: expanded Odčitki clipped by Orodja below "Največja napaka" — card
layout, for A), bspline-deboor 1-6 (undrawn text), contour-map descent step 1 at 1440 (start point touches Odčitki edge,
visible).

DONE: crawl change, both viewports for all 57 lessons, 16 screenshots. UNVERIFIED: the steps of each family were judged from
one representative frame (the same step repeats the same layout across its parts); remaining flagged steps are in
`.command-logs/sweep/flags-*.txt` and were not individually opened; contour-map, euler, circle and complex families flagged
nothing beyond axis captions. NEXT: fix the framing items (a) in separate commits per family, ask the owner about (b).

### growth fix

Cause (not the must polyline): the director fits the graph's stored intent when the graph wrote it in the same state (`intentWonAt`), so a
declared `followView` alone changes nothing; the intent of `GrowthGraph` was the panel box with x = -0.1(N+1) .. N+1.2, and the director shrinks
a box at most 2.2 times, so 0..N could not land in the 420 px between Lekcija and Odcitki at 1280 (data 478 px). Fix: `boxOf` (the panel window,
used for the intent, the opening window and `followView`) now takes x from `followWindow(box, from, to)` (`growthScene.ts`: data with 0.27 / 0.23 of
its width of room left / right, so data = 1/1.5 of the window); y unchanged. `GrowthGraph.tsx` declares `followView: this.followBox()` (= the panel box).
Test: `GrowthGraph.declaration.test.tsx` "the followed window keeps the data between the cards of a lesson" (3 cases, red with pads 0.05, green with
0.27/0.23); the opening-window test in `GrowthGraph.test.tsx` now expects x -2.7 .. 12.3.
The crawl counts are not a fair measure here: `settle` does not wait for the view glide, so its growth frames are mid-glide (counts 1280:
card-covers 45 -> 44, points-offscreen 5 -> 7; 1440: 40 -> 36, 5 -> 6). Settled views (probe, 1500 ms after each Next, script
`.command-logs/sweep/growth-fix/probe.cjs`, shots `.command-logs/sweep/growth-fix/{before,after}/`): compound steps 2-3 the straight line and the
compound curve are wholly between the cards and "vrednost" is clear at 1280 and 1440; log-scale step 3-4 dots at y about 7 are clear of strip and
card at 1280 (y window -11 .. 14, not 8-28, which was the glide); sequences step 6 first bars and a_k caption clear. Left as "needs room":
the y-axis tick labels left of the axis sit at the edge of Lekcija in step 3 at 1280 (a few px); the negative half of the y axis (-1000, -4)
runs under the puck strip (empty axis only); the data fills about 1/3 of the board width in lessons (director cap 2.2).
Checks after the last edit: `just unit src/graphs/recursion` pass, `just unit src/learning` pass, `npx tsc --noEmit` clean, `just lint` pass,
`just build` pass, `just smoke-lesson recursion-growth` pass; graph-check see the report.

### fourier / integral fix

fourier-coefficients (real): no marks beyond the sampled plot ("nice"), and the stored window x -4.4..4.4 shrinks at most 2.2 times, so the plot
[-pi, pi] (data 0.71 of the window) was 398 px between cards of 410-420 px and sat on the Odcitki edge. Fix: `FourierCoefficientsGraph.tsx` `BOARD_VIEW`
x -5.5..5.5 (plot = 1/1.75 of the window) and `functionPanel` declares `must` (-pi,0), (pi,0), f at both ends. Test `FourierCoefficientsGraph.declaration.test.tsx`
"the stored window keeps the plot between the cards of a lesson" (3 cases: red before, green after). Free-mode user impact: the opening window is
wider (x +-5.5 instead of +-4.4), the plot is smaller; decay view uses the same window. Settled (1800 ms after each Next) at 1280x720 the window
is x -12.64..11.56 and the plot ends are clear of Lekcija and Odcitki in steps 1-3 (shots `.command-logs/sweep/fix2/after/fc{1280,1440}-f*.png`;
before shots `before/fc1280-f1.png`: right end under Odcitki).
definite-integral and arc-length step 5: NOT real when settled. The crawl samples mid-glide; settled at 1280x720 (probe 1800 ms after Next) b = 2 pi
(x 803) and its label end at 825, Odcitki begins at 853 (definite-integral), B at 803, Odcitki at 939 (arc-length); both clear at 1440 as well.
No change made; shots `before/{di,al}1280-f*.png`, `after/{di,al}1440-f*.png`. Needs room: none.

Probe limitation (A, 2026-11-28): graph-check probe fails on `valueWidthDrift null` for growth and fourier-coefficients; it is the unimplemented placeholder at `scripts/probe/probe.cjs:291` ("needs pucks"), not a measured drift.

### logistic / linear-program fix

Both findings confirmed on settled frames (probe at 1280x720, 1800 ms after Next; shots `.command-logs/sweep/fix3/before*`, after `fix3/after`).
- logistic-map and bifurcation, steps 4-5 (route `analysis/logistic-map`): the director fits the stored window x -0.1..2.9 shrunk 2.2 times (to 559 of 1230 px), so the
  diagram (x 1.3..2.8) from r about 3.3 on stood under Odcitki. No lesson action sets the view, so the fix is room in the opening window: `VIEW_BOX` is now
  -0.6..3.4 (content 0.7 of the width, centred), `LogisticMapGraph.tsx:63`. Settled after: both panels and r = 2,5 / 3 / 4 between the cards at 1280 and 1440, window -3..5.8. Free mode: the opening window is wider, the plot 25 % smaller.
  Test `LogisticMapGraph.declaration.test.tsx` "keeps both panels between the cards" (real fitIntent and coveredMarks, two viewports), observed red with the old window.
- linear-program, constraint names (all steps): the placer knew nothing of the cards, so "Pogoj 1" ended under Odcitki/Orodja. The names are now placed in a second pass
  after the vertex texts, with the outer thirds of the board (`LESSON_BAND` 0.34..0.67) and the placed texts as blocks, and with anchors in the middle third first
  (`LinearProgramGraph.tsx:414-418`). Free mode: names cluster in the middle third of the board when the line crosses it. Test `LinearProgramLabels.test.tsx` "keeps to the middle
  of the board" (red with a band of 0..1). Step 6 and step 1 settled shots at 1280 and 1440 show every name between the cards, on or beside its line.
