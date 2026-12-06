# Working on Bezeg

Find your spec in the [docs index](docs/README.md). Search first and read only the sections needed for your change.

- Apply the [product, engineering and release guardrails](docs/guardrails.md). Start with `just --list` and choose [checks](docs/commands.md) for the affected behavior.
- At Codex task start and bounded work boundaries, check the [handler context budget](docs/agent-workflow.md#handler-context-budget-codex). Prepare an authorized fresh-chat handoff at 150k and collect worker notes at 190k. Claude follows its [budget hook](docs/agent-workflow.md#handler-context-budget-claude).
- Delegate bounded, separable code implementation and fixes. Read the [workflow](docs/agent-workflow.md) (Claude starts with the [handler card](docs/agent-workflow/handler-card.md)). Workers own their slice and evidence and leave further delegation to the handler. The handler owns scope, verification, [review routing](docs/agent-workflow.md#review-routing) and Git.
- Use the [controls catalogue](docs/controls.md) and inspect changed panels at 310 px. Follow the [localization and lesson text contract](docs/localization.md#contributor-workflow). Keep [scene actions synchronous](docs/current-architecture.md#interaction-and-update-flow).
- Preserve unrelated edits. Commit verified slices, then fetch and rebase your new commits onto `origin/master`, recheck and push `origin HEAD:master` as a fast-forward. Only the handler pushes. Use [`just publish`](docs/commands.md#publication) for the gated sequence. Report hashes and checks. Preserve existing history.
- Keep a bounded spec with acceptance criteria in `docs/specs/`. Link any executable tasks back to it. Follow the [closeout policy](docs/specs/documentation-lifecycle.md) for contracts, decisions and evidence.
