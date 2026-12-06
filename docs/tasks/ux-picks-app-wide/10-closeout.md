# 10 Closeout

Source: [board workspace spec](../../specs/ux-picks-app-wide.md) acceptance 1 and 12.

## Goal

Nothing of the old workspace paths or the prototype scaffolding remains, and the documents describe what the app does.

## Steps

1. Remove the old tools column layout, per-graph readout and legend render paths, and the parity tool with its golden recordings. The undeclared-graph fallback of task 04 and the visible-points fit stay: waves was skipped in task 08 (owner, 2026-11-29) and stays undeclared, and surface graphs and declared graphs without marks still use the fit (handler 16, from the [triage](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/ux-picks-app-wide/briefs/notes/10-triage.md)).
2. Search for leftovers: pick flags, the param registry mirror, `setRaw`, prototype storage keys, inline Slovenian UI text outside the catalogs.
3. Documentation: architecture, capabilities, DESIGN.md, the controls catalogue, the smoke checklist, GLOSSARY entries for new domain terms (puck, board card, sweep, if they count as domain vocabulary), localization table for new Slovenian terms.
4. Full checks: `just check`, the full smoke checklist (shared shell, workspace and lesson runtime all changed), fuzzer at the spec's seed counts, probe table on the pilots against the `master` baseline from task 01.
5. Retire the reference: stop the 4460 preview and its watchdog; the `ux-picks` branch and worktree stay or go as the owner decides (unlink the `node_modules` junction with PowerShell before removing the worktree).

## Slices (handler 16, 2026-11-29)

Order from the triage: A extract `normalise`/`renderDeclaration` from `parity.ts` into a neutral helper (35 importers); B delete the parity tool, recordings, goldens and graph-check rows, with docs; C remove the `data-declared-panel` duplicates from the 59 graph files by family (the marker and `declared` prop stay for waves); D waves-only cleanup of the fallback/fit comments and the `StaticToolsCard` test fallback; E leftover greps and `just check-localization`; F phone CSS waits for task 09. `src/DemonstrationsOpeningPrototype.tsx` belongs to another stream and stays.

## Status (handler 16, 2026-11-29)

Done. Handler 17 moved slice F (phone CSS) to task 09 step 3 on 2026-11-29, so that the phone stream alone owns the phone CSS. Task 09 slice 3g carried it out the same day (see `09-phone-presenter.md` and `../../reviews/phone-workspace/notes/3g-checks.md`). Evidence:
- **Steps 1-2:** slices A-E on master (`d1801252d`, `d5dad79e0`, `b21300371`, `58f125b40`); the source-diff review found no learner-visible loss (`.command-logs/h16-slice-C-review.md`, local); the leftover greps found nothing.
- **Step 3:** docs in `18f63d4b5`, including a dated breaking-change entry in `docs/capabilities.md`.
- **Step 4:**
  - `just check` passed on slice C;
  - the full smoke checklist found no failures ([report](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/ux-picks-app-wide/smoke/10-full/report.md));
  - fuzzer and probe results are in [10-fuzz-probe](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/ux-picks-app-wide/briefs/notes/10-fuzz-probe.md): 122 routes x 5 seeds and six pilots x 50 seeds pass; drags and puck drags match the baseline; the Taylor lesson walk settles slower (within the limit), recorded as a follow-up.
- **Step 5:** the owner keeps the `ux-picks` branch and worktree. The 4460 preview stays up while task 09's phone prototypes use it as reference.
- **Kept on purpose:**
  - the undeclared fallback and the visible-points fit (waves, surface graphs);
  - `StaticToolsCard` (test-only);
  - written-but-unread `status` fields in about 20 graphs.

## Acceptance

- Spec acceptance 1 to 12 all hold and the evidence is linked from this file.
- The record of breaking changes (layout for every graph, new browser-local layout record, no route or preset change) is in the capabilities or release notes.
