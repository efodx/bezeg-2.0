# Stream: Controls visual polish
Run state: complete (2026-11-12)

Started 2026-11-11 at the owner's request, after the [controls stream](controls.md) completed. It owns `src/inputs/` and `src/graphs/base/controls/` from now on. Spec: [control-visual-polish.md](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/specs/control-visual-polish.md). Rules: [feature streams](README.md). Worktree `.claude/worktrees/stream-visual`, branch `worktree-stream-visual`. Port 4322. State: [state.md](../../reviews/feature-streams/controls-visual/state.md).

## Queue

| Step | Task | Notes | Status |
| --- | --- | --- | --- |
| 1 | Audit (spec, Approach 1) | `bezeg-smoke` Sonnet, all Demonstration routes, three views, Slovenian; ranked findings table | done: [audit.md](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/controls-visual/audit.md) |
| 2 | Finalise acceptance criteria, tokens, prototype on `/bezier/curve` | Handler finalises the spec from the audit first; before/after screenshots; UI and accessibility review | done: criteria, tokens and DESIGN.md section; shared buttons, fields, selects, focus and Presentation colours on the tokens (all routes, not only `/bezier/curve`) |
| 3 | Rollout by component kind | One slice per kind; shared CSS first, then remove per-graph overrides; smoke the routes each slice reaches | 3a done (booleans, sliders); 3b done (count setters, point collections, disclosures, remove buttons, disabled look, chevron, "Strni"); 3c done (function, affine, Presentation text); close-out audit done (spec Decisions) |
| 4 | Carried controls items | The five families-prep notes moved from [controls.md Notes](controls.md#notes): inspector `NumberInput` 40 px on touch (fold into step 3), shared checkbox group, shared reduced-motion subscription, graph-supplied reduced-motion Play reason, `PlaybackButtons` `describedBy` slot (then drop `src/graphs/linear/StepCounter.tsx`) | NumberInput folded into 3b (already the token, 44 px measured on touch); reduced-motion subscription, Play reason and `describedBy` done (stream `6469ebea`); shared `CheckboxGroup` done; step done |
| 5 | Test consolidation | Owner request 2026-11-11: remove per-Demonstration tests the shared controls and all-graph sweeps now cover. Inventory in the state note; rules in [verification throughput, phase 5](../../specs/verification-throughput.md#phase-5-guardrails-for-the-controls-stream-apply-before-task-3). Record each deletion's covering test in the commit message; report the test-time delta per slice (`just test-cost`) | slices 1–3 done ( helpers `selectedPointKeyBehaviour`, `resetAvailabilityBehaviour`, `unavailableFocusBehaviour`, `projectiveInspectorBehaviour`); slice 3 done (hit zones, total net −18); slice 4 done (typed-refusal table; unmount and language tests assessed); sweeps: `graphTeardownContract` landed (16 deleted, 16 trimmed), `graphLanguageContract` built but not landed (implied no test; [inventory](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/controls-visual/test-redundancy-inventory.md#sweep-results-2026-11-12)); step done |

Steps 4 and 5 are independent of steps 1–3 and may run alongside them in disjoint files.

## Decisions

Handlers decide without owner confirmation (owner standing direction): decide, record the choice with its reason and rejected alternative in the spec, and continue. The README's stop conditions still apply.

## Notes

- `node_modules` is this worktree's own `npm ci` (2026-11-11), following [new-pc-setup](new-pc-setup.md).
- A production build of `origin/master` at `dc746cff` is in the clean worktree `.claude/worktrees/agent-a18d8a9709fec93af` (`dist/`); the controls stream's [state note](../../reviews/feature-streams/controls/state.md#risks-and-working-notes) lists working Playwright patterns and the preview recipe there.
