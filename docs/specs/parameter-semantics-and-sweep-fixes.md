# Parameter semantics and sweep fixes

**Status:** slices 1 to 3 implemented 2026-11-30 (commits `00a98d87a`, `683b78ed4`, `5e9800356` before the publish rebase); D is deferred. O1 was settled by the owner on 2026-11-29: the sweep is removed (B2).
**Source:** [master review of 29 November 2026](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/master-review-2026-11-29/review.md), spec findings 1 to 5 and the two standards items on Coons and card clearance. Every finding was rechecked against the code at `799f3bb15`; none is fixed on master at `cbca8e75a`.
**Coordination:** agreed with the phone presenter stream ([phone graph workspace](phone-graph-workspace.md), task 09 step 3) on 2026-11-29. [File ownership](#file-ownership) records the split.

## Problem

The board workspace conversion replaced per-graph sliders with pucks declared by the graph. A range parameter can declare only `min`, `max` and one uniform `step`, and the puck uses that step for dragging, keyboard stepping and typed entry alike. Four kinds of knowledge the old sliders had are lost:

| Finding | Graph | What happens | Cause |
| --- | --- | --- | --- |
| 1 (P1) | binomial-normal, inscribed angle | Typing `0.1234` for p gives `0.12`; typing `12.5` degrees gives `13` | `parseEntry` snaps typed text to the drag step |
| 3 (P2) | Simson line | Right from `0.001` stays at `0.001`; typing `0.03` silently gives `0.05` | Nine non-uniform stops behind a uniform step of `0.001` |
| 4 (P2) | inscribed angle, Simson line | Left from 0 degrees stays at 0 | The declaration has no cyclic range |
| 2 (P2) | complex multiplication | An argument sweep moves the modulus from 1 to 1.09 | Each write re-snaps w to the grid and the next write reads the snapped modulus; the sweep leases only the argument |
| 5 (P2) | Simson line | A sweep keeps running after its puck is gone | `useSweep` stops only for reduced motion or a locked parameter |

Two more items come from the review's standards section: the Coons corner warning is declared as `status` lines that no card renders, and two graphs widen their own view box to work around the view director's zoom-out limit.

## Requirements

### A. Range semantics in the declaration

**A1. Optional fields on `RangeParameter`** (`src/graphs/base/declare/graphDeclaration.ts`). All three are optional; a declaration without them behaves as today.

- `entryDecimals?: number`. Typed entry is rounded to this many decimals instead of to `step`. Dragging and keyboard stepping still use `step`.
- `stops?: readonly number[]`. The ordered values the parameter can take. Dragging, stepping, typed entry and sweeps move only between stops; `step` is ignored for value selection.
- `cyclic?: true`. The range wraps: stepping below `min` continues from `max` and the reverse. `min` and `max` name the same position, as 0 and 360 degrees do.

**A2. Pure functions in `src/workspace/pucks/pucksModel.ts`.** The desktop puck and the phone rows call the same functions, so the rules cannot diverge.

| Function | Behaviour |
| --- | --- |
| `snapValue(value, p)` | Existing. Honours `stops` (nearest stop) and `cyclic` |
| `stepRange(value, p, direction, size)` | New. The next value for `direction` `1` or `-1` and `size` `'step'` or `'big'`. With `stops` it moves one stop (`'big'` moves to the stop nearest `value ± bigStep`, at least one stop). With `cyclic` it wraps. Otherwise it clamps |
| `parseEntry(text, p, whole)` | Existing. Rounds to `entryDecimals` when declared; with `stops`, a value that is not a stop returns the nearest stop with `snapped: true` |
| `entryDecimalsOf(p)` | New. The decimals a typed-entry field accepts and shows |

`RangePuck.tsx` and `PhoneParameterList.tsx` stop computing `value + stepKeyDelta(...)` themselves and call `stepRange`. `stepKeys.ts` keeps mapping keys to a direction and size.

**A3. Sweeps honour the same rules.** `rangeSweepValue` snaps through `snapValue`, so a sweep over `stops` lands only on stops. A cyclic parameter sweeps within its swing as today; it does not need to cross the wrap.

**A4. Graph declarations.**

- Binomial p: `entryDecimals: 4`. A typed `0.001` reaches the model as `0.001`.
- Inscribed angle t and Simson t: `cyclic: true`, `entryDecimals: 2`, matching the old `AngleSlider`.
- Simson offset: `stops: SIMSON_OFFSETS`. The binding no longer needs `nearestOffset`.
- Every other range parameter whose old slider had `fieldDecimals` finer than its step gets the matching `entryDecimals`. The worker lists them from `git show 6ccb234f8` for each converted graph and records the list in the task notes.

### B. Sweep lifecycle and coupled parameters

**B1. A sweep ends when its parameter leaves the declaration.** When the puck for a key unmounts, or the active declaration no longer lists the key, the sweep on that key is released. This covers a mode switch (Simson glider to exact) and a parameter that disappears by value (the complex argument when w becomes 0). Returning to the mode shows the value the sweep last wrote and a stopped control.

**B2. A sweep is not offered on a parameter that cannot be written alone.** `RangeParameter.sweep` accepts `false`. The two polar parameters of complex multiplication declare `sweep: false`, next to their existing `morph: false` and for the same reason: writing one moves the other through the 0.05 grid. See [O1](#owner-question) for the alternative.

### C. Status lines have a presenter

**C1.** A standalone body component `StatusBody` in `src/workspace/` renders `GraphDeclaration.status`, in the manner of `ReadoutsBody`. It keeps the announcement behaviour the old panel had (a polite live region; a warning tone is not announced more than once per change).

**C2.** The desktop renders `StatusBody` at the top of the Odčitki card, above the readout groups, so a warning sits next to the values it qualifies. A card shows only the lines with an outcome, tone `warning` or `success`, chosen by `outcomeStatusLines` in `StatusBody.tsx`. About 20 graphs also declare untoned lines; they are guidance sentences that Orodja already shows as help text, and the browser check of 2026-11-30 found the card repeating them (one with untypeset `z^n = w`). They stay out of the card. The phone presenter renders the same component at the top of the Razlaga tab in a lesson and of the Parametri tab while exploring; that wiring belongs to the phone stream.

**C3.** The Coons lesson smoke test asserts the visible status text at each step again, with the mismatch warning at step 6.

### D. Card clearance in the view director (deferred)

The correlation and summary-statistics graphs widen their follow box to compensate for the director's 2.2× zoom-out limit. Moving that knowledge into the director depends on the owner's open question about the limit (lesson mode, 2026-11-28) and touches `viewDirector.ts`, which the phone stream is changing in slice 3d. D is not part of this work. It gets its own spec after the owner answers and slice 3d is on master.

## File ownership

| Files | Owner | Notes |
| --- | --- | --- |
| `src/graphs/base/declare/graphDeclaration.ts` | this work | Optional fields only |
| `src/workspace/pucks/pucksModel.ts`, `RangePuck.tsx`, `ParameterPuck.tsx` | this work | |
| `src/workspace/sweep/**` | this work | |
| `src/inputs/stepKeys.ts` | this work | Only if the key mapping needs a direction and size form |
| `BinomialNormalGraph.tsx`, `InscribedAngleGraph.tsx`, `SimsonLineGraph.tsx`, `ComplexMultiplicationGraph.tsx`, `CoonsPatchGraph.tsx` | this work | Declarations and bindings |
| `StatusBody` (new), `BoardCards` | this work | `BoardCards` gets one render call |
| `tests/guided-lessons.smoke.spec.cjs` | this work | Coons block only |
| `src/workspace/phone/**` | phone stream | Switches `PhoneParameterList.tsx` to `stepRange` and renders `StatusBody` after this work publishes each |
| `viewDirector.ts`, `useViewDirector.ts`, `fitIntent.ts` | phone stream until 3d lands | Not touched here |
| `GuidedLesson.tsx`, `DemonstrationWorkspace.tsx`, `cardHost.ts` | phone stream | Not touched here |

Both streams publish to master. This work rebases onto `origin/master` before each publish and tells the phone handler the function and component names when slice 1 and slice 3 land.

## Slices

1. **Range semantics** (A1 to A4). Publishes first; the phone rows depend on its function names.
2. **Sweep lifecycle** (B1, B2). Independent of slice 1 except for `sweepModel.ts`; done after it to avoid two workers in one file.
3. **Status presenter** (C1 to C3).

## Acceptance criteria

- Unit tests in `pucksModel` cover `stepRange`, `snapValue` and `parseEntry` for a plain range, a range with `entryDecimals`, a `stops` range and a `cyclic` range, in both directions across each boundary.
- A rendered-control test types into the real puck and checks the value the model receives: binomial p `0.1234` and `0.001`; inscribed angle `12.5`; Simson offset `0.03` (reported as snapped to `0.05`).
- On the Simson offset, eight Right presses from `-0.2` visit all nine stops in order. On both angle pucks, Left from 0 gives 359 and Right from 359 gives 0.
- A sweep test starts the Simson angle sweep, switches to exact mode and back, and finds the sweep stopped and the angle unchanged after the switch.
- Complex multiplication shows no sweep control on either polar puck.
- The Coons smoke test reads the corner status from the page at every step and the warning at step 6.
- A screenshot of the Odčitki card with a status warning, at card width, is reviewed before C is accepted.
- `npx tsc --noEmit --pretty false`, lint, the focused unit suites and the production build pass. Smoke coverage: the five changed graph routes and the Coons lesson.

## Owner question

**O1. The complex argument sweep.** The spec removes the sweep from both polar pucks (B2). The alternative keeps it: the sweep leases both keys and rotates about the modulus it started with. The modulus would then not drift, but the displayed value would still flicker between nearby grid values (for example 1.00 and 1.03) during the sweep, because w stays on the 0.05 grid. Removing the sweep is the smaller change and shows nothing misleading. Owner, 2026-11-29: keep B2.
