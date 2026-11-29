# Slice 3f2 handoff (partial, budget reached)

Nothing is committed. All edits are in the working tree of `phone-workspace`; the build used is b42f33356 (`just build` passed).

## Smoke results so far (production build, Chromium)

- Other specs (guided-lessons ignored): 234 passed, 6 skipped, 5 failed before fixes.
  - `curve-editing-modes` x4: the test switched to 390 px and looked for the editing modes and the header language select, which the phone
    presenter moves (Orodja tab, "more" menu). Fixed in the test (opens the sheet's Orodja tab at 390; returns to 1440 before the language switch).
    Not re-run yet after the fix.
  - `workflows` "fit to points ...": failed once under load (bound -4 vs -3.72), passed when run alone with the curve-editing file.
    Not a viewport test (1280x720 default). Needs one more full run to see if it flakes.
- Guided-lessons 390x844 walks (`-g "en 390x844"`), PHONE_WALK_BROKEN emptied: 144 passed, 2 failed. All six formerly broken
  rows (interval-sweep, curve-parametric, ear-clipping, linear-program, rational-elevation, rational-subdivision) PASS with no lesson declaration change.
  - The two failures (phase-portrait, logistic-map) are one real phone defect, below.

## Real phone presenter defect (not fixed)

`src/workspace/phone/PhonePresenter.tsx` line ~226: the "more" menu heading renders `controller.title` as plain text, so a lesson title with
math shows raw TeX (`The logistic map beyond \(r=3\)`). The desktop heading is typeset. Fix: typeset the heading
(e.g. `useTypesetMath(ref, controller.title)` from `src/learning/useTypesetMath.ts` on the heading element, or render it the way
GuidedLesson renders `lessonTitle`), then re-run those two rows. Also check the menu's `aria-label={controller?.title}` (raw TeX in a name).
The helper (`expectLessonIdentity`) currently compares the menu heading text with the row title regex, so it fails until this is fixed;
if the owner prefers, compare with the TeX stripped instead.

## Test edits made (all in the working tree)

- `tests/lesson-smoke-helpers.cjs`: `nextButton`/`backButton` match the lesson's own row when visible or the phone row; new `phoneNav`,
  `phoneMoreButton`, `phoneMenuAction`; `reveal`, `progress` (phone counter), `exitAndConfirm` (menu-exit) and `expectLessonIdentity` (menu heading) are phone-aware.
- `tests/guided-lessons.smoke.spec.cjs`: `PHONE_WALK_BROKEN` and its skip removed; the 390 walk checks Next and the "more" button instead of the Exit button.
- `tests/curve-editing-modes.smoke.spec.cjs`: phone-aware as above.
- `tests/count-setter.smoke.spec.cjs`: skip removed; 390 and 614 px run against the phone count row (`.phone-param-step`, 44 px targets). Not run yet.
- `tests/standalone-learning.smoke.spec.cjs`: keyboard test rewritten against the phone presenter (Tab order, "more" > Hide, Explanation tab). Not run yet.
- `tests/lesson-graph-access.smoke.spec.cjs`: phone Back/Next-at-bottom test restored for the phone nav row; Presentation test removed (comment gives O4b as the reason); touch hide/reopen/exit rewritten against the "more" menu and the Explanation tab (it still starts from `h.learnButton(page).tap()`, which may not exist inside the phone boundary: if it fails, open with `?learn=1`). Not run yet.
- `tests/lesson-experience-checks.cjs`: the old phone rows deleted from the desktop loops (views narrow, landscape, enlarged, 320 px, 844x390 card clear); new phone tests added: Back/Next under the pointer at 390 px with 200 % text, no two phone panels overlap at 390x844, 360x740, 844x390, sheet within the window at every height, sheet at peek leaves the board free, phone persistent actions (five views, with the 320 px degree stepper and top bar heading checks, hide/reopen, exit dialog, new frame at top). None has been run. Known risk: "same-frame reading position survives math reflow" runs at 1100x380, which is now inside the phone boundary (height <= 500); move it to a desktop height (try 1100x520) or rewrite it for the phone panel. Also the exit-dialog Escape check expects no particular focus return.
- New `tests/phone-playback.smoke.spec.cjs`: De Casteljau Play/Pause/Reset beside the `t` row at 390x844 and 360x740 (Reset check failed: after Reset t reads "0" but the start value read before Play was "0.5", so the check should compare with the value after Reset on a fresh load, or assert Reset changes t back to the declared start; decide from the graph), plus one test per catalog route that walks playback at 390x844 using the desktop as oracle for "has playback". Not run beyond the De Casteljau rows.

## Still to do

1. Fix the menu heading defect; rerun the two lesson rows and the full 390 walk.
2. Run and fix: curve-editing-modes, count-setter, standalone-learning, lesson-graph-access, lesson-experience-checks (via guided-lessons spec, `-g "Lesson reading experience|phone"`), phone-playback (all 138 routes).
3. Mark the eight rows in `docs/tasks/ux-picks-app-wide/09-phone-presenter.md` done with the test names (not touched yet).
4. `just typecheck`, `just lint tests src/workspace/phone`, `just unit src/workspace/phone`, final full smoke run with per-spec counts, then commit explicit paths.
