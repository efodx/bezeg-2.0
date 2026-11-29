# Task 10 slice C: remove the old per-graph readout and legend panels

Shared brief for the two slice C workers (handler 16, 2026-11-29). Your own lane (which files you own) is in your prompt.

## Role

Bezeg implementation worker. Edit files in the worktree `C:/Users/1337Hacker/Desktop/bezeg-2.0/.claude/worktrees/board-workspace` (branch `board-workspace-2`), with the worktree root as cwd. Do not commit, push or create worktrees: a worktree inside this one breaks ESLint. Another worker edits other graph families at the same time, so touch only the files you own, and preserve every change you did not make.

## Goal

Source: `docs/tasks/ux-picks-app-wide/10-closeout.md`, step 1 and "Slices"; triage `briefs/notes/10-triage.md` row 2.

Every converted (declared) graph still renders its old Orodja readout and legend panels, marked `data-declared-panel`. On a declared graph the workspace hides them (`workspace/cards/tools.css:5`, `ToolsBody.tsx`, `toolsContent.ts`), because the Odčitki and Legenda cards now show the same content from the declaration. The parity tool that compared the two was removed in `d1801252d`, so these panels are now dead markup. Delete them from the graph files you own, together with any code, props and imports that only they used.

## Settled decisions

- **waves stays.** It was skipped by the owner and stays undeclared. Leave its own `ReadoutList`/`LiveReadout` panel (`WavesGraph.tsx` around lines 1157-1161) untouched. The marker CSS, the `declared` prop, `panelHasContent(declared)` and `toolsCardSpec(declared)` stay too.
- **Shared components stay:** `ReadoutList`, `ReadoutHeading` and `LiveReadout`.
- **Keep what is not a duplicate:** controls, data editors, tables/lists and auxiliary views that stay in Orodja by decision (see `docs/reviews/ux-picks-app-wide/inventory/08-orodja-controls.json`), and anything marked `data-parity-retained`. Delete only a panel whose content the declaration already shows: its readout rows, notes and legend entries.
- If a panel holds a mix of duplicate and non-duplicate content, delete only the duplicate part.
- If you cannot tell whether something is a duplicate, leave it and list it.
- Do not change the declarations, the mathematics, or any catalog key that is still used. A catalog key only the deleted panel used may be removed from both `sl.ts`/`en.ts` (or the family fragment), in lockstep.

## Tests

Some tests read the old panel text or count `data-declared-panel`. Repoint each assertion to the declaration (`renderDeclaration` in `src/graphs/base/declare/declarationRender.ts`) or to the card. Delete an assertion only when it tested the removed duplicate itself, and say so. Never weaken a test of behaviour.

## Checks

1. Run `just unit` for each family directory you touched, plus `src/graphs/orodjaAudit`.
2. Run `just typecheck` and `just lint <changed files>`.
3. If you changed or removed a catalog key, run `just check-localization`.
4. Check search: `rg -n "data-declared-panel|declaredPanel" <your paths>` returns nothing, apart from mentions you explain.

Only one heavy run at a time on this machine: run your unit tests family by family, not all at once.

## Return

At most 250 words:
- files changed, as counts per family;
- anything you left and why;
- catalog keys removed;
- tests repointed or removed;
- check results, with log paths.

Bulky lists go to `.command-logs/h16-slice-C-<lane>.md`. If you get HANDOFF, write a note there and return.
