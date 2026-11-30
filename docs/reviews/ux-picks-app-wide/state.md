# Board workspace stream: state

Present state only; rewritten in place at every handoff, about 8 KB at most. Plan: [task README](../../tasks/ux-picks-app-wide/README.md) (read whole), [spec](../../specs/ux-picks-app-wide.md) by section, [parameter writes](../../specs/parameter-writes.md), ADRs 0062 to 0067. Do not read the prototype's `docs/reviews/ux-picks/state.md`.

## Where

- Work branch `board-workspace-2`, worktree `C:/Users/1337Hacker/Desktop/bezeg-2.0/.claude/worktrees/board-workspace` (`node_modules` is a junction to the main checkout; unlink it with PowerShell before removing any worktree). `origin/board-workspace-2` is stale at `895555169`; master is the record; never force. Keep the worktree root as cwd; never create a worktree inside this one.
- Servers: production preview `node node_modules/vite/bin/vite.js preview --port 4474 --strictPort --host 127.0.0.1` after `just build` (the `npx` form exits 127 here). Dev: same with `--port 4483` and no `preview`. Workers that build in parallel use their own `--outDir` under `.command-logs/` and ports 4475-4479. Memory is tight: one heavy run at a time; Claude Code may stop background shells (owner: "Resume and free memory": restart waits, stop only this stream's stale servers).
- 4460: the ux-picks reference under the watchdog `Desktop/bezeg-ux-picks/keep-vite.ps1`; the owner keeps that branch and worktree.

## Standing owner directions

- "Stop and ask the owner before anything the plan marks as his (taste choices, feel-slice previews, stage sign-offs), after rewriting the state note."
- "When the owner needs to see something, serve it to the tailnet with `tailscale serve` and give the tailnet URL, never localhost."
- Successors start from the main checkout with `claude --bg -n 'Board workspace handler N' --agent bezeg-handler --model claude-opus-5-5 --effort medium --permission-mode auto "<prompt naming this note>"`, confirm with `claude logs <id>`, and pass this rule on.
- Never end a turn with nothing running and nothing asked (2026-11-22). Worker HANDOFF 175k; Opus workers allowed for hard slices; owner-reserved decisions still go to him (2026-11-27).
- **2026-11-30:** "don't stop, I want work finished"; then "loop do a few rounds of impeccable critique/polish and update". Skill: `~/.claude/skills/impeccable/SKILL.md` (critique `reference/critique.md`, polish `reference/polish.md`, edits read `reference/craft-floor.md`; run `scripts/impeccable context` once). Target: the desktop board workspace; the phone sheet is the phone stream's.

## Task status

- Tasks 01-08 and 10 are on master (10's slice F went to task 09 slice 3g). Waves (L39) stays on the old workspace (owner skip).
- Task 09 (phone) runs in its own stream: worktree `.claude/worktrees/phone-workspace`, note `docs/reviews/phone-workspace/state.md`. It owns `src/workspace/phone/**`, GraphHost's phone switch, the phone CSS, and PlaybackSlot removal in DemonstrationWorkspace.tsx. It reads PuckStrip.tsx, cardSpecs.tsx, BoardCards.tsx, pucksModel.ts and the card bodies: tell it before changing their exports. Its session address changes on restart (ListAgents).
- Decisions in force: text is a catalog `Message`/`FormattedValue`; per-family fragments (ADR 0066); points are rows and legend only; display switches are actions with `pressed`; 3D camera in Orodja; tables/lists and auxiliary views in Orodja; U8 linear-map "Način prikaza" in Orodja.

## Handler 17 work (2026-11-29/30)

- On master: typo-tolerant search, keyboard grip pickup, inversion chip restored (hiding it broke lesson smoke T5: in the lesson the chip is the only visible state sentence), linear-map poster caption (poster-only), de Boor small-board readout + Taylor c label (`093dca07f`, CI green).
- Committed locally, not yet published (smoke running, then one runtime publish):
  - `1ae50b23e` phase-portrait captions hold during a drag (p95 33.4 → 16.8 ms, 4x throttle, production A/B), guard for a cancelled touch;
  - `ae1698c69` one board redraw per lesson step (`BaseGraph.inBoardBatch`; 12-36 redraws per Next before), test `lessonStepBatch.test.tsx`; remaining Next long task is MathJax + `formulaRows.ts:139` formula fit;
  - `62f9ea24d` card polish (critique r1 items 5 part, 8, 9);
  - `63c25151a` board text polish (items 2 halo part, 7, 12 hint part).
  - Full `just check` passed apart from the r1 tests caught mid-edit.
- Polish loop: round 1 critique `docs/reviews/ux-picks-app-wide/polish/critique-r1.md` (27/40). Next: round 2 critique after the publish, then polish the non-taste items; item 10 (tab order) is still open from r1.

## Follow-ups

- Kept from task 10: `StaticToolsCard` (test-only fallback) and unread `status` SettledReadout fields in about 20 graphs.
- Extrema poster flips between two captures (`briefs/notes/h17-w4.md`); not reproducible on demand.
- Tools card height is a fixed 420 px proxy (`ToolsBody` `TOOLS_NATURAL`), not content-sized.

## For the owner (asked 2026-11-30, critique r1 taste calls)

- 1 cards cover the plot (auto-pan or shrink the plot by the card column?); 3 puck strip wraps to 3 rows at 1024 (cap one row with "Več"?); 4 readouts duplicated on board and in Odčitki (board copy only where it points at an object; inversion chip must stay); 6 lesson card heading larger than the card title; 11 three equal header buttons; 13 tall home hero; 2-part move phase-portrait key lines to Legenda.
- Not rendered by any card: Coons' corner status, Euler/Notable "zunaj pogleda" text (were only in hidden panels).
- prob-simulation content sits partly under the cards in lesson mode.
- Smaller, not taken: "Reset layout" button; table readout kind and dropdown puck kind.
