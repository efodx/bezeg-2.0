# Slice 2: sweep lifecycle and coupled parameters

Changes
- `sweeps.ts`: `Sweeps.attach(key)` counts the pucks on show per key; when the last goes, a microtask stops the sweep unless a puck attached again. `start` refuses a range with `sweep: false`.
- `useSweep.ts`: attaches in an effect; offers no control for `sweep: false`.
- `graphDeclaration.ts` (`RangeParameter.sweep`): also `false`. `sweepModel.ts` reads it through `parameter.sweep || undefined` (fan.ts goes through `planRangeSweep`, so needs no change). CountParameter: unchanged (no sweep field; not needed).
- `ComplexMultiplicationGraph.tsx`: `sweep: false` on both polar parameters.
- `RangePuck.tsx`: value box width is `max(widestChars, fmt(value).length)`.

Choice for B1: the puck is the one thing that is gone in every case (the strip itself unmounts when no puck remains, and BoardCards is out of scope, so a strip-level reconcile would miss the Simson exact mode). The microtask deferral lets a same-commit remount (StrictMode replay, strip re-layout, same key across lesson steps) keep the sweep. A puck gone for a full commit then returning does stop the sweep (accepted).

Pre-fix failures observed: Simson host test (angle ended at 51, expected 175 at the switch); sweepPuck "takes its sweep with it" and "offers no sweep when declares none"; complex host polar test; pucks width test (5.4 vs 5.4). The remount test passes pre-fix by design (regression guard).
Tests changed: Simson test drops a queue-empty assertion (the host's own rAFs are in the mocked queue).

lp-sweep (8 -> 7 after a refused typed entry): not reproduced, no test. RangePuck.submitEntry on a parse refusal only sets a notice and returns before any write; lp-sweep binds `setSweep` through the arbiter (LinearProgramGraph.tsx:782). Nothing in pucks/ or sweep/ writes on refusal; likely candidates are a stray ArrowDown/wheel step on the focused puck (entry stays open on refusal) or the Orodja slider (`PuckOwned`) in the fuzzer sequence. Unfixed.
