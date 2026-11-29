# Task 10 step 4: fuzzer and probe (worker h16)

HEAD 799f3bb15. Logs: `.command-logs/h16-fuzz-*.log` (per route), `h16-fuzz-s0..2.log`, `h16-fuzz-pilot.log`, `h16-probe-*.log/json`, `h16-probe-summary.log`.

## Fuzzer
Run on the Vite dev server 4483 (strict store; the command guide says the fuzzer wants a dev server), not the preview. Spec acceptance 5: 50 seeds per pilot route, 5 per other route. Routes: `.command-logs/h15-routes.txt` (122). Run as 3 parallel shards (the sequential run took ~3 min a route), so not strictly "one heavy run at a time".

- 122 routes x 5 seeds: 122/122 routes passed 5/5, 0 failures, no reruns needed.
- 50 seeds: analysis/taylor, functions/transformations, bezier/decasteljau, analysis/phase-portrait, functions/linear, and the Taylor lesson: all 50/50, 0 failures.
- Total 610 + 300 seed runs (pilots counted twice), 0 failures.
- Pilot set assumed: the four 01c matrix routes + Taylor lesson + linear (the spec does not name the eight pilots; the other three pilots not identified, so they got 5 seeds only).
- Not run: against the production preview (no strict store); `--inject-stale` self-check.

## Probe (production preview 4474, headless, `just probe` default routes)
Baseline: `docs/reviews/ux-picks-app-wide/measure/probe-baseline*.json`. Thresholds: p95 20, max 50, no long task, cls 0.02; throttled 40/100, long tasks reported only (`settleMs` 900).

1440x900: 191 checks, 11 failed (run 1), 8 (run 2); all lesson walk. 1024x768: 198 checks, 10 failed, all lesson walk. 4x throttle 1440: 190 checks, 17 failed.

Non-lesson routes, both viewports: drag/pan/point/play p95 and max 16.7-16.8 ms, 0 long tasks, cls 0 (De Casteljau play 0.002-0.005, same as baseline 0.0025/0.0049). No threshold failure outside the Taylor lesson (unthrottled).

Taylor lesson (Next x12, Back x3), baseline vs now:

| | baseline 1440 | now 1440 (2 runs) | baseline 1024 | now 1024 |
|-|-|-|-|-|
| steps with a long task > 50 ms | 5 (noise 4-5) | 9, 7 | 5 | 8 |
| max frame | 66.6 | 66.7, 83.3 | 50 | 83.4 |
| max settle | 102 ms | 356, 355 | 88 | 454 |
| jumps | next10, back9 | none | next10, back9 | none |
| max glides / Back return | 1 / 0 % | 1 / 0 % | 1 / 0 % | 1 / 0 % |

Settle and glides/Back are within the spec limits (settle limit 900, Back within 2 %). Long-task steps and max frame are above the master baseline and its noise band (each is a single task just over 50 ms); the jump count improved. Frame max 83 ms exceeds the 50 ms limit (master also failed at 66.6).

4x throttle 1440: Taylor slider and phase-portrait slider not measured (see gaps). Taylor point drag 33.4/50.1, 3 long tasks (baseline 33.3/33.4, 0); phase-portrait point drag 33.4/66.8, 2 long tasks (baseline 16.7/16.8, 0; baseline slider drag p95 50.1, 9 LT is unmeasurable now). De Casteljau play-then-touch flickerEvents 1 (limit 0; baseline had none; single run, not repeated). Taylor lesson throttled: max frame 566.7 (limit 100), settle 937 ms on next7 (limit 900), 15 long-task steps; no throttled lesson baseline exists to compare.

## Coverage gaps
- Probe slider drag shows `skip` on Taylor, transformations, phase portrait and the lesson route (baseline measured them); the probe drives sliders, the pilots now expose pucks, so no slider/puck drag is measured on those routes. Board cover and value width drift are `n/a` (probe.cjs does not measure them), so spec 6's "puck width drift 0" and the 35 % cover number are not measured.
- Board pan did not move the board on several routes (nopan), as on master; point drag not found on transformations (skip).
- 1024x768 throttle and Taylor/phase portrait pilot throttle were only run at 1440x900.
- Probe noise: one rerun at 1440x900 only; the throttled flicker and the point-drag long tasks were not rerun.

## Follow-up (worker h16, probe2): puck drag and Taylor lesson walk cause
Logs: `.command-logs/h16-probe2-{n,t}.{log,json}` (normal / 4x), `h16-probe2-loaf*.log` (long-animation-frame walk), `h16-probe2-prof*.log` (CPU profile of next7/10/12). Scratch: `h16-loaf.cjs`, `h16-prof.cjs`.

