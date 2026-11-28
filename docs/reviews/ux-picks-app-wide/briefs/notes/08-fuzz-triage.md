# Task 08: fuzz triage (I5 and I4 failures of the h15 run)

Dev server `http://127.0.0.1:4483/bezeg-2.0/`, 30 steps per seed. Reruns: `.command-logs/w08f-{a,b,c,d}` (failing seeds on the
unchanged fuzzer), `.command-logs/w08f-r{1..4}` (5 seeds per route after the fuzzer fix).

## Causes

The reported failures are values the step legitimately changes through a dependency the fuzzer did not model; the fix is in the
fuzzer (`scripts/fuzz/fuzz.cjs`, `scripts/fuzz/inv.cjs`, README "Invariants"). Once those were modelled, one real bug surfaced in
bspline/basis (below, "Bug").

| Route | Shrunk case | Cause | Kind |
|-|-|-|-|
| probability/binomial-normal | `pdrag:p0` (n dragged to 1) | k is declared `max: n` (`BinomialNormalGraph.tsx:262`); k 9 clamps to 1 | clamp onto moved bound |
| combinatorics/counting | `pkey:p0 ArrowDown` (n down) | k's range is `kRange()` from n (`CountingTreeGraph.tsx:1015`); k 7 clamps to 6 | clamp onto moved bound |
| curve-geometry/descent | `ptrack:p1` (radius) | the time is declared `max: d.tEnd` (`DescentGraph.tsx:994`); a shorter run clamps it with a notice (`reconcileTime`, :761) | clamp onto moved bound |
| bspline/basis | `pbtn:p1` (degree) | t is read as `clampToDomain` of the new knot domain (`BSplineBasisGraph.tsx:280`, range :345); 2,74 clamps to 3 | clamp onto moved bound |
| bspline/deboor | `count:n0` (degree) | a degree change rebuilds the knot vector (`DeBoorGraph.tsx:257`); the knot rows change length, so `n11` is another row | positional number fields reshaped |
| rational/circlen | `pkey:p0` (piece count) | `setN` regenerates every control point (`RationalBezierCurveCircleGraphN.tsx:97`); the shown piece's point rows keep their count but all values are generated from n | coupled fields |
| functions/unit-circle | `pkey:p0 Shift+ArrowRight` | Orodja's "multiple of pi" field is `state.angle / 360` (`UnitCircleGraph.tsx:669`), the angle puck in another unit | coupled field |

## Fuzzer model fix (why the fuzzer, not the graphs)

The fuzzer's I5 compared every untouched control by position with no notion of a range that follows another parameter. The
declarations already express these dependencies (a `max` computed from another parameter) and the pages show them as the
controls' `min`/`max` and `aria-valuemin`/`aria-valuemax`. Changes:

- Sampler records each control's shown range and the number of visible number fields (`fuzz.cjs` SAMPLER).
- `checkI5` exempts a value that moves onto a bound that moved, from outside the new range (tolerance: half a unit of the shown
  value's last decimal). Any other move still fails (selftest cases: value inside the moved bound, bound unchanged).
- Number fields are not compared across a write that changes how many show (positional keys name other fields then).
- `functions/unit-circle` and `rational/circlen` join `COUPLED_FIELDS` (the pi field mirrors the angle puck; the circle's points are
  generated from n; the pucks stay checked).
- I5 and the field count compare from the last frame before the step: a click can block the page until its re-render, so the first
  frame inside the window may already show the new fields or the new bound (seen on deboor seed 1 and basis seed 3 with `FUZZ_DEBUG=1`,
  which now adds the step's frames to a failing I5 trace).

Red/green: `node scripts/fuzz/inv.cjs` adds four I5 cases; the clamp case fails on the old `checkI5` (it flagged any move), passes now.
The shrunk browser cases above failed on the old fuzzer (reruns `w08f-a..d`).

## Bug: bspline/basis kept a hidden t

Seed 3, step 12 (`pbtn:p1`, degree 3 -> 2 on the uniform vector): t moved 3 -> 2 though 3 lies in the new domain [2, 4]. The state kept
a raw t outside the domain (from before an earlier narrowing; the puck showed it held at the edge), and widening the domain brought it
back. Fix: `setDegree`/`setClamped` store the shown t held in the new domain (`heldT`, `BSplineBasisGraph.tsx` after `setClamped`).
Knot drags and typed knots keep the old behaviour (a drag crossing t and back restores it; not reached by the fuzzer).
Test `BSplineBasisGraph.test.tsx` "a narrower domain holds t at its edge ...": red `expected 2 to be 3`, green after the fix.
Not changed: de Boor's t puck reads the raw `state.t` while its range follows the knot domain; it passed 5 seeds, not investigated further.

## I4

`useNotesDisclosure is not defined` (kinematics, clt, cross-ratio) and the HTTP 500 resources (rational-extrapolation, linear,
mean-value) did not recur: the import is in place (`ReadoutsBody.tsx:7`), and all six routes passed 5 seeds. Mid-edit dev sources.

## Results (final fuzzer, dev server 4483, 5 seeds x 30 steps, `.command-logs/w08f-z1..z4`)

All 13 routes 5/5: bspline/basis, bspline/deboor, rational/circlen, curve-geometry/descent, functions/unit-circle,
probability/binomial-normal, combinatorics/counting, curve-geometry/kinematics, probability/clt, projective/cross-ratio,
rational/rational-extrapolation, functions/linear, analysis/mean-value.

Checks: `just unit src/graphs/curves/bspline` 20 files / 395 tests pass; `npx tsc --noEmit` clean; `just lint` on the four changed
files passes; `just graph-check bspline-basis --route /bspline/basis` PASS (contract, parity, golden, declaration, shared; browser
skipped); `node scripts/fuzz/fuzz.cjs --selftest` 16 ok. Not run: browser smoke specs for bspline/basis, `FirstTask`, preset round trip.
