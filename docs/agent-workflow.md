# Agent workflow

The handler owns scope, acceptance and Git. Give workers separable slices with one owner per file, interface and shared resource. Workers return evidence and handoff notes. Start with one worker, at most three at once or two in a feature stream. Use focused `just` checks and distinct `SMOKE_PORT` values. [Handler card](agent-workflow/handler-card.md) · [Commands](commands.md)

## Model routing

Use supported settings for the host, or explicit settings from the task. Record requested and observed settings separately. For Codex, default to the [project config](../.codex/config.toml) for bounded work and use higher supported effort for demanding slices or browser smoke. In Claude use `bezeg-handler` for every handler session, `Explore`/Haiku for research, `bezeg-worker`/Sonnet for code, `bezeg-reviewer`/Haiku for routine review or Sonnet for large engineering and difficult math, `bezeg-smoke`/Haiku for focused or Sonnet for broad smoke, and `bezeg-visual`/Sonnet for screenshots. Claude starts at medium effort. Name skill and checklist paths in briefs.

## Dispatch

Read the governing spec, acceptance and dirty paths. Pass useful findings forward. Work from a stable preview/build for browser checks and confirm reachability before dispatch. Codex workers use Playwright or a handler relay. Follow the [watcher and relay](../tools/agent-usage/README.md#codex-monitor-then-relay) after Codex dispatch (135k signal, 150k budget). Claude hooks signal worker handoff at 78k for Haiku or 175k for other workers. Treat hook notices as authoritative.

### Handler context budget (Claude)

- On `BUDGET SOFT` (315k Opus/Fable, 175k others), finish and verify the current step. On `BUDGET HANDOFF` (387k Opus, 342k Fable, 190k others), send `HANDOFF` and collect partial notes. The hook reports owner-selected scaling. It needs session persistence.
- Commit verified work and publish accepted slices under [Git rules](../AGENTS.md). Rewrite `docs/reviews/<feature>/state.md` to about 8 KB with revision, owner directions, accepted work, gaps, people/process ownership and the next brief. Update it before waiting on a decision.
- From the same checkout launch `claude --bg -n "<feature> handler <n+1>" --agent bezeg-handler --model <model> --permission-mode <mode> "<prompt>"` from Bash. Name the state note. Confirm using `claude logs <id>`. If a decision is needed or launch fails, return the note and continuation prompt.

### Handler context budget (Codex)

- At task start and each bounded boundary run `node tools/agent-usage/codex_worker_watch.cjs --self --once`. Count request input including cached input. At 150k, finish the current step and start the handoff. During closeout add `--until 190000`; at 190k relay `HANDOFF` to all running workers and collect partial notes.
- Commit and publish verified work. Leave unfinished edits local and name them. Write `docs/reviews/<feature>/handler-handoff-<n>.md` with objective, spec, worktree/revision, accepted and remaining work, checks and gaps, dirty files, process ownership and settings.
- Start a fresh authorized chat for the same checkout and objective. Verify its saved project path, pass the note, keep explicit user settings and stop writing in the old chat once creation succeeds. When the checkout cannot be matched, creation fails, or a decision is pending, return the note and a paste-ready prompt. If telemetry is missing, use small boundaries and report the gap. [Handoff contract](specs/codex-handler-handoff.md)

### Assignment brief: handoff-v13

- Give role, edit permission, goal, acceptance criteria, owned paths, existing edits to preserve, entry points, settled decisions and shared verification resources.
- Map each criterion to evidence. Name applicable viewports, controls and observable board effects. Check Reset, lesson actions, Preset restore and language switch when relevant. State required route and Preset compatibility or the accepted break. New assertions should fail on the old behavior or a deliberate mutation.
- Cap the reply and name file paths for bulky results and partial handoff. Ask for observed checks, risks and gaps, with `file:line` for findings. On `HANDOFF` return at a consistent point. Codex workers also use about 30 turns as a fallback. Record dispatch time, settings and brief revision.

## Review and completion

Verify against the spec and actual diff at a stable revision. Record evidence or explicit gaps per criterion, fixes or accepted deferrals per finding, and distinguish implemented from accepted. For migrations check affected auxiliary tooling as well as the app. Log delegation outcomes in the [evaluation skill](../.agents/skills/subagent-flow-evaluation/SKILL.md#do-log). Stream handlers advance to the next authorized slice from the state note until completion, handoff or a pending decision or process.

### Daily full run

Check `gh run list --workflow browser-smoke.yml --event schedule --limit 1` at session start. Report a failed or cancelled run with job and run ID in the state note. Fix failures in your stream before its next push. The scheduled full run does not deploy.

### Review routing

Use parallel subagent reviewers for large multi-file feature or geometry diffs. Engineering review covers callers, lifecycle, state recovery and non-vacuous assertions. Add UI/accessibility review for changed controls or visuals. Add math review for changed formulas, numerical claims, constructions, evaluation or drawing. For moved or reworded unchanged math, check fidelity and run the notation test. New families use [one-shot prose](specs/new-lesson-families.md#one-shot-lesson-text--owner-decision-2026-10-31). Confirm local repairs in the handler and reroute independent review for broader behavior, math or interface changes.

## Improve the workflow

Use [evaluation evidence](agent-workflow/evaluation-log.md) and [the harness](../tools/agent-eval/README.md). Compare one variable at a time with stable acceptance and report missing data. [Evaluation contract](specs/agent-workflow-evaluation.md)