Probe: `sliderDrag` now falls back to the first visible `.puck-strip [role=slider]` (`via: 'puck'` in the json); the flicker sampler also reads puck `aria-valuenow`. Not verified that the puck value changed during the drag (flicker 0 only).

Puck drag (p95/max ms, long tasks), 1440x900 normal | 4x throttle: Taylor 16.8/16.8, 0 | 33.4/83.4, 6; transformations 16.7/16.8, 0 | 16.8/33.4, 0; phase portrait 16.7/16.8, 0 | 33.3/50, 3; Taylor lesson route 16.7/16.8, 0 | 33.4/66.7, 9. Throttled limits 40/100: all ok (long tasks reported only). Only throttled failure outside the lesson walk: phase-portrait point drag p95 49.9 (limit 40). Normal run: 12 failed checks, all lesson walk.

Lesson walk cause (not fixed, no app code changed):
- Each long task is the whole Next step run synchronously inside one `DIV.onclick` handler (LoAF: a single script, 52-112 ms, renderStart at the end of it, nothing else >25 ms in the following 1.6 s; typeset/fit run later as separate small tasks). Steps with a long task: next1,5,7,8,10,12.
- CPU profile of that click: about 40-60 ms is forced layout (`scrollWidth`/`offsetWidth`/`getBoundingClientRect` self time 45-60 ms on next7): (a) JSXGraph `updateSize` via `updateRendererLabels` -> `update` (17-19 ms; per-label HTML-text size reads after DOM writes) and (b) lesson-card `fitFormulaRows` overflow reads `Ue` (`scrollWidth > clientWidth`, 13-20 ms; the effect that calls it runs after MathJax) plus React commit reads (3-6 ms). Remainder: curve replot (`_plotRecursive_v2`, `_RDPfindSplit`), `getDimensions`, MathJax `fontSize`. Forced layouts cost more now since the document holds the card, strip and lesson DOM; master had the same reads against a lighter page.
- Settle 355-454 ms vs 88-102: jumps went 2 -> 0 and glides stay 1, so the board now glides to the new view (about 300 ms) where master snapped. That is the view director working, not a stall; the 937 ms throttled next7 is that glide stretched by the 4x-slowed 100+ ms click task.
- No master build was run for a side-by-side profile, so the layout-cost attribution to the added DOM is inference.
- Proposed fix (not small enough to apply blind): batch the label-size reads (htmlTextClipping-style skip of `updateSize` for unchanged text) and defer `fitFormulaRows` reads to one rAF after the commit; re-probe lesson walk afterwards.

## Follow-up (worker h17): label resize skip and deferred formula fit
Changes: `htmlTextClipping.ts` `skipUnchangedLabelResize` (Text `_setText` skipped for tick labels given the same text, font size and class; applied in `BoardText.ts`); `GuidedLesson.tsx` typeset effect runs `fitFormulaRows` in one rAF (cancelled on cleanup). Logs `.command-logs/h17-*.log|json`.
Probe Taylor lesson walk (12 Next steps), before -> after: normal: steps with long task 7 -> 6, max settle 356 -> 364, max frame 83.4 -> 83.3; 4x: 12 -> 12, 954 -> 964, 550 -> 583. LoAF click script (`h17-loaf-after.log` vs `h16-probe2-loaf.log`): click handler next7 81 -> 49 ms, next8 65 -> 38, next5/10/12 about unchanged (52-56 ms); the fit now runs as a rAF callback of 11-19 ms on next7/8/12, so the total work moved, not shrank. Label `updateSize` still shows in the profile (3-5 ms): tick label texts mostly change when the view moves, so the skip rarely applies. No threshold now passes; Next click task is still 50-65 ms.
Visual: Taylor steps 1-8, no overflowing formula row, ticks and labels normal.

## Handler 16 decision (2026-11-29)

Both fixes above were measured and reverted: the label `updateSize` skip patched JSXGraph's Text prototype globally and rarely applied (tick texts change when the view moves), and deferring `fitFormulaRows` moved 11-19 ms into a rAF rather than removing it. The walk numbers barely moved (long-task steps 7 -> 6, settle and max frame unchanged). The Taylor lesson walk stays a known performance follow-up: normal-speed settle 355-454 ms is within the 900 ms limit, and its longer settle is the intended glide (master snapped). A real fix would cut the forced layout in the Next click itself (React commit reads, curve replot) and needs its own measured slice per docs/performance-plan.md.
