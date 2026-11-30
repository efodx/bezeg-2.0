# Phone workspace state (task 09)

Handler: phone prototypes side session, started 2026-11-29 by board workspace handler 16. Board workspace stream: "Board workspace handler 17".

## Status (2026-11-30)

Task 09 step 3 is complete on master. The spec is `docs/specs/phone-graph-workspace.md` (implemented, with known gaps on its status line). On 2026-11-29 the owner chose B, the bottom sheet, and left O2 to O5 to the handler.

- Code lives in `src/workspace/phone/` (presenter, layout function, sheet, tabs, `params/` parameter rows, lesson). The boundary is `phoneBoundary.ts`: `(max-width: 700px), (max-height: 500px)`, except in Presentation. The lesson API is `LessonController` / `registerController` in `src/learning/runtime/GuidedLesson.tsx`; the view reset is `ViewDirector.resetView`.
- Slices on master: 3a 8270f81f8; 3b and 3c 2ad8aa97d; 3d 4ce6f200c; 3e ad7cbe69e; 3f (default, playback slot removed, phone checks restored, `just fuzz --phone`) 7af63d867, where CI passed and the site deployed; 3g (dead phone CSS, also task 10 slice F; leftovers; docs; a Presentation-narrow smoke spec) is in this commit's publish batch.
- Architecture: "Phone presenter" section in `docs/current-architecture.md`; also `capabilities.md` and `controls.md`.

## Current (2026-11-30, phone workspace handler 2)

On master before this handler: 3g as a64654988; polish and range semantics as d85d76f55 (its CI failed once on `curve-ownership.smoke.spec.cjs:318`, two extra axis tick labels on the PH child board; the same test passed on the next run, so it is recorded as a flake). This handler: StatusBody in the phone sheet as 7085ec914 (status lines at the top of Razlaga in a lesson and of Parametri while exploring; Odčitki leaves them out via `buildCardSpecs(..., {withStatus: false})`; `PhoneStatus.test.tsx`; the Coons smoke row checks the status on the 390 px walk too). Published as aa5258b41, CI green and deployed. The controls-sweep fix is on master as f72129366 (95dfe8e8f, 313c765e8, f72129366).

What remains is owner-only or small: the real-phone check (Open 1), and asking the owner whether to touch shared code for the polish round's two partial items (the green fill on the shared Slider, fix 7; the lesson summary order, fix 14). Smaller gaps are under Open 4. Master-review was told of the `buildCardSpecs` option by message.

## For the owner (asked 2026-11-30 by handler 2)

1. Fix 7 (critique): Orodja's sliders (for example "Hitrost animacije") use the shared `Slider` look, while the phone's Parametri rows have a green fill and a round thumb. Unifying them means changing the shared `Slider.tsx`, which the desktop uses too.
2. Fix 14: on the first Taylor frame the muted lead paragraph (the lesson summary, which the shared GuidedLesson renders first) sits above the bold step heading. Reordering it changes every lesson on every presenter.
3. Report, not a question: formula strings (`latex` fields) carry English words in `	ext{...}` that Slovenian lessons show as is, for example "for all t between c and x" in `src/learning/content/analysisGuidedLessons.ts:2002`; about 8 lesson files have such words. It belongs to the lesson content owners.

With the owner's answers, the stream needs at most one small slice per "yes"; with "no" to both, it is finished apart from the real-phone check. Handler 2 launched no successor (only owner decisions remain).

## Polish round (owner 2026-11-30: "Looks okay! You can do a round of improvement using /impeccable")

- The impeccable skill is a file, not a tool: `C:\Users\1337Hacker\.claude\skills\impeccable\SKILL.md`, with its context launcher at `scripts/impeccable`. The work is a refinement (identity kept), in Operate and Read mode.
- Step 1: an impeccable critique of the phone presenter (`briefs/polish-1-critique.md`); output goes to `polish/critique.md` with a ranked fix list. Step 2: the handler picks fixes within the spec, and a polish worker applies them using `reference/polish.md` and `craft-floor.md`. Step 3: visual verdict, smoke and publish.
- Critique done (`polish/critique.md`: 28 of 40 on the Nielsen heuristics, 15 fixes). The apply worker (`briefs/polish-2-apply.md`) has fixes 1, 2, 4, 5, 6 (size only), 7, 9-14, all phone-scoped. Items 3 and 15 (De Boor board text, Taylor label collisions) went to handler 17. Fix 8 (a label for the nudge row) and the counter wording are wording questions on shared controls, deferred. The English fragment in a formula block is a content bug, still to report.
- Polish applied in 1944d0421 and 47ff59421 (`polish/applied.md`). Fixes 1, 2, 4-6 and 9-13 are done. Fix 7 is partial: a native range input has no green fill left of the thumb, and `Slider.tsx` is shared. Fix 14 is skipped: the lead paragraph is the lesson summary that the shared GuidedLesson renders first, so it needs the lesson owner. It is all phone-scoped, and no `phone-` rule matches on the desktop. I looked at `polish/shots/lesson-390-restore-after.png`. It publishes after 3g.
- Shared range semantics on the phone rows: accepted as 00b67101b (`notes/semantics-switch.md`). A cyclic drag clamps and doesn't wrap; keys and the ± buttons wrap. The master-review slices 2 and 3 are now on master (4795b38db, 157d7f4f9; head 5744a3d69). StatusBody followed in 7085ec914.

## Open

1. **Real phone check:** not done. Emulated Chrome drops the first tap after a touch drag; confirm on a device. The owner has the live link.
2. **Fuzzer findings for the master-review session (its fix B):** on complex-multiplication, `complex-w-argument` drifts when the modulus changes; on counting, `counting-n` follows `counting-k` (designed coupling, which the fuzzer doesn't model); on linear-program, `lp-sweep` moves after a refused entry. De Casteljau seed 8 failed I5 once and wasn't reproducible.
3. Shared range semantics (00eff8825) and StatusBody (7085ec914) are done on the phone; the fuzzer notes from the master-review session: the complex coupling is a designed 0.05 grid, counting k ≤ n is designed, and the lp-sweep drift was not reproducible.
4. Smaller gaps: the lock text reads "v tem koraku razlage" while exploring (the same wording as on the desktop); "Bližnjice" doesn't exist; the controls-sweep scripts now target the Orodja card (`briefs/gap-1-controls-sweep.md`; on the phone `fresh-visit` records 0 controls, since Orodja's Uredi is hidden on load), but `scripts/guided-example-control-steps.cjs:50` and `scripts/lesson-crawl/crawl.cjs:164` still query the removed `#workspace-inspector` and fail (board workspace stream's to fix or hand back); the fuzzer has no Play/Pause action; non-Chromium browsers are untested.

## Housekeeping

- Worktrees: `.claude/worktrees/phone-workspace` (branch `phone-workspace`) and `.claude/worktrees/phone-proto` (local prototype branch, never pushed; remove once nobody needs the prototypes). Both have node_modules junctions: unlink them with PowerShell before removing.
- Prototype dev server on tailnet port 4490: stopped at closeout, and `tailscale serve --http=4490 off`.
