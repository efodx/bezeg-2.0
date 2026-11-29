# Task 10 slice C, lesson tests: repoint to the declaration

Shared brief for two workers (handler 16, 2026-11-29). Your file list is named in your prompt.

## Role

Bezeg test worker. Edit only the test files on your list, plus a new testutil if you need one, in the worktree `C:/Users/1337Hacker/Desktop/bezeg-2.0/.claude/worktrees/board-workspace`. Use the worktree root as cwd. Do not commit, push or create worktrees. Another worker edits the other list at the same time.

## Context

Slice C (`briefs/10-slice-C.md`) deleted every declared graph's old Orodja readout and legend panels, the `data-declared-panel` markup. The workspace already hid those panels, so learners see no change: the Odčitki and Legenda cards show the same content from the graph's declaration. The graph tests are repointed and green.

The lesson scene tests in `src/learning/content` still read the removed `[data-readout]` rows and the status/live DOM, and fail. The `just check-changed` log `.command-logs/2026-11-29T09-17-19-898Z-8152-a58c5c1f.log` has 395 failures in 53 files.

## Do

1. Repoint each failing assertion to the same value or sentence read from the declaration. Reuse the existing helpers before writing new ones:
   - `src/graphs/base/declare/declaredReading.testutil.ts`: `declaredRows`, `declaredNotes`, `declaredStatusLines`, `valueWithUnit`, `status()`;
   - `src/graphs/compgeo/declaredText.ts`;
   - `src/graphs/projective/projectiveReading.testutil.ts`;
   - `renderDeclaration` in `src/graphs/base/declare/declarationRender.ts`.
2. A lesson test that checks what the learner reads after a scene action must keep checking it, now through the declaration.
3. Delete an assertion only when it tested the removed markup itself: DOM structure, live-region role, or panel-vs-declaration equality. Count those deletions.
4. Never weaken a mathematical or step-content check.
5. Do not edit source files or lesson content. If a test shows a source bug, report it.

## Checks

1. `just unit <file>` per file, then `just unit` on the whole list. Run one heavy test at a time.
2. `just lint <your files>`.
3. `just typecheck`.

## Return

At most 200 words:

- per-file result;
- counts repointed vs deleted, with the reasons;
- source issues found;
- log paths.

Append details to `.command-logs/h16-slice-C-lessons-<A|B>.md`. If you get HANDOFF, write the exact remaining failures there and return.
