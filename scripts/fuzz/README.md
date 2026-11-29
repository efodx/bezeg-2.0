# Interaction fuzzer

Drives the workspace of a running dev server with random learner interactions and checks five invariants
(`docs/specs/parameter-writes.md`, acceptance 4). Run it against the **dev server**: the strict dev store throws
`UntaggedWriteError` for an untagged write, which I4 reports as a page error. The handler wires `just fuzz` to
`node scripts/fuzz/fuzz.cjs <args>`.

```
node scripts/fuzz/fuzz.cjs --base http://127.0.0.1:4482/bezeg-2.0/ --route analysis/taylor --route functions/transformations --seeds 5
node scripts/fuzz/fuzz.cjs --base <url> --lesson analysis/taylor --seeds 5      # opens "Spoznaj to demonstracijo" first
node scripts/fuzz/fuzz.cjs --base <url> --route analysis/taylor --seed 2 --steps 40
node scripts/fuzz/fuzz.cjs --base <url> --replay scripts/fuzz/cases --repeat 5   # a case file or a directory
node scripts/fuzz/fuzz.cjs --base <url> --route analysis/taylor --seeds 1 --inject-stale   # must fail I1
node scripts/fuzz/fuzz.cjs --selftest                                              # checker on synthetic series, no browser
```

Options: `--seeds N` runs seeds 1..N, `--seed S` one seed, `--steps K` (default 30), `--repeat R` (replay, default 5),
`--out <dir>` (default `.command-logs/fuzz/`). One summary line per route (`route seeds N passed P/N failed F`); exit 1
on any invariant failure or any replay case that did not pass every repeat. A failing seed writes
`fail-<route>-<seed>.json` (full trace) and a shrunk `min-<route>-<seed>.json` (replay with `--replay`) to the out dir.

Readiness: a route counts as mounted when `[data-navigation]`, an `input[type=range]`, or the shared `.workspace-board-stage`
is present (`MOUNTED` in `fuzz.cjs`). 2D routes match on navigation and sliders; surface routes such as `patches/coons` have
no navigation and can have no sliders, so they match on the board stage. A route that never mounts is reported `INVALID`
(launch timeout after 20 s), not `FAIL`.

## Actions

Inspector sliders (pointer drag, click on the track, arrow keys, typed entry in the slider's number field, typed
values aligned to the slider step so an integer-step parameter never gets a decimal), count setters (plus and minus),
playback Play/Pause where the graph has it, board point drags, board pan and wheel, lesson Back/Next, Esc, and rests.
Pucks (`.puck-strip .puck-host[data-puck-key]`, keyed `p<i>` by position and sampled from `aria-valuenow`): `pkey` (arrows, Shift+arrows,
PageUp/PageDown, Home, End on a focused puck), `pdrag` (pointer drag with a vertical offset for the fine levels), `ptrack` (click on the
track element, which jumps), `pbtn` (count puck minus and plus), `ptype` (double-click the value or start typing; a value in range, out of
range, off the step grid or not a number; ended with Enter or Escape; a refused Enter is closed with Escape), `pplay` and `preset` (the
Play/Pause and Reset buttons a puck carries). A refused or cancelled entry must leave every puck unchanged (I5). While a "Razveljavi" pill
shows, `escape` is the undo and counts as a write. `pan` starts at the board's top-right corner, since the bottom-left is the puck strip.
Controls are keyed by position (`s<i>` is the i-th slider field of the inspector, `n<i>` the i-th standalone number
field) so a case file survives a reload; a key that no longer exists is skipped.

## Invariants

Observed per animation frame in the page from each slider's value and each number field's text, plus page and console errors.

