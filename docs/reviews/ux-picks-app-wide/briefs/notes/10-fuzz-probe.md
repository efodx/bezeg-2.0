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
