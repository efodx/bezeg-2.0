# Board workspace stream: state

Present state only; rewritten in place at every handoff, about 8 KB at most. Plan: [task README](../../tasks/ux-picks-app-wide/README.md) (read whole), [spec](../../specs/ux-picks-app-wide.md) by section, [parameter writes](../../specs/parameter-writes.md), ADRs 0062 to 0067. Conversion guide: [`docs/guides/converting-a-graph.md`](../../guides/converting-a-graph.md). Do not read the prototype's `docs/reviews/ux-picks/state.md`.

## Where

- Work branch `board-workspace-2`, worktree `C:/Users/1337Hacker/Desktop/bezeg-2.0/.claude/worktrees/board-workspace` (`node_modules` is a junction to the main checkout; unlink it with PowerShell before removing any worktree). Push with `git push origin board-workspace-2`, never force. Keep the worktree root as cwd. Never create a worktree inside this one (ESLint then finds two tsconfig roots; delete `.command-logs/eslintcache.json` after).
- Servers: Vite dev `http://127.0.0.1:4483/bezeg-2.0/` (`npx vite --port 4483 --strictPort --host 127.0.0.1`; up 2026-11-28). Production preview: `npx vite preview --port 4474` serves dist (4472 refuses; up 2026-11-28 for captures). Old 4472 note: (`just preview 4472` after `just build`; `tailscale serve` on 4472 is set: `http://desktop-a0j72sv.tail2032db.ts.net:4472/bezeg-2.0/`). `just shot` targets the preview, so workers shoot the dev server with a Playwright script (2-8 s settle). One heavy run at a time.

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

- 01-07 on master. 08: every lane landed and published except L39 waves (reverted by `dcc29de52`; revert the revert once the owner decides the lesson-mode room, then re-record the waves golden). 09, 10 not started.
- Decisions in force: text is a catalog `Message` or `FormattedValue`; per-family fragments (ADR 0066); points are rows and legend only; display switches are actions with `pressed`; 3D boards: no view director, camera in Orodja; tables/lists and auxiliary views stay in Orodja by decision (contract frozen in 08).

## Task 08 closing (branch `board-workspace-2`)

- **Master:** `27afa61bc` (CI green). Handler 15 started a background publish at handoff of everything after it (B's logistic-map, linear-program, crawl glide wait, control audit; spline-parameterization pucks `c01f31ce0`; bspline-basis held-t fix `6160268fe`; fuzzer coupled ranges `7f4df469c`; this note): check `just publish --status` first; if it failed, fix and republish; then `gh run watch` both runs. Publish: `sh .command-logs/h15-range.sh` (writes `.command-logs/h15-publish-commits.txt`), then `just publish --background --recipe runtime --base <origin/master> --commits <ids>`, `just publish --wait --timeout 7200` in the background (check-changed over 600+ files takes an hour on a loaded machine), then `gh run watch` each run.
- **Acceptance status (08 task file "Acceptance"):** route sweep 244 loads, 0 page errors (`.command-logs/h15-sweep.cjs`); fuzzer: all 122 routes pass 5 seeds after `7f4df469c` (6 routes were coupled ranges the fuzzer did not model; one real bug fixed in bspline-basis; I4 was dev-server noise). Control audit: stream B fixes units U1-U10 (`briefs/notes/08-control-audit.md`) and sends ids; stream A's items are done (`c01f31ce0`). Remaining for 08 acceptance: B's audit units; `just check`; then report 08 to the owner as ready except L39 waves. Not investigated: de Boor's t puck shows raw `state.t` while its range follows the domain.
- **Gate:** `sh .command-logs/h13-gate.sh` lint line is too long: use `.command-logs/h15-gate2.sh`; run `just unit` directly (exits 127 inside `sh`; 39 min).
- **Guided previews:** recipes name controls in `src/learning/chapter/guidedExampleHighlights.ts` (+ `guidedExampleHighlightExpectations.test.ts`). After a rename: fix the label, `node scripts/generate-guided-example-inventory.cjs`, `just build`, `sh .command-logs/h15-capture-run.sh` (full run).
- **Demonstration posters/clips:** a conversion leaves rows in `scripts/demonstration-preview-*.cjs` stale; list with `node .command-logs/h15-stale-ids.cjs` and `node .command-logs/h15w2-stale-rows.cjs`, recapture with `.command-logs/h15-demo-batch.sh` (edit ids; preview on 4474 after `just build`; the capture retries timeouts and extrema's intermittent first frame). `just smoke-built demonstrations --grep provenance` must pass (CI line 140).
- **Stream B** ("Board workspace lane B handler 4", `lane-b.md`, branch `lane-b`) sends ids; pick with `sh .command-logs/h13-pick.sh <id>`, one at a time. On a `fragments/index.ts` conflict the resolver may bring `waves` back: remove ` waves,`, ` ...waves.sl,`, ` ...waves.en,` and duplicate import lines; take theirs for `lane-b.md`; `git -c core.editor=true cherry-pick --continue`; tsc. Never pick merges.
- **Owed:** extrema poster anti-aliasing differs intermittently in batches (open, retried); linear-map poster lost its a1/a2 caption; 22 px puck buttons (task 09).
- Lane practice: shared `08-lane.md` plus a lane brief (template `briefs/08-lane-L31-L33.md`). Framing: must-marks on key points and a tight `followView`, never a canvas-sized intent. Check Slovenian yourself.

## For the owner

- **Lesson-mode room (asked 2026-11-27; L39 waves held on it):** in lesson mode the free column between the lesson card and Odčitki (~470 px at 1440) needs more zoom-out than the director's 2.2 limit (`fitIntent.ts:32,55-60`, `viewDirector.ts:465-467`), so wide content sits under cards (prob-simulation, every waves step). The rounds 1-10 sweep fixed growth, fourier-coefficients and logistic-map by widening each graph's own window (20-35 % smaller plots in free mode too); growth data still fills ~1/3 of the width in lessons. Choice: per-graph widening, raise/adapt the 2.2 cap in lesson mode, narrow Odčitki, or a taller board / strip beside the card (a long prompt at 1280x720 scrolls behind "Več vsebine").
- Smaller: a "Reset layout" button (not in the spec; `resetAll` exists); inversion's board chip repeats the first Odčitki row; a table readout kind (task 10 candidate); puck +/- buttons are 22 px (the CountSetter smoke guarded 38/44 px; task 09).
- Daily scheduled run 2026-11-27: success.