| | |
|-|-|
| I1 | learner wins: after the learner's last change the value stays the learner's for 100 to 1000 ms |
| I2 | no A, B, A flicker within 300 ms (a playing sweep's turning point is exempt) |
| I3 | Esc stills everything: no value changes from 200 ms after Esc |
| I4 | no page error and no console error (no exception list) |
| I5 | a parameter the step did not touch does not change, except one that is playing |

A control counts as "playing" when a playback is running (the Pause button `Premor` shows) and its value moved meanwhile.
Board drags, playback toggles and lesson frames may rewrite several parameters, so they are exempt from I5.

I5 recognizes three declared dependencies:

- **A clamp onto a moved bound.** The sampler records each control's range as the page shows it (`min`/`max` of a slider,
  `aria-valuemin`/`aria-valuemax` of a puck or number field). A value that moves onto a bound that moved in the same step, from
  outside the new range, follows a declared range (`max: n` for k, the knot domain for t, the run's end for the time) and passes.
  Declare such a dependency as the range of the dependent parameter; any other move still fails.
- **Reshaped number fields.** Number fields are keyed by position; when a write changes how many show (a count that regenerates
  the control points, a degree that rebuilds the knot rows), the `n<i>` keys name other fields, so they are not compared.
  Sliders and pucks stay checked.
- **Coupled fields** (`COUPLED_FIELDS` in `fuzz.cjs`, per route): number fields that are another view of a parameter (the
  linear function's points, the unit circle's multiple of pi, the control points the circle from n pieces generates from n) are
  not compared on a write; the parameter itself stays checked.

I5 compares from the last frame before the step, since a click can block the page until its re-render.

`--inject-stale` schedules, 150 ms after each learner slider change, a write of the slider's previous value through
its DOM input; I1 must fail.

## Phone mode

`--phone` runs the same invariants against the phone presenter (`docs/specs/phone-graph-workspace.md`, acceptance 10): a touch
context (`hasTouch`, `isMobile`) at 390x844, and touch input sent through CDP `Input.dispatchTouchEvent` (a pinch is two fingers).
`--all-routes` adds every route registered in `src/graphs/*/registration.ts`. A case file written in this mode carries `"phone": true`,
so `--replay` restores the context.

```
node scripts/fuzz/fuzz.cjs --base <url> --phone --route analysis/taylor --seeds 20
node scripts/fuzz/fuzz.cjs --base <url> --phone --lesson bezier/decasteljau --seeds 20
node scripts/fuzz/fuzz.cjs --base <url> --phone --all-routes --seeds 3
```

Parameter rows (`.phone-param[data-param-key]`) are sampled by `aria-valuenow` and keyed `q:<parameter key>`, so a count that adds rows
does not rename the others; their range is `aria-valuemin`/`aria-valuemax` (I5's clamp exemption). Actions, all by touch, are:
`hdrag` (finger drag on a range row's track, with a vertical offset for the fine levels), `hstep` (tap of the minus or plus button),
`htype` (tap the value, type an in-range, out-of-range, off-grid or non-number text, end with Enter, Tab (blur) or Escape), `htab`
(tap a sheet tab), `hsheet` (tap the sheet's shorter or taller button), `hhandle` (finger drag of the sheet handle), `hboard` (finger
drag of a board point), `hpan` (finger drag on an empty part of the board), `hpinch` (two fingers moving apart or together), `htap`
(tap an empty part of the board), `hrotate` (swap the viewport, 390x844 and 844x390), `hnav` (Nazaj and Naprej, with `--lesson`),
`escape` and rests. A finger that would land under the sheet or on another control is not sent: the action is counted as skipped.

The summary prints per route how often each action ran and was skipped. `hrotate` checks, besides I1 to I5, that the board survives:
`info` tags the JSXGraph board object each step and a missing tag after the rotation fails as `R` (the board was built again).
On a route in `COUPLED_FIELDS`, other parameter rows are not compared during a write (the same exemption as the desktop number fields).
`--skip-entry-escape` leaves Escape out of the ways a typed entry ends, to get past a phone value field that commits on Escape.
`FUZZ_DEBUG=1` also prints the address of an unexpected navigation.
