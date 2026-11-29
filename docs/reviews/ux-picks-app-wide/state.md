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

- 01-08 on master. 08 is complete. L39 waves was skipped by the owner (2026-11-29: "If the problem is only for this lesson, simply skip it"), so waves stays undeclared on the old workspace; do not revert the revert.
- 10 is done; slice F (phone CSS) was handed to task 09 step 3 (handler 17, 2026-11-29). Evidence: `docs/tasks/ux-picks-app-wide/10-closeout.md`, "Status".
- 09: the owner picked B (bottom sheet) and left O2-O5 to the phone session (master `2848c70c3`). Step 3 slices 3a-3g run in the separate phone stream: worktree `.claude/worktrees/phone-workspace`, state note `docs/reviews/phone-workspace/state.md`, session "Phone prototypes handler 1". It owns GraphHost's phone switch, `src/workspace/phone/` and the phone CSS; this stream stays out of them.
- **Follow-up order (handler 17, owner "coordinate with that stream and decide", 2026-11-29):** done: typo-tolerant library search (`1f63912e7`), keyboard grip pickup (`a627cb05d`); the inversion chip hiding in that commit broke the lesson smoke T5 (in the lesson the Odčitki row is not visible, the chip is the only visible state sentence) and was restored in `3b52e1a0c` — hide it only where the row is visible, or leave it; de Boor t puck already formatted (no change); bisection Orodja fold comes from the shared two-open budget, contents correct (no change). Linear-map poster caption restored, poster-only (clips sweep a₁) (`5e02f5332`, CI green). (f) phase-portrait profiled, no change (see Follow-ups). Nothing is left before phone slice 3d. After 3d: (e)+(f) together, the workspace re-render per edit (Taylor Next click, first drag) (the phone stream owns DemonstrationWorkspace.tsx and lesson navigation until then). Dropped: "Reset layout" button (new control). Phone stream says only (e) conflicts; it reads PuckStrip.tsx, cardSpecs.tsx, BoardCards.tsx and pucksModel.ts: tell it before changing their exports.
- Decisions in force:
  - text is a catalog `Message` or `FormattedValue`;
  - per-family fragments (ADR 0066);
  - points are rows and legend only;
  - display switches are actions with `pressed`;
  - 3D boards: no view director, camera in Orodja;
  - tables/lists and auxiliary views stay in Orodja;
  - U8 linear-map "Način prikaza" stays in Orodja (choice puck cap 4).

## Where things are (branch `board-workspace-2`)

- **Master:** `2848c70c3` plus this note (handler 17). `origin/board-workspace-2` is stale at the pre-rebase `895555169`; master is the record, never force.
- **Publish:**
  - `just publish --background --recipe <runtime|tooling|docs> --base <full origin/master sha> --commits <id,id,...>`. The ids are comma-separated. Git refuses `$(...)` in this worktree, so get the sha first.
  - Then run `just publish --wait --timeout 7200` in the background.
  - `git add -u` misses new files: check `git status` for `??`.
- **Checks:** lane-focused checks miss the real-graph shared tests (`src/graphs/base/*.graphs.test.tsx`) and the lesson smokes, so run the full `just check` for big diffs.
- **Phone stream:** session "Phone prototypes handler 1" runs task 09 step 3 (see Task status). Prototype report: `.claude/worktrees/phone-proto/docs/reviews/phone-proto/REPORT.md` (local branch, not pushed).
- **Stream B** ("Board workspace lane B handler 4") is idle. If it sends ids, pick them with `sh .command-logs/h13-pick.sh <id>`; on an inventory totals conflict run `node .command-logs/h16-inventory-totals.cjs`.
- **Servers:**
  - 4474: production preview of this worktree's `build/` (rebuilt at 444b4a855's code).
  - 4460: the ux-picks reference, under the watchdog `Desktop/bezeg-ux-picks/keep-vite.ps1`. The owner keeps that branch and worktree.
  - 4483: dev server, when up.

## Follow-ups (not regressions; small slices if the owner wants them)

- **Taylor lesson walk:** each Next click is one 50-65 ms synchronous task, mostly forced layout. Settle is 355-454 ms, within the 900 ms limit; the longer settle is the intended glide. The two measured fixes barely helped and were reverted. A real fix targets the React commit reads and curve replot in the Next click (`briefs/notes/10-fuzz-probe.md`).
- **Under 4x throttle:** the phase-portrait point drag has p95 49.9 ms (limit 40). Handler 17 profiled it (`briefs/notes/h17-w3.md`): only the first drag per load is slow, and the cost is the workspace React re-render per edit (ReadoutsBody, BoardCards, DemonstrationWorkspace, GraphHost), the same root as the Taylor walk. Do it with (e) after phone slice 3d, measured on a production preview, not dev.
- **Kept from task 10:** `StaticToolsCard` (test-only fallback when `boardOverlay` is absent) and the written-but-unread `status` SettledReadout fields in about 20 graphs.
- **Owed:** extrema poster flips between two captures (sha 94b539… vs 479d6d…, ~660 px sub-pixel shift on the parabola); handler 17's worker could not reproduce it in ~25 runs, and a second present in one capture always gives 479d (`briefs/notes/h17-w4.md`). 22 px puck buttons (task 09).

## For the owner

- **Memory, 2026-11-29 (handler 17):** twice the machine ran low on memory and Claude Code stopped the 4483 dev server and publish waits; the detached publishes kept running. Owner: "Resume and free memory" (restart waits; stop only this stream's stale servers). The 4472/4474 previews are stopped; 4483 is down. Master `5e02f5332`, CI green.
- **Not rendered by any card:** Coons' declared corner status and the Euler/Notable per-row "zunaj pogleda" text. Both were only in the hidden panels, so they are not regressions.
- **Lesson-mode room** is settled for now by skipping waves. prob-simulation's content still sits partly under the cards. Ask again if a later lesson hits it.
- **Smaller:**
  - a "Reset layout" button;
  - inversion's board chip repeats the first Odčitki row;
  - table readout kind and dropdown puck kind;
  - de Boor's t puck shows raw `state.t`;
  - bisection's Orodja opens folded at 1440x900;
  - the Odčitki card grip does not move with ArrowRight;
  - library search is not typo-tolerant.
- **Daily scheduled run:** 2026-11-28 failed on a parity golden (parity is now removed). Every master push since `27afa61bc` is green.
