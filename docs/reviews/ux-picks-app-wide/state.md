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
- **Follow-up order (handler 17, owner "coordinate with that stream and decide", 2026-11-29):** done: typo-tolerant library search (`1f63912e7`), keyboard grip pickup (`a627cb05d`); the inversion chip hiding in that commit broke the lesson smoke T5 (in the lesson the Odčitki row is not visible, the chip is the only visible state sentence) and was restored in `3b52e1a0c` — hide it only where the row is visible, or leave it; de Boor t puck already formatted (no change); bisection Orodja fold comes from the shared two-open budget, contents correct (no change). Linear-map poster caption restored, poster-only (clips sweep a₁) (`5e02f5332`, CI green). (e) Taylor and (f) phase-portrait were measured on production after phone 3d; two fixes (readouts rect-read gate, caption layout cache) gave no reliable gain and were reverted (see Follow-ups). **The follow-up list this stream could do is exhausted.** Dropped: "Reset layout" button (new control). Phone stream says only (e) conflicts; it reads PuckStrip.tsx, cardSpecs.tsx, BoardCards.tsx and pucksModel.ts: tell it before changing their exports.
- Decisions in force:
  - text is a catalog `Message` or `FormattedValue`;
  - per-family fragments (ADR 0066);
  - points are rows and legend only;
  - display switches are actions with `pressed`;
  - 3D boards: no view director, camera in Orodja;
  - tables/lists and auxiliary views stay in Orodja;
  - U8 linear-map "Način prikaza" stays in Orodja (choice puck cap 4).

## Where things are (branch `board-workspace-2`)

- **Master:** `cbca8e75a` and later (phone stream publishes too) plus this note (handler 17). `origin/board-workspace-2` is stale at the pre-rebase `895555169`; master is the record, never force.
- **Publish:**
  - `just publish --background --recipe <runtime|tooling|docs> --base <full origin/master sha> --commits <id,id,...>`. The ids are comma-separated. Git refuses `$(...)` in this worktree, so get the sha first.
  - Then run `just publish --wait --timeout 7200` in the background.
  - `git add -u` misses new files: check `git status` for `??`.
- **Checks:** lane-focused checks miss the real-graph shared tests (`src/graphs/base/*.graphs.test.tsx`) and the lesson smokes, so run the full `just check` for big diffs.
- **Phone stream:** session "Phone prototypes handler 1" runs task 09 step 3 (see Task status). Prototype report: `.claude/worktrees/phone-proto/docs/reviews/phone-proto/REPORT.md` (local branch, not pushed).
- **Stream B** ("Board workspace lane B handler 4") is idle. If it sends ids, pick them with `sh .command-logs/h13-pick.sh <id>`; on an inventory totals conflict run `node .command-logs/h16-inventory-totals.cjs`.
- **Servers:**
  - 4474: production preview of this worktree's `build/`; stopped. Start with `node node_modules/vite/bin/vite.js preview --port 4474 --strictPort --host 127.0.0.1` (the `npx` form exits 127 here) after `just build`.
  - 4460: the ux-picks reference, under the watchdog `Desktop/bezeg-ux-picks/keep-vite.ps1`. The owner keeps that branch and worktree.
  - 4483: dev server, when up.

## Follow-ups (not regressions; small slices if the owner wants them)

- **Taylor lesson walk:** each Next click is one 57-112 ms synchronous task; settle 406-414 ms (limit 900). Production profile (handler 17, `.command-logs/h17-w5/`): about 40 ms is `BaseGraph` morphStep/setBoundingBox/replaceScene, React about 11 ms, lesson math-fit about 3 ms. Four measured fixes so far gave nothing. A real fix is in shared `BaseGraph` scene replacement; treat it as its own slice with the real-graph shared tests.
- **Phase-portrait drag under 4x throttle:** p95 50-67 ms on every drag (limit 40); the "first drag only" result was a script bug. Production profile: `seedCaptionOffset` about 40%, `syncBoard` about 30%, React about 6%. A readouts rect-read gate (patch `.command-logs/h17-w5/readouts-gate.patch`) and a per-update caption layout cache (`.command-logs/h17-w6/ab.log`) were measured A/B and gave no reliable gain: p95 sits on frame-quantised 50/66.7 ms steps. Relaxing the throttled limit or rethinking caption placement is an owner call.
- **Kept from task 10:** `StaticToolsCard` (test-only fallback when `boardOverlay` is absent) and the written-but-unread `status` SettledReadout fields in about 20 graphs.
- **Owed:** extrema poster flips between two captures (sha 94b539… vs 479d6d…, ~660 px sub-pixel shift on the parabola); handler 17's worker could not reproduce it in ~25 runs, and a second present in one capture always gives 479d (`briefs/notes/h17-w4.md`). 22 px puck buttons (task 09).

## For the owner

- **Memory, 2026-11-29 (handler 17):** twice the machine ran low on memory and Claude Code stopped the 4483 dev server and publish waits; the detached publishes kept running. Owner: "Resume and free memory" (restart waits; stop only this stream's stale servers). The 4472/4474 previews are stopped; 4483 is down.
- **Asked 2026-11-29 (handler 17):** the follow-up list is exhausted; what should this stream do next, or should it stop while the phone stream finishes task 09?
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
