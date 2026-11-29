# Board workspace stream: state

Present state only; rewritten in place at every handoff, about 8 KB at most. Plan: [task README](../../tasks/ux-picks-app-wide/README.md) (read whole), [spec](../../specs/ux-picks-app-wide.md) by section, [parameter writes](../../specs/parameter-writes.md), ADRs 0062 to 0067. Conversion guide: [`docs/guides/converting-a-graph.md`](../../guides/converting-a-graph.md). Do not read the prototype's `docs/reviews/ux-picks/state.md`.

## Where

- Work branch `board-workspace-2`, worktree `C:/Users/1337Hacker/Desktop/bezeg-2.0/.claude/worktrees/board-workspace` (`node_modules` is a junction to the main checkout; unlink it with PowerShell before removing any worktree). Push with `git push origin board-workspace-2`, never force. Keep the worktree root as cwd. Never create a worktree inside this one (ESLint then finds two tsconfig roots; delete `.command-logs/eslintcache.json` after).
- Servers: Vite dev `http://127.0.0.1:4483/bezeg-2.0/` (`npx vite --port 4483 --strictPort --host 127.0.0.1`). Production preview: `npx vite preview --port 4474 --strictPort --host 127.0.0.1` after `just build` serves dist (4472 refuses); stopped 2026-11-29 for low memory, start only when a capture needs it. Old 4472 note: (`just preview 4472` after `just build`; `tailscale serve` on 4472 is set: `http://desktop-a0j72sv.tail2032db.ts.net:4472/bezeg-2.0/`). `just shot` targets the preview, so workers shoot the dev server with a Playwright script (2-8 s settle). One heavy run at a time.

## Standing owner directions (verbatim from the handler-1 prompt, 2026-11-22)

- "Stop and ask the owner before anything the plan marks as his (taste choices, feel-slice previews, stage sign-offs), after rewriting the state note."
- "Tasks 01, 01b, 01c and 02 may go to master when accepted, by the normal publish sequence (`just publish`), because they show a learner nothing new. Tasks 03 to 07 accumulate on the work branch and go to master together."
- "CI deploys only when every job passes: a task that changes the workspace migrates its desktop tests in the same publish. Phone layouts are out of scope until task 09; skip a phone check the work breaks and list it in task 09."
- "When the owner needs to see something, serve it to the tailnet with `tailscale serve` and give the tailnet URL, never localhost."
- Successors start from the main checkout with `claude --bg -n 'Board workspace handler N' --agent bezeg-handler --model claude-opus-5-5 --effort medium --permission-mode auto "<prompt naming this note>"`, confirm with `claude logs <id>`, and pass this rule on.
- Message the "UX picks app-wide planner" session when a plan statement contradicts the code; code is the authority.
- Owner, 2026-11-22: never end a turn with nothing running and nothing asked.
- **Owner, 2026-11-27:** two parallel lane streams (A here, B per `lane-b.md`); standing permission to wrap untagged writes in any shared test in `runAs('learner', ...)` with values unchanged; worker HANDOFF 175k; Opus workers for recipe-less lanes L29, L53, L55, L58; tough choices may go to a Fable advisor (Agent `Plan`, model `fable`, effort `high`); owner-reserved decisions still go to him.

## Task status

- 01-08 on master. 08 complete; L39 waves skipped by the owner (2026-11-29: "If the problem is only for this lesson, simply skip it"): waves stays undeclared on the old workspace, do not revert the revert. 09 phones deferred (owner, 2026-11-29: "Go straight to task 10"). 10 in progress.
- Decisions in force: text is a catalog `Message` or `FormattedValue`; per-family fragments (ADR 0066); points are rows and legend only; display switches are actions with `pressed`; 3D boards: no view director, camera in Orodja; tables/lists and auxiliary views stay in Orodja by decision (contract frozen in 08); U8 linear-map "Način prikaza" stays in Orodja (choice puck cap 4, 7 modes).

## Task 10 closeout (branch `board-workspace-2`)

