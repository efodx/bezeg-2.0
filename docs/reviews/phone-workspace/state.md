# Phone workspace state (task 09)

Handler: phone prototypes side session, started 2026-11-29 by board workspace handler 16. Board workspace stream: "Board workspace handler 17".

## Status (2026-11-30)

Task 09 step 3 is complete on master. The spec is `docs/specs/phone-graph-workspace.md` (implemented, with known gaps on its status line). On 2026-11-29 the owner chose B, the bottom sheet, and left O2 to O5 to the handler.

- Code lives in `src/workspace/phone/` (presenter, layout function, sheet, tabs, `params/` parameter rows, lesson). The boundary is `phoneBoundary.ts`: `(max-width: 700px), (max-height: 500px)`, except in Presentation. The lesson API is `LessonController` / `registerController` in `src/learning/runtime/GuidedLesson.tsx`; the view reset is `ViewDirector.resetView`.
- Slices on master: 3a 8270f81f8; 3b and 3c 2ad8aa97d; 3d 4ce6f200c; 3e ad7cbe69e; 3f (default, playback slot removed, phone checks restored, `just fuzz --phone`) 7af63d867, where CI passed and the site deployed; 3g (dead phone CSS, also task 10 slice F; leftovers; docs; a Presentation-narrow smoke spec) is in this commit's publish batch.
- Architecture: "Phone presenter" section in `docs/current-architecture.md`; also `capabilities.md` and `controls.md`.

## Handoff (2026-11-30, end of the first phone handler)

On master: 3g as a64654988; the polish round and the shared range semantics as d85d76f55. CI for d85d76f55 hadn't started at handoff, so check it first with `just ci d85d76f55`. Next slice: StatusBody in the phone sheet (see the semantics bullet below). After that, only the real-phone check (the owner's) and the smaller gaps under Open remain. For the polish round's two partial items, the green fill on the shared Slider and the lesson summary order, ask the owner whether to touch shared code.

## Polish round (owner 2026-11-30: "Looks okay! You can do a round of improvement using /impeccable")

- The impeccable skill is a file, not a tool: `C:\Users\1337Hacker\.claude\skills\impeccable\SKILL.md`, with its context launcher at `scripts/impeccable`. The work is a refinement (identity kept), in Operate and Read mode.
- Step 1: an impeccable critique of the phone presenter (`briefs/polish-1-critique.md`); output goes to `polish/critique.md` with a ranked fix list. Step 2: the handler picks fixes within the spec, and a polish worker applies them using `reference/polish.md` and `craft-floor.md`. Step 3: visual verdict, smoke and publish.
- Critique done (`polish/critique.md`: 28 of 40 on the Nielsen heuristics, 15 fixes). The apply worker (`briefs/polish-2-apply.md`) has fixes 1, 2, 4, 5, 6 (size only), 7, 9-14, all phone-scoped. Items 3 and 15 (De Boor board text, Taylor label collisions) went to handler 17. Fix 8 (a label for the nudge row) and the counter wording are wording questions on shared controls, deferred. The English fragment in a formula block is a content bug, still to report.
- Polish applied in 1944d0421 and 47ff59421 (`polish/applied.md`). Fixes 1, 2, 4-6 and 9-13 are done. Fix 7 is partial: a native range input has no green fill left of the thumb, and `Slider.tsx` is shared. Fix 14 is skipped: the lead paragraph is the lesson summary that the shared GuidedLesson renders first, so it needs the lesson owner. It is all phone-scoped, and no `phone-` rule matches on the desktop. I looked at `polish/shots/lesson-390-restore-after.png`. It publishes after 3g.
- Shared range semantics on the phone rows: accepted as 00b67101b (`notes/semantics-switch.md`). A cyclic drag clamps and doesn't wrap; keys and the ± buttons wrap. The master-review slices 2 and 3 are now on master (4795b38db, 157d7f4f9; head 5744a3d69). Next slice for the successor: render `<StatusBody lines={outcomeStatusLines(declaration.status)}/>` (`src/workspace/cards/StatusBody.tsx`) at the top of Razlaga in a lesson and of Parametri while exploring. If the Odčitki tab reuses ReadoutsBody, don't pass it `status` as well, so the lines don't render twice. Check that the Coons corner warning (the step 6 smoke in `tests/guided-lessons.smoke.spec.cjs`) shows on the phone. The phone rows offer no sweep, so `sweep === false` needs nothing. The master-review session says pucksModel.ts, RangePuck.tsx, `sweep/**` and StatusBody.tsx are free to edit.

## Open

1. **Real phone check:** not done. Emulated Chrome drops the first tap after a touch drag; confirm on a device. The owner has the live link.
2. **Fuzzer findings for the master-review session (its fix B):** on complex-multiplication, `complex-w-argument` drifts when the modulus changes; on counting, `counting-n` follows `counting-k` (designed coupling, which the fuzzer doesn't model); on linear-program, `lp-sweep` moves after a refused entry. De Casteljau seed 8 failed I5 once and wasn't reproducible.
3. **Master-review slice 1 is on master as fd0e251a7; slices 2 and 3 are in its publish gate (4795b38db, 157d7f4f9).** Next phone slice, after the polish round: replace `value + stepKeyDelta` with `stepKeyMove(event, horizontal)` (`src/inputs/stepKeys.ts`) plus `stepRange`. Pass the whole RangeParameter to `snapValue` and `parseEntry`, not a three-field pick, or stops and precision are lost. Use `entryDecimalsOf(p)` for the field, and `isRangeJump` if the rows offer undo. Once slices 2 and 3 land: honour `sweep === false` (if the phone rows ever offer a sweep, call `useSweep` while mounted), and render `<StatusBody lines={outcomeStatusLines(declaration.status)}/>`, or pass `status` to ReadoutsBody if the sheet reuses it, and then not render it twice. Graphs to check: binomial p, inscribed t, Simson t and offset, inversion theta, linear-map angle, bisection, root finding, Taylor. Fuzzer notes, per the master-review session: the complex coupling is a designed 0.05 grid, counting k ≤ n is designed, and the lp-sweep drift was not reproducible. Original instructions: (`docs/specs/parameter-semantics-and-sweep-fixes.md`): switch `src/workspace/phone/params/PhoneParameterList.tsx` to `stepRange(value, p, ±1, 'step'|'big')` and `entryDecimalsOf(p)`, and honour `sweep === false`. When its slice 3 lands, render `StatusBody` (`src/workspace/cards/`) at the top of Razlaga in a lesson and of Parametri while exploring. That session will message when each lands.
4. Smaller gaps: the lock text reads "v tem koraku razlage" while exploring (the same wording as on the desktop); "Bližnjice" doesn't exist; `scripts/controls-sweep/fresh-visit.cjs` queries the removed `#workspace-inspector`; the fuzzer has no Play/Pause action; non-Chromium browsers are untested.

## Housekeeping

- Worktrees: `.claude/worktrees/phone-workspace` (branch `phone-workspace`) and `.claude/worktrees/phone-proto` (local prototype branch, never pushed; remove once nobody needs the prototypes). Both have node_modules junctions: unlink them with PowerShell before removing.
- Prototype dev server on tailnet port 4490: stopped at closeout, and `tailscale serve --http=4490 off`.
