# Brief: phone parameter rows use the shared range semantics (handoff-v13)

**Role:** `bezeg-worker`, edit permission in `C:\Users\1337Hacker\Desktop\bezeg-2.0\.claude\worktrees\phone-workspace` (branch `phone-workspace`, rebased on master with fd0e251a7). Owned paths: `src/workspace/phone/params/**` only. Do not edit `src/workspace/pucks/**`, `src/inputs/**` or graph files. Commit explicit paths. Never push. Stop servers you start.

**Goal.** The master-review stream landed shared range semantics (spec `docs/specs/parameter-semantics-and-sweep-fixes.md`, slice 1, commit fd0e251a7). The phone rows (`PhoneParameterList.tsx`) still compute steps themselves, so stops, cyclic ranges and per-parameter typed precision diverge on phones. Switch them to the shared functions:

- `src/inputs/stepKeys.ts` `stepKeyMove(event, horizontal)` → `{direction, size}` or undefined, then `stepRange(value, p, direction, size)` from `src/workspace/pucks/pucksModel.ts`, in place of `value + stepKeyDelta(...)`. Home/End stay min/max. The − and + buttons use `stepRange(value, p, ±1, 'step')`.
- `snapValue` and `parseEntry` now take `RangeRules`: pass the whole RangeParameter, never a `{min,max,step}` pick.
- The value field shows and accepts `entryDecimalsOf(p)` decimals.
- Drag: the relative drag (`fineness.ts`) produces a raw value; snap it with `snapValue(raw, p)` so stops and cyclic wrap apply (for a cyclic range a drag past the end wraps; decide the least surprising behaviour for a drag and explain it).
- If the rows offer an undo for jumps, use `isRangeJump(from, to, p)`.

## Checks (observed failure first)

- Unit tests in `src/workspace/phone/params/`: a `stops` parameter steps one stop per key and per +/−; a `cyclic` parameter wraps on + at max; typed entry respects `entryDecimals` (e.g. binomial p accepts 4 decimals); drag on a cyclic range behaves as you chose. Find real parameters for these (Simson offset has stops; inscribed t, Simson t, inversion theta, linear-map angle are cyclic with entryDecimals 2; binomial p has entryDecimals 4) and test at least one through the real graph's declaration.
- `just unit src/workspace/phone src/workspace/pucks`; `just typecheck`; `just lint src/workspace/phone`.
- One browser check at 390×844 (production `just build` + `just preview 4499` in the background) on a cyclic and a stops route: keys, +/−, typed entry; no console errors.

## Return

≤200 words: changes, the drag decision, check results, commit hash, gaps. Notes (if any) to `docs/reviews/phone-workspace/notes/semantics-switch.md`, no trailing whitespace.

Commit attribution lines:

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UfEZWMv7fpAaCBLBHd3Wkc
