# Developer commands

Install dependencies with `npm ci` using [.nvmrc](../.nvmrc). Start with `just --list`. Use `just` for local checks so heavy tests share machine-wide slots.

| Need | Command |
| --- | --- |
| Focused tests | `just unit <test-file>` |
| Types, lint, affected tests and build | `just check-changed [ref]` (default `origin/master`) |
| Full local unit gate and build | `just check` |
| Localization | `just check-localization` plus focused tests |
| Production preview | `just build` then `just preview` |
| Browser smoke | `just smoke …`, or `just smoke-built …` after `just build` |
| Lesson smoke | `just smoke-lesson <lesson-id> …` |
| Inspector screenshot | `just shot --width 310 --selector <panel>` |
| Interaction measurements | `just probe --help` and [performance plan](performance-plan.md) |

Use distinct `SMOKE_PORT` values for concurrent runs. `just preview` and `just smoke-built` verify runner build provenance. Logs go to `.command-logs/`. Set `BEZEG_VERBOSE=1` to stream full output. Hosted CI verification is separate from local evidence.

## Agent skills

Use [smoke-tester](../.agents/skills/smoke-tester/SKILL.md) with the [browser checklist](smoke-tests.md). See the [workflow](agent-workflow.md) for delegation.

## Publication

Handler only. From a clean checkout, run `just publish --recipe <docs|tooling|runtime> --base <commit> --commits <id,id,...>`. Supply exactly the new commits, oldest first. The gate fetches, rebases, checks the resulting revision and fast-forward pushes to `origin/master`. Resolve a mechanical conflict and recheck affected files. After a conflict or rejected push, verify the current commit IDs before retrying. [Gate contract](specs/fail-fast-publication-gate.md)

Pass `--background` for a detached publish worktree, then wait using `just publish --wait`. Read its final result before dependent publication. Use `just ci <sha>` to inspect hosted checks. [Detached publication](adr/0043-background-publish-worktree.md)

## Checking one converted graph

`just graph-check <graph-id> [--route <path>] [--base <url>] [--seeds N]` checks the declaration contract and per-graph declaration test. `--base` adds probe and short fuzz. Report its summary and failures. [Conversion guide](guides/converting-a-graph.md)

## Session process cleanup

See [the Windows session cleanup script](../tools/session-cleanup/session-cleanup.ps1) for Claude-owned processes and `start -DryRun`. Logs are in `.command-logs/session-cleanup.log`.
