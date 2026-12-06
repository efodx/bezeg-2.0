# Solids and volumes: implementation tasks

Source: [solids spec](../../specs/solids-volumes-lessons.md). Decisions: [ADR 0051](../../adr/0051-solids-mesh-in-surface-view-integer-clipping-and-kgon-revolve.md). Stream: [families-prep](../feature-streams/families-prep.md). Slice kinds: [family template](../feature-streams/README.md#family-template). The spec is a draft prepared for release; release is not scheduled.

Workers: `bezeg-worker`, Sonnet 5.5 `medium`. Return at most 400 words. Bulky evidence goes to `docs/reviews/feature-streams/families-prep/`.

F1 is ungated. F2a waits for Controls step 5 and the 3D measurement, and F2b–F6 for Controls step 7 ([boundary](../feature-streams/families-prep.md#boundary-with-the-controls-stream-owner-decision-2026-11-10)).

| Task | Batch | Slice | Gate | Depends on | Status |
| --- | --- | --- | --- | --- | --- |
| [01 Mesh and section kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/solids/01-mesh-section-kernel.md) | 0 | F1 | none | — | done |
| [02 Revolve and volume kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/solids/02-revolve-volume-kernel.md) | 0 | F1 | none | 01 | done |
| [03 Measurement, state model and solids graph](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/solids/03-solids-graph.md) | A–C | F2a | Controls step 5 | 01, 02 | reviewed and closed at `709ae84e1` ([review repairs](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/families-prep/notes/f2a-sol-03.md#review-repairs)). The [families-prep state note](../../reviews/feature-streams/families-prep/state.md) tracks the over-budget phone revolve step. |
| [04 Release batches A–C](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/solids/04-release-batches.md) | A–C | F2b | Controls step 7 | 03 | done; split into 05–07 |
| [05 Batch A: SV1–SV2](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/solids/05-batch-a-lessons.md) | A | F3–F6 | — | 04 | F3–F6 done; F6 gate passed (handler 29) |
| [06 Batch B: SV3–SV4](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/solids/06-batch-b-lessons.md) | B | F3–F6 | — | 05 | F3 SV3 and SV4 written and joined (handler 37); F4 cards captured (handler 37); F5 no new clip; F6 gate passed (handler 37: `just check` green at `0d9b3e67`, live smoke `.command-logs/solids-b/smoke/report.md`, gate smoke `.command-logs/solids-b/f6/report.md`) |
| [07 Batch C: SV5](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/solids/07-batch-c-lessons.md) | C | F3–F6 | — | 06 | F3 SV5 written and joined (handler 37); F4 card captured (handler 38, `05d6548a`); F5 no new clip; F6 gate passed (handler 38: `just check` green at `05d6548a`, combined live smoke and gate smoke `.command-logs/solids-c/f6/report.md`, all checks pass; revolve frame time at 390 px CPU x4 p95 233 ms, owed); solids family complete (A-C) |

## Slovenian terms (F0 decision)

These come from the matura catalogue M-MAT-2026 §4.7 and §4.14 wording, which the spec read, and from `sl.ts` for the 3D view. They enter the [localization table](../../localization.md#choosing-new-terms) when first shipped.

| English | Slovenian | Basis |
| --- | --- | --- |
| plane section | ravninski presek | Standard school wording *presek telesa z ravnino* |
| Cavalieri's principle | Cavalierijevo pravilo | PIK §4.7 |
| oblique solid | poševno telo | PIK §4.7 *Poševna telesa* |
| solid of revolution; axis of rotation; volume of revolution | vrtenina; os vrtenja; prostornina vrtenine | PIK §4.7, §4.14 |
| prism, pyramid, cylinder, cone, sphere | prizma, piramida, valj, stožec, krogla | PIK §4.7 |
| mesh (readouts only) | mreža telesa | Changed from the spec's proposal *mrežno telo*, which reads as "net of a solid". Readouts say "prostornina mreže" next to the exact value |