- Plan: `docs/tasks/ux-picks-app-wide/10-closeout.md` (step 1 reworded: the undeclared fallback and the visible-points fit stay for waves and surface graphs; "Slices" A-F). Triage: `briefs/notes/10-triage.md`.
- **Master:** `c4fbde41c` (CI green). On the branch, unpublished: A+B `d1801252d` + `d5dad79e0` (parity tool, 245 recordings and goldens removed; helper `src/graphs/base/declare/declarationRender.ts`), `858ad8e27` (task 10 plan). Slice C is **uncommitted** in the worktree (~400 files): old `data-declared-panel` readout/legend panels removed from 59 graph files; graph, lesson (`src/learning/content`) and smoke tests repointed to the declaration (helpers `declaredReading.testutil.ts`, `compgeo/declaredText.ts`, `projective/projectiveReading.testutil.ts`, `learning/content/lessonReading.testutil.ts`, smoke `h.readoutRow` in `tests/lesson-smoke-helpers.cjs`). Briefs: `briefs/10-slice-C.md`, `briefs/10-slice-C-lessons.md`; worker notes `.command-logs/h16-slice-C-*.md`, `h16-smoke-repoint.md`. Review of the source diff: no P1/P2 (`.command-logs/h16-slice-C-review.md`). Checks so far: all family units, lesson tests, tsc, lint, check-localization, smoke-built guided-lessons + lesson-graph-access green. Handler 16 runs full `just check` (`.command-logs/h16-check3.log`); then stage slice C (use `git add -A -- src tests docs/reviews/ux-picks-app-wide/inventory` plus explicit new files; check `git status` for untracked new files), commit, publish A+B+C+plan as one runtime batch, watch CI.
- D+E done by handler 16: 30 orphaned catalog keys removed (sl/en lockstep, each proved unused); no stale "until task 08" comments; no pick flags, registry mirror, `setRaw` or prototype keys. Left, as their own small slices if wanted: `StaticToolsCard` (test-only fallback in `DemonstrationWorkspace.tsx` when `boardOverlay` is absent; 5 test files mount the workspace) and the written-but-unread `status` SettledReadout fields in ~20 graphs. Next: steps 3-5 of the task (docs, full checks incl. full smoke checklist and fuzzer, retire the 4460 reference: its branch/worktree is the owner's call). F (phone CSS) waits for task 09.
- Publish: `just publish --background --recipe runtime --base <full origin/master sha> --commits <id,id,...>` (comma-separated; git refuses `$(...)` here: get the sha first), `just publish --wait --timeout 7200` in the background, then `gh run watch <id> --exit-status`. Lane focused checks miss real-graph shared tests (`src/graphs/base/*.graphs.test.tsx`) and lesson smokes; for big diffs run full `just check`.
- **Stream B** ("Board workspace lane B handler 4", `lane-b.md`) is idle after the 08 audit. If it sends ids, pick with `sh .command-logs/h13-pick.sh <id>`; on an inventory totals conflict run `node .command-logs/h16-inventory-totals.cjs`; never pick merges.
- **Owed:** extrema poster anti-aliasing differs intermittently in batches; linear-map poster lost its a1/a2 caption; 22 px puck buttons (task 09).

## For the owner

- Owner, 2026-11-29: keep the `ux-picks` branch (and worktree); keep the 4460 preview running until the phone spec is written; a Fable worker drafts `docs/specs/phone-graph-workspace.md` (task 09 step 1) for his sign-off. Still running in task 10: fuzzer + probe table worker (`briefs/notes/10-fuzz-probe.md`).

- Follow-ups found in slice C (not regressions, the content was only in the hidden panels): Coons' declared corner status (`coons_corners_met` / mismatch) is rendered by no card; Euler/Notable per-row "zunaj pogleda" text is not in the declaration.
- Lesson-mode room, settled for now by skipping waves: the free lesson column (~470 px at 1440) is narrower than the director's 2.2 zoom-out limit allows for wide content (`fitIntent.ts:32,55-60`, `viewDirector.ts:465-467`); prob-simulation's content still sits partly under the cards. Ask again if a later lesson hits it.
- Smaller: a "Reset layout" button (not in the spec; `resetAll` exists); inversion's board chip repeats the first Odčitki row; a table readout kind and a dropdown puck kind (task 10 candidates); de Boor's t puck shows raw `state.t` while its range follows the domain; bisection's Orodja opens folded at 1440x900.
- Daily scheduled run 2026-11-28 failed on a parity golden; every master push since `27afa61bc` is green.
