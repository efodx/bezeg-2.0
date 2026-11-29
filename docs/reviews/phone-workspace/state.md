# Phone workspace state (task 09)

Handler: phone prototypes side session, started 2026-11-29 by board workspace handler 16. Send updates to "Board workspace handler 17"; its task 10 slice F (phone CSS) waits for step 3.

## Where things are

- Spec `docs/specs/phone-graph-workspace.md`: accepted 2026-11-29. The owner chose B, the bottom sheet, and said "You decide the rest"; O2 to O5 are recorded in "Owner decisions".
- Task `docs/tasks/ux-picks-app-wide/09-phone-presenter.md`: step 3 is cut into slices 3a to 3g.
- Worktree `.claude/worktrees/phone-workspace`, branch `phone-workspace` from origin/master. node_modules is a junction: unlink it with PowerShell before removing the worktree.
- Prototype reference: worktree `.claude/worktrees/phone-proto`, local branch `phone-proto`, never pushed. Prototype B is in `src/workspace/phone-proto/b/`, the harness in `shared/` and the switch in `src/graphs/base/GraphHost.tsx`. Report in `docs/reviews/phone-proto/REPORT.md` there.
- Prototype preview: Vite dev server from `phone-proto` on tailnet port 4490 (`tailscale serve --http=4490 off` to remove). Keep it until step 3 has its own preview.

## Next

- 3a accepted (8affc26bf; layout heights in `src/workspace/phone/phoneLayout.ts`; publishing with 500410161 in the background). 3b (sheet, `briefs/3b.md`) and 3c (parameter rows in `src/workspace/phone/params/`, `briefs/3c.md`) are running in parallel. 3b accepted as 53e4e97b9. It added PhoneSheet, PhoneTabPanels and sheetState (stored key `bezeg.phone.sheet`), the tab array that 3d extends with Razlaga, and the picker's focus return in DemonstrationWorkspace. The browser check passed 284 assertions, and I looked at the De Casteljau Parametri shot at 360×740. Not yet checked in a browser: restoring the stored sheet view, and the picker's focus return. 3c accepted as c03a39139: `PhoneParameterList({graph, keys?})`; a 40 px drag moves 6.6 to 8.7 % of the span. Its follow-ups for 3e: show lock text on locked rows (today they are only disabled); add typed entry to the count row; check `decasteljau-t` playback on the real graph in the browser. 3d note: `phoneEnabled.ts` gets its boundary from `useGraphAdjacentPlayback`, so move the boundary query into `src/workspace/phone/` before that hook is removed.
- Published: 3a as 8270f81f8, and 3b with 3c as 2ad8aa97d. The local branch still carries the pre-rebase SHAs; publish passes them by their local IDs.
- 3d accepted as b73503397. Results: acceptance 2 and 5 pass at both sizes; at rest Razlaga shows 13 body lines for Taylor and 9 for De Casteljau; Ponastavi pogled works; the English completion works. Notes in `notes/3d-checks.md`. Follow-ups for 3e: (1) in the shot `shots/3d/taylor-360x740-frame4.png` the Naprej button is pale rather than the desktop's green primary; (2) Taylor step 1, part 5 asks the learner to change the centre, `x` and `n`, but Razlaga shows no rows, so check the frame's `uses` declaration (a declaration defect, not a presenter one); (3) emulated Chrome drops the first tap after a touch drag, which a real phone needs to confirm; (4) "Bližnjice" doesn't exist on the desktop, so the menu leaves it out.
- 3d history: a second worker continued from `notes/3d-handoff.md`. The lesson API is new in GuidedLesson (`LessonController`, `registerController`), and ViewDirector gained `resetView`. Once 3d is accepted, the next slice is 3e (English, keyboard, 320 px, 200 % text), plus the 3c follow-ups.
- Previously: slice 3a ran with brief `briefs/3a.md`. The phone presenter is gated by `?phone=1` until 3d makes it the default and removes `PlaybackSlot` and `useGraphAdjacentPlayback`.
- Real-phone use of the prototype logged `UntaggedWriteError` ("view" changed outside any write source; `viewAdapter.ts:29` via `setBoundingBox`). Step 3 must tag view writes caused by board resize, refit and pan; the 3a worker was told. Prototype log: `phone-proto/.command-logs/dev-4490.log`. The 4490 server was restarted with `npm --prefix <phone-proto> run start -- --port 4490 --strictPort --host 127.0.0.1`.
- Task 10 slice F (dead phone CSS) belongs to this stream at 3g; handler 17 handed it over on 2026-11-29. Handler 17 does not touch GraphHost, the playback slot or `src/workspace/phone/`.

## For the owner

Nothing pending.
