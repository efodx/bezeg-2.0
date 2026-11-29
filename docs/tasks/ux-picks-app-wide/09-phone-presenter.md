# 09 Phone presenter

Source: [board workspace spec](../../specs/ux-picks-app-wide.md) requirement A6; [ADR 0065](../../adr/0065-graphs-declare-presenters-render.md). Owner, 2026-11-22: on phones the controls, tools and Guided lessons can be completely redesigned; it is currently hard to follow a lesson or play with the graph; pucks looked like a good direction because they are small and more fits on the graph.

## Goal

A phone layout designed for phones, built as a second presenter over the same declaration and store. It needs its own spec before implementation.

## Steps

1. **Spec with the owner** (`docs/specs/phone-graph-workspace.md`): what a phone shows while exploring and while following a lesson; how parameters are changed (pucks and any phone-specific control); where lesson text and navigation sit so the graph stays in view while a step changes it; which cards exist and how they open. Inputs: the prototype's phone findings in the state note (tap-catcher over the pucks, about 1.5 lines of lesson text above the navigation, coarse touch scrub, chips with one card open, "⋯" menu in the lesson head, pan arrows hidden in lessons) and [the guardrail on smaller screens](../../guardrails.md#independent-study-and-classroom-teaching).
1a. **Existing phone specs:** `docs/specs/mobile-graph-playback.md` and `docs/specs/lesson-mobile-controls.md` describe today's phone behaviour. The new spec says which parts it keeps and marks the rest superseded.
2. **Prototypes** of two or three arrangements on a preview for the owner to choose from, as in the UX challenge.
   Done 2026-11-29. The owner chose B, the bottom sheet, and the spec records O1 to O5 ([decisions](../../specs/phone-graph-workspace.md#owner-decisions)). Prototype B's code is a reference only: `src/workspace/phone-proto/b/` and the shared harness on the local branch `phone-proto` (never pushed; worktree `.claude/worktrees/phone-proto`).
3. **Implementation** of the chosen design as a presenter; no phone-only branch inside graph code. Slices, in order; the numbers are the spec's acceptance criteria:
   - **3a. Host, boundary and layout.** The phone presenter mounts in `src/workspace/phone/`, chosen by the phone query in the workspace host. The board is moved without a remount across the boundary. The pure layout function (P3) and its unit tests cover both orientations and the three sheet heights. Top bar with "⋯" (O4b). Criteria 8 and 3 for the board share. Done 2026-11-29 (8affc26bf).
   - **3b. The sheet.** Three heights; a handle operated by drag, ▴/▾ and arrow keys; the board refits when the sheet comes to rest; tabs Parametri, Odčitki (with Legenda and section cards) and Orodja; the right-hand panel in landscape. Criteria 3, 6 and 7 for the sheet. Done 2026-11-29 (53e4e97b9).
   - **3c. Parameter rows.** A relative-drag range row with − and + and typed entry, with a unit test on the fineness mapping; count, choice and toggle rows; De Casteljau Play/Pause/Reset beside `t`. Criteria 1 and 4. Done 2026-11-29 (c03a39139).
   - **3d. Lesson.** The Razlaga tab holds the frame text, the used controls, the highlighted readouts and any opened Orodja section. A fixed Nazaj/Naprej row. The "⋯" menu holds Skrij, Končaj and Ponastavi pogled; the last needs a view-reset action on the view director. Povrni appears when the graph differs from the frame. Criteria 2 and 5. Done 2026-11-29 (b73503397).
   - **3e. English, keyboard, 320 px and 200 % text.** Criteria 6, 7 and 12 (catalogs). Done 2026-11-29 (0e8a276df; 3a9a378eb for the 320 px top bar).
   - **3f. Default, phone checks and fuzzer.** Slices 3a to 3e run only with `?phone=1` inside the boundary (`src/workspace/phone/phoneEnabled.ts`). 3f drops that flag so the phone presenter is the default, moves the boundary query into `src/workspace/phone/`, and removes `PlaybackSlot` and `useGraphAdjacentPlayback` (moved here from 3a and 3d, so phones never get a half-built presenter). In the same slice it restores or replaces every row of the skipped-check table and adds `just fuzz --phone`. Criteria 9, 10 and 11. Done 2026-11-29: 3f1 b42f33356 (default and slot removal), 3f2 b93e43fd7 to e2fd0cdad (skipped checks restored, `tests/phone-playback.smoke.spec.cjs`), 3f3 bda11bdae (`just fuzz --phone`); 82517f1b3 fixes the Escape defect the fuzzer found.
   - **3g. Closeout.** Remove the phone CSS the old inspector layout left: task 10 slice F, handed to this task by board workspace handler 17 on 2026-11-29 (see `10-closeout.md` "Slices"). The phone presenter becomes the default in 3d, which makes that CSS dead. Update the architecture, capabilities and controls docs; look at phone panel screenshots at 360×740; seek a real-phone check. Criterion 12. Done 2026-11-29 (commits listed in `docs/reviews/phone-workspace/notes/3g-checks.md`): dead narrow-window rules for the desktop presenter removed or narrowed to Presentation, docs updated. Not met: no real-phone check has been made yet; one is still to be sought.

## Acceptance

Set by the phone spec. At minimum: a learner can complete a pilot lesson and change every declared parameter with one hand at 360×740 and 390×844; essential touch and keyboard workflows from the guardrails hold; the fuzzer runs with touch actions.

## Until this ships

Owner, 2026-11-22: phones are redesigned at the end, and phone tests are ignored until then. Phones get whatever the desktop presenter gives at a narrow width. This task starts after task 08.

## Phone checks skipped by earlier tasks

Each earlier task adds a row when it skips a phone check. This task replaces or restores every row.

| Check (file, name) | Skipped by task | Why it broke | Restored by (slice 3f2) |
| --- | --- | --- | --- |
| De Casteljau Play/Reset beside the t puck at phone width: the narrow-viewport playback slot no longer receives the buttons (`DecasteljauAnimationControls` omits them when the t puck exists); give them a place in the phone presenter | 05 (wire strip) | The buttons moved from Orodja into the strip slot; the phone layout has no strip | Done: `tests/phone-playback.smoke.spec.cjs` "Play, Pause and Reset are shown with the t row and the curve" (390x844, 360x740) |
| `tests/lesson-graph-access.smoke.spec.cjs`: phone Back/Next rest on the window bottom; narrow size and 200% text in Presentation; touch hide/reopen/exit | 04 (slice 9) | The lesson is a board card; the phone layout and the compact tab no longer exist | Done: `lesson-graph-access` "on a phone Back and Next rest on the bottom of the window ..." and "touch learners can hide, reopen by touch, and explicitly exit" (via the "more" menu); the Presentation part is removed (O4b: no Presentation on a phone); narrow size and 200% text are in the `standalone-learning` check |
| `tests/standalone-learning.smoke.spec.cjs`: guided example keyboard-accessible at narrow width and enlarged text | 04 (slice 9) | The Hide button and compact tab are gone; the card has no phone layout | Done: same test name, rewritten against the phone presenter (Tab order, "more" > Hide, Explanation tab, 200% text) |
| `tests/count-setter.smoke.spec.cjs`: Bernstein degree uncovered at 390 and 614 px | 04 (slice 9) | Below 1000 px the pointer-reachability check fails on the Orodja degree row (board cards cover it) | Done: the Bernstein degree check at 390 and 614 px, now against the phone count row |
| `tests/lesson-experience-checks.cjs`: phone Back/Next under the pointer; 390 px collapsed tab; persistent actions at narrow, enlarged and 320 px views (the 320 px degree stepper and heading checks are kept but unreachable); card within window at phone sizes | 04 (slice 9) | Overlay panel scroll ownership, compact tab and `.inspector-tabs`/`.inspector-heading` no longer exist | Done: phone tests in `lesson-experience-checks.cjs` ("phone persistent actions, scroll ownership, and safe exit" for every view, plus Back/Next under the pointer at 390 px with 200% text, no two phone panels overlap, sheet within the window); the same-frame reading-position check moved to a 1100x520 desktop window |
| `tests/guided-lessons.smoke.spec.cjs`: 390 px walk for interval-sweep, curve-parametric, ear-clipping, linear-program (`PHONE_WALK_BROKEN`) | 04 (slice 9) | Visible points fall outside the lesson view at 390 px | Done: `PHONE_WALK_BROKEN` emptied; all six lessons pass at 390x844 with no lesson declaration change |
| `tests/guided-lessons.smoke.spec.cjs`: 390 px walk for rational-elevation, rational-subdivision (`PHONE_WALK_BROKEN`) | 04 (slice 9) | At step 3 board point labels intercept the pointer on Next at 390x844 | Done: same as the row above |
| `tests/lesson-experience-checks.cjs`: card clear of other cards at 844x390 (landscape phone) | 04 (slice 9) | The lesson card [33,199,287,450] overlaps another open card at phone landscape size; the presenter has no phone layout | Done: "no two phone panels overlap" at 844x390, 390x844 and 360x740 |
