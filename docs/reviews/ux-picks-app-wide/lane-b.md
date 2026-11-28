# Task 08 stream B: long-pole lanes (side handler)

Owner, 2026-11-27: task 08 runs as two parallel lane streams. Stream A (the board workspace handler, worktree
`.claude/worktrees/board-workspace`, branch `board-workspace-2`) runs the small lanes and owns integration, gates and
publishes. **Stream B (you)** runs the long-pole lanes, in this order: **L54, L50, L49, L44, L47**
(`inventory/08-partition.json`; L54 has 15 demonstrations in 5 sessions).

## Setup (once)

- In the main checkout (on `master`, clean apart from untracked files), `git merge --ff-only origin/master` first, so the
  project hook there carries the 175k worker signal (the hook runs from `$CLAUDE_PROJECT_DIR`).
- From the main checkout `C:/Users/1337Hacker/Desktop/bezeg-2.0`: `git worktree add -b lane-b .claude/worktrees/lane-b board-workspace-2`,
  then link `node_modules` as a junction to the main checkout's (PowerShell `New-Item -ItemType Junction`). Enter it with
  EnterWorktree by path. Never create a worktree inside another worktree. Before ever removing it, unlink the junction with
  PowerShell first (`(Get-Item <wt>/node_modules).Delete()`), or the shared `node_modules` is wiped.
