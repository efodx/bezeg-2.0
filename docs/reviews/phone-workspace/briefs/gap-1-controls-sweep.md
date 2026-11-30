# Brief: controls-sweep scripts after the inspector's removal (handoff-v13)

Role: bezeg-worker, Sonnet medium. Edit only `scripts/controls-sweep/**`. Do not commit or push. Never use `git stash`.

## Goal

The workspace inspector (`#workspace-inspector`, `#inspector-content`) was removed when graph tools became the "Orodja" board card (`#board-card-tools`; ADR `docs/adr/0063-cards-on-the-board.md`). The controls-sweep scripts still query the old ids, so they time out or measure nothing:

- `scripts/controls-sweep/fresh-visit.cjs:49`
- `scripts/controls-sweep/shot.cjs:5,24` (default `--selector`)
- `scripts/controls-sweep/sweep.cjs:29,140,142,147`

Acceptance:

1. Each script targets the current Orodja card (find its root, content and fold/`details` structure in `src/workspace/cards/` and `src/workspace/presenter/`; check how `tests/*.cjs` locate it, e.g. search `board-card-tools`). Where a script forced the inspector open or unclipped it, do the equivalent for the card (unfold it if folded; lift its height clipping for full-length capture), or drop the step with a one-line comment if the card needs nothing.
2. Each script runs to completion against the running preview `http://127.0.0.1:4471/bezeg-2.0/` (production build; do not start or stop servers) on at least two graphs, one of them `bezier/curve`, and produces non-empty output. Read each script's header for its arguments. In Git Bash, prefix commands that pass `/bezeg-2.0/...` routes with `MSYS_NO_PATHCONV=1`.
3. Show the failure first: run each script once unchanged and record how it fails.
4. `just lint scripts/controls-sweep` clean.

Out of scope (report only, do not edit): `scripts/guided-example-control-steps.cjs:50` and `scripts/lesson-crawl/crawl.cjs:82,164` also name `workspace-inspector`; say in one line each whether it looks broken or is a harmless fallback.

## Return

At most 200 words: per file `file:line` changes, the before failure and the after result, the lint result, the two out-of-scope verdicts. Put outputs or logs under `docs/reviews/phone-workspace/notes/gap-1/`.
