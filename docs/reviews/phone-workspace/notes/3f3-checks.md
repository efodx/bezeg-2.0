# 3f3 checks: `just fuzz --phone`

Dev server `vite --port 4497`; context 390x844, touch, 30 steps per seed. Pilot runs used `--skip-entry-escape` (see defect 1).

## Results

| Group | Seeds | Result |
|-|-|-|
| analysis/taylor, plain | 20 | 20/20 |
| analysis/taylor, `?learn=1` | 20 | 20/20 |
| bezier/decasteljau, plain | 20 | 19/20 (seed 8, not reproducible, see below) |
| bezier/decasteljau, `?learn=1` | 20 | 20/20 |
| 66 other routes (`--all-routes`) | 3 each | 63 routes 3/3; complex-multiplication 0/3, combinatorics/counting 2/3, analysis/linear-program 2/3 |

Actions ran/skipped, pilots (80 seeds): hdrag 165/23, hstep 110/18, htype 140/0, htab 238/0, hsheet 98/37, hhandle 124/0, hboard 291/0,
hpan 231/0, hpinch 251/27, htap 109/0, hrotate 119/0, hnav 146/21, escape 98/0, rest 129/0 (plain and lesson mixed; these four lines are
summed over the four logs, the per-seed numbers are in each run's output).

Actions ran/skipped, other routes (198 seeds): hboard 443/0, hdrag 306/50, hstep 372/27, htype 275/0, htab 838/0, hsheet 369/140,
hhandle 432/0, hpan 591/0, hpinch 627/32, htap 289/0, hrotate 350/0, escape 278/0, rest 435/0.

## Findings

1. **Presenter defect: Escape commits a typed range value.** `ValueField` (`src/workspace/phone/params/PhoneParameterList.tsx`, `onKeyDown`)
   calls `finish()` and then `blur()`; the blur handler still sees the old `text` (state not yet flushed) and calls `submit()`.
   Repro: `/analysis/taylor`, 390x844 touch, tap the value of the centre row, type `-0,95` (or any other number), press Escape; the value
   changes to the typed one. Fuzz seed 5 and 6 on analysis/taylor (cases `min-analysis_taylor-5.json`) fail 3/3 on replay.
   The fuzzer keeps the Escape ending and detects it; `--skip-entry-escape` drops it to get past the defect.
2. **Unexplained, intermittent: decasteljau seed 8, I5.** `q:decasteljau-t` moved 0.47 -> 0.46 during a refused typed entry (`out`, Enter)
   after a step and two board drags. The shrunk case passes 2/2 and the full seed passes alone; it failed once with four runs in parallel.
   Probably timing, not shown to be a defect.
3. **complex-multiplication, I5, seeds 1 to 3.** `q:complex-w-argument` changes by 0.01 to 0.03 rad when the learner types or steps
   `q:complex-w-modulus` (after board drags of w). Replay of seed 1's shrunk case passes 1/3. Possibly rounding of the polar form;
   not classified (graph defect or an undeclared coupling).
4. **combinatorics/counting seed 3.** `q:counting-n` moved 9 -> 10 on a typed `counting-k`. Looks like the designed k <= n coupling (n rises),
   not declared in the fuzzer; the shrunk case passed 3/3.
5. **analysis/linear-program seed 1.** `q:lp-sweep` moved 8 -> 7 on a refused typed entry (`out`, Enter), after an accepted entry with Tab.
   Replays fail 2 of 3; one earlier replay was `INVALID page reloaded` (not seen again with navigation logging on). Not classified.

No board remount (`R`) and no I1 to I4 failure was seen.
