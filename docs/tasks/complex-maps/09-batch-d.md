# 09 Batch D: de Moivre and Euler's formula (F2a–F6, gated)

Gates:

- F2a waits for Controls step 5 `accepted` in [controls.md](../feature-streams/controls.md).
- F2b–F6 wait for Controls step 7.
- The release waits for Batch A (task 04).

Status (F2a): `ComplexPowerGraph` done (model, graph, Preset collection and tests; not registered, unsmoked); `EulerCircleGraph` done at F2a (model, graph, Preset collection and tests; not registered, unsmoked); F2b done 2026-11-12 (routes `/complex-power` and `/complex-euler`, `lesson: false`; [evidence](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/feature-streams/families-prep/notes/f2b-complex-linear.md)); F3 M6 and M7 written and joined (handler 26); F4 cards captured (handler 27); F5 catalog clips `complex-power` and `complex-euler` (handler 27); F6 gate passed (handler 29: `just check` green at `29294b57`; live smoke `.command-logs/cm-d/f6/report.md`: direct open and refresh sl/en, labelled inputs and z drag, restore on exit, Presets with file export and import, Presentation mode, complex multiplication lesson unchanged, figure export).

Spec: M6, M7 and the [Batch D amendment](../../specs/complex-maps-lessons.md#batch-d-gating-kernel-gaps-f1-terms-and-tests-families-prep-amendment-2026-11-10). Decisions: [ADR 0058](../../adr/0058-complex-maps-batch-d-power-and-euler-graphs.md).

The F2a work adds new `ComplexPowerGraph` and `EulerCircleGraph` files, with step and play controls from step 5. The scene tests set \(z\), set \(n\) and step in one synchronous tick. When the gate opens, split this task, following the scene and registration model current at that time.

Terms (F0 decision), entering the [localization table](../../localization.md#choosing-new-terms) when first shipped:

| English | Slovenian | Basis |
| --- | --- | --- |
| de Moivre's formula | Moivreova formula | Settles the spec's open choice. The Slovenian possessive keeps the written stem of a name ending in a silent *e* (as in *Laplaceov*) |
| Euler's formula | Eulerjeva formula | Standard |
| uniform circular motion | enakomerno kroženje | As in [kinematics](../kinematics/README.md#slovenian-terms-f0-decision) |
| velocity; acceleration | hitrost; pospešek | As in kinematics |
| partial sum | delna vsota | Standard |