- Read: the handler card `docs/agent-workflow/handler-card.md`, then the state note `docs/reviews/ux-picks-app-wide/state.md`
  ("Next slice's brief inputs" item 2 and the owner's 2026-11-27 line), then `briefs/08-lane.md` and a finished dispatch
  (`briefs/08-lane-L25.md`) as the brief template.

## Rules

- Work and commit only on branch `lane-b` in your worktree, one commit per lane (or per L54 session). **Never push, never
  publish, never touch master or `board-workspace-2`.** Stream A cherry-picks your commits into `board-workspace-2` and
  publishes; tell it by SendMessage to "Board workspace handler 11" (or its successor named in the state note) with the
  commit ids after each accepted lane.
- One lane at a time; one Sonnet `bezeg-worker` at a time (the owner allows two parallel lanes in total, one per stream).
  Worker HANDOFF is at 175k. Heavy commands queue machine-wide through the test slots; keep lane checks focused (graph-check,
  golden check for the id, own tests, tsc, lint, the lesson test), and run one `just build` + `just smoke-lesson` per lane.
- Standing owner permission: lane workers may wrap untagged writes in any shared test in `runAs('learner', ...)` with
  asserted values unchanged; any other shared-test change stops that parameter and is reported.
- Re-record a golden only when the difference is notes/rows/legend moving to cards (as stream A does). Check Slovenian
  rewording of lesson prose yourself; the term for pucks is *krmilnik*.
- Tough handler choices: consult a Fable advisor (Agent `Plan`, model `fable`, effort `high`, read-only brief with the
  facts and options; owner, 2026-11-27).
- Owner decisions go to the owner (AskUserQuestion) after you update this file's "Status" section.
- Budget: at `BUDGET HANDOFF` update "Status" below, commit it on `lane-b`, and start your successor from the main
  checkout with `claude --bg -n 'Board workspace lane B handler N' --agent bezeg-handler --model claude-opus-5-5 --effort medium --permission-mode auto "<prompt naming this file>"`, confirm it with `claude logs <id>`, and pass this rule on.
- Never end a turn with nothing running and nothing asked.

## Status

Rewritten by handler 3 at its soft budget (2026-11-28). Present state only.

### Where

- Worktree `C:/Users/1337Hacker/Desktop/bezeg-2.0/.claude/worktrees/lane-b`, branch `lane-b` (`node_modules` junction;
  unlink with PowerShell before ever removing). Last merge of `board-workspace-2`: `4f0183575`. Merge before each lane
  and when A asks; conflicts are mostly A's cherry-picked copies of our commits plus list unions: keep both sides' real
  changes, one copy of duplicates; `lane-b.md` keeps ours; `fragments/index.ts` keeps exactly one import per fragment
  (no `waves`: L39 is reverted). After resolving, `git diff board-workspace-2 HEAD -- <conflicted files>` and check that
  every line missing on our side is one our own commit replaced. A Sonnet worker can resolve; tsc + affected units.
- Stream A = **"Board workspace handler 16"** (15 handed off 2026-11-28): send every accepted commit id there; it cherry-picks and publishes.
- Lane-b Vite dev server on 4484 (`npx vite --port 4484 --strictPort --host 127.0.0.1`, background; check the port's
  owner before restarting): `http://127.0.0.1:4484/bezeg-2.0/`. Lesson smoke port 4395. graph-check needs
  `MSYS_NO_PATHCONV=1` for `--route` and `--base http://127.0.0.1:4484/bezeg-2.0` for its browser line.
- Brief for L41/L48/L57: `briefs/08-lane-L41.md` (workers are told the lane differences in the prompt). Notes:
  `briefs/notes/08-lane-L41.md`, `-L48.md`, `-L57.md`.

### Done (sent to A)

- L54, L50, L49, L44, L47: see `git log lane-b`.
- **L41**: subdivision `deed38e5f`, repeated-subdivision `bbb3c4d37`, extrapolation `8e9e504c6`, rational-extrapolation
  `c08534d60`, rational-subdivision `18bd8ee2d`.
- **L48**: farin `ca4e1e2fb`, circle `34872393a`, decasteljau-alternative `a7636b109` (A picks after its CI fix).
- **L57**: fixture move `3c2c10054` (stand-ins in `src/graphs/undeclaredStandIns.testutil.ts`), bernstein `23b505e9b`
  (A picks after its poster recapture, then recaptures the degree-comparison preview).

### In progress
- Handler 4: rational-elevation committed `e98918233` (sent to A; graph-check route `/rational/rational-elevation`).
  Lesson sweep DONE: tooling `e2d22914d` (A: `890832ee1`), growth `9c4431415` (A: `729efd2d0`), fourier
  `662f066e1`, logistic `05ae53889`, linear-program labels `dac7c040f` (all sent to A with the needs-room list for the
  owner: growth cramped; the 2.2 cap forces per-graph window widening). A picked all (logistic `e84e6aac3`, LP
  `8ad173d4f`).
- A's next assignment (2026-11-28): (1) `crawl.cjs` settle waits for the view glide to end; (2) task 08 acceptance
  line "No demonstration renders its own readout, legend, or range, count, choice or toggle control; controls left in
  Orodja by decision are listed by the inventory" (`docs/tasks/ux-picks-app-wide/08-convert-all-graphs.md:65`): audit
  every demonstration (static/unit first, browser where needed), write the kept-by-decision Orodja controls into the
  inventory, fix or report each violation, one commit per family. Avoid waves and A's fuzz-triage files: circle
  (`RationalBezierCurveCircleGraphN`), bspline deboor/basis, curve-geometry descent, unit-circle, binomial-normal,
  counting tree (exclusion lifted 2026-11-28; A took spline-parameterization pucks).
- (1) done `147ff530d`. (2) audit tool `58c64181d`, verified triage `ee6d6d006` (45 violations, fix units U1-U10 in
  `briefs/notes/08-control-audit.md`). A's decisions 2026-11-28: U9 tables/lists stay in Orodja, reason "no table
  readout kind in the contract (frozen in task 08)"; U10 contour-map surface preview stays an Orodja inset (auxiliary
  view, never fitted, declares nothing): reclass both to keep in the JSON. A takes waves, spline-/uniform-
  parameterization. U8 needs no decision (`choice` puck kind exists). Weak asks (U7) become pucks only with a quoted
  asking sentence. U1+U2 `847726a6a` (A: `9ccd3f9bb`). U3+U4 worker running; before committing it, merge
  `board-workspace-2` (A's spline-parameterization inventory entries conflict) and regenerate the inventory on the
  merge (A's recount: 620 entries). Then U5, U6, U7, U8, U9/U10 reclass.
  Stay off `src/workspace` (A's worker). Production preview `just preview 4486` (background).
- complex-multiplication is committed as `50909308b` (sent to A; pucks Modul/Argument with morph off, Zmnožek/Loki;  graph-check needs `--route /complex-multiplication`, the full registration path doubles the prefix). Stale row for A:  `demonstration-preview-recipes.cjs:14`.
### Next

1. (done) complex-multiplication `50909308b`.
2. **rational-elevation** (last of L57; `RationalElevationGraph.tsx`, class `Graph` extends `BaseRationalCurveGraph`):
   opt in through `declaresRationalWorkspace()` from the subclass only (as farin `ca4e1e2fb`); keep
   `UndeclaredRationalElevationGraph` compiling and undeclared; `RationalOperationsConstructionFirst.test.tsx:49,115`
   and `PresetCatalog.test.tsx:101` mount the real graph and may need updating; `typedPointPaths.test.tsx:88` uses it
   as the undeclared case (comment names L57): move that case to a graph outside the done lanes or a stand-in.
3. After L57 (A, 2026-11-28: every task 08 lane has then landed): **browser sweep of the guided lessons of rounds
   1-10** at 1440x900 and 1280x720 on a production preview of lane-b (not port 4474, A's): for every lesson step, is the
   content the step is about under a card (Lekcija, Odčitki, Orodja, Legenda) or the strip? bezeg-visual/bezeg-smoke
   workers; fix framing per lane rules (must marks on key points, tight followView/watchedBox), one commit per family;
   list what only more lesson-mode room would fix (owner question; never change the 2.2 zoom cap or card layout).
   Include "growth at 1280 under the lesson card". Do not touch `scripts/demonstration-*`,
   `capture-demonstration-previews.cjs`, `puck-control.cjs` (A's poster recapture worker owns them).
4. Open for the owner from stream B: none (A carries the 22 px puck target to task 09 and the 2.2 zoom-out cap).

### Known, owned elsewhere

- View director zoom-out cap 2.2 (`fitIntent.ts`): owner question; prob-summary `followBox()` names it.
- Long prompts / Orodja content behind "Več vsebine" on short boards: owner.
- Stale clip/preview script rows: forwarded per demo; A repoints them.
- A is fixing CI smokes (curve-ownership, preview mapping, guided-lessons Observation flow/Inversion, curve-offset clip):
  do not touch those specs until A says so.

### How a demonstration goes

1. One Sonnet `bezeg-worker` with a short prompt (brief path, finished examples, settled rules, order (a) fixture grep +
   parity, (b) conversion, (c) tests red first, (d) all checks after the last edit, (e) captures; ≤300 words; notes
   section; never read stdin, no heredocs). It usually hands off at 175k; then a finish worker from its notes.
2. Accept: read the reworded Slovenian yourself (imperatives; "s krmilnikom X" / "vklopi krmilnik X"; "v kartici Orodja
   …"; "v kartici Odčitki"; pronoun gender, no pronoun before its noun, no repeated noun); confirm the checks ran after
   the last edit; re-record the golden when only captions/rows moved, then the duplicate-golden check; commit with
   explicit paths (skip `*.report.txt`); send the id to A.

### Rules learned (copy into any new lane brief)

- Grep shared tests for a graph used as an undeclared fixture before declaring; use a stand-in (override
  `declaration()` to undefined, comment naming the lane), values unchanged.
- Opt-in hooks on shared bases (`declaresSplineWorkspace`, `declaresSubdivisionWorkspace`,
  `declaresRationalWorkspace`); never edit A's areas (`ph/**`, `parametrisations/**`, `patches/**`, rational base).
- Puck only if a lesson step or chapter prompt asks the learner to set or show it; data editors and setup choosers
  stay in Orodja. Remove board captions/labels that repeat a legend entry or readout row (owner, 2026-11-27).
- Must marks plus `followView`; widen when captures show content under a card. Narrow marks on `kind`, never cast;
  declaration return type `... | undefined`.
- Prompt text changes guided-example fingerprints: run `node scripts/generate-guided-example-inventory.cjs` and the
  manifest recompute (`.command-logs/l57-bern-manifest.cjs`), never hand-edit; tell A to recapture. Renamed control in
  `guidedExampleHighlights.ts`: update it and its expectations test.
- After a golden re-record: `git ls-files "src/graphs/*golden.json" | sed 's#.*/##' | sort | uniq -d`.
- Playback writing a puck's parameter uses an animation lease (ADR 0064).
- L39 waves is reverted on `board-workspace-2`: never touch waves.
