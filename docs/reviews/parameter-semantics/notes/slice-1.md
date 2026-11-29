# Slice 1: range semantics (worker note)

Spec: `docs/specs/parameter-semantics-and-sweep-fixes.md` section A. Status: implemented, uncommitted.

## Names for the phone stream

`src/workspace/pucks/pucksModel.ts`: `snapValue(value, p)`, `stepRange(value, p, direction, size)`, `parseEntry(text, p, whole?)`,
`entryDecimalsOf(p)`; also new `isRangeJump(from, to, p)` (undo offer: more than one step, or more than one stop) and the type `RangeRules`.
`src/inputs/stepKeys.ts`: new `stepKeyMove(event, horizontal?)` returns `{direction, size}`; `stepKeyDelta` is unchanged.

## Decisions

- `rangeDecimals` (display) is now `maxDecimals ?? max(decimalsOf(step), entryDecimals ?? 0)`; an explicit `maxDecimals` still wins.
  So bisection and root finding (maxDecimals 3, entryDecimals 9) accept 9 decimals typed but show 3; widening the display to 9 would make the puck very wide.
- Cyclic: `snapValue` wraps a value outside [min, max] and keeps 360 as typed; `stepRange` wraps into [min, max) so 359 +1 = 0 and 0 -1 = 359.
- Stops: a value halfway between two stops goes to the upper one (0.03 -> 0.05 on the Simson offsets; a plain nearest rule gave 0.01).
- The Simson binding keeps `nearestOffset`: `graph.parameters.write` (lessons, the declaration test) can still send off-stop values. The puck no longer needs it.
- The drag ruler ticks stay evenly spaced round numbers; with stops the drag lands on stops only but the ticks are not at the stops.
- Inscribed t and Simson t `maxDecimals` raised 1 to 2 so a typed 12.25 shows as typed.

## entryDecimals added (old `fieldDecimals` finer than the step)

| Graph | key | step | entryDecimals |
| --- | --- | --- | --- |
| binomial-normal | binomial-p | 0.01 | 4 |
| inscribed angle | inscribed-t | 1 | 2 (+ cyclic) |
| Simson line | simson-t | 1 | 2 (+ cyclic) |
| inversion | inversion theta | 1 | 2 (maxDecimals 1 to 2) |
| linear map | linear-map-test-angle | 1 | 2 |
| bisection | bisect-a, bisect-b | 0.1 | 9 |
| root finding | root-x0, root-x1 | 0.1 | 9 |
| Taylor | taylor-x (step 0.01), taylor-center (step 0.05) | | 4 (= PRECISE) |

12 parameters in all. Not added, with reason:
- complex multiplication w modulus and argument (old fieldDecimals 4): the model snaps w to its 0.05 grid, so a finer entry would only be re-snapped; left for slice 2 and the owner question O1.
- sequence limit (old 2, step now 0.01), kinematics fields (old fieldDecimals equal to maxDecimals): not finer than today's step.
- unit circle angles (old AngleSlider, 2): the model snaps to half degrees, so finer entry is refused by the model.
- Not done, suggested: `cyclic: true` for inversion theta and the linear-map test angle (both were AngleSliders; Left from 0 sticks there too, spec lists only inscribed and Simson).

## Tests

New: `pucksModel.test.ts` "range semantics" (5 cases); host tests in `BinomialNormalGraph.host.test.tsx` (p 0.1234, 0.001),
`InscribedAngleGraph.host.test.tsx` (12.5, wrap), `SimsonLineGraph.host.test.tsx` (nine stops in order, 0.03 snapped notice, t wrap).
Pre-fix observation: with the three graph declarations reverted to HEAD (model and puck changes kept) the four host tests failed
(`.command-logs/control-semantics/prefix.log`); the model unit tests could not run before the change (the functions did not exist).
No existing test was changed.
