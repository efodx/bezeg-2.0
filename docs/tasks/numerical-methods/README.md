# Numerical methods on the graph: implementation tasks

Source: [numerical methods spec](../../specs/numerical-methods-lessons.md). Decisions: [ADR 0023](../../adr/0023-numerical-methods-demonstrations.md). Stream: [functions](../feature-streams/functions.md). Slice kinds F0–F6: [family template](../feature-streams/README.md#family-template).

Workers: `bezeg-worker`, Sonnet 5.5 `medium`. Return at most 400 words. Bulky evidence goes to `docs/reviews/numerical-methods/`.

| Task | Batch | Slice | Gate | Depends on | Status |
| --- | --- | --- | --- | --- | --- |
| [01 Root-finding kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/numerical-methods/01-root-finding-kernel.md) | A | F1 | none | — | accepted ([math review](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/numerical-methods/kernels-01-03-math-review.md)) |
| [02 Simpson kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/numerical-methods/02-simpson-kernel.md) | B | F1 | none | — | accepted ([math review](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/numerical-methods/kernels-01-03-math-review.md)) |
| [03 Euler kernel](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/numerical-methods/03-euler-kernel.md) | C | F1 | none | — | accepted ([math review](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/numerical-methods/kernels-01-03-math-review.md)) |
| [04 Batch A Demonstration](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/numerical-methods/04-batch-a-demonstration.md) | A | F2a, F2b | `G-FN`, `G-REG` | 01 | F2a accepted 2026-11-01 (`d02c957b`); F2b accepted 2026-11-01 (route `/bezeg-2.0/analysis/root-finding`, animation id `root-finding`, poster pending) |
| [05 Batch A lessons, chapter, media, acceptance](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/numerical-methods/05-batch-a-lessons.md) | A | F3–F6 | `G-REG` | 04 | F3a (N1, N2), F3b (N3) and F4 chapter `numerical-methods` and F5 card accepted; F6 accepted 2026-11-02 (Batch A released) |
| [06 Batch B](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/numerical-methods/06-batch-b.md) | B | F2a–F6 | `G-FN`, `G-REG` | 02, 05 | accepted 2026-11-03 (Batch B released) |
| [07 Batch C](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/tasks/numerical-methods/07-batch-c.md) | C | measurement + ADR, F2a–F6 | `G-FN`, `G-REG` | 03, 06 | accepted 2026-11-03 (Batch C released; ADR 0037) |

## Slovenian terms (F0 decision)

These terms come from the spec's table, checked against `sl.ts` and UL teaching material. Each term goes into the [localization table](../../localization.md#choosing-new-terms) in the slice that first ships it.

| English | Slovenian | Basis |
| --- | --- | --- |
| Newton's (tangent) method | tangentna (Newtonova) metoda | FMF *Numerične metode* syllabus; FRI lecture notes ("tangentna metoda … red konvergence je vsaj 2") |
| secant method | sekantna metoda | Same sources; `sl.ts` already uses *sekanta* |
| iterate | približek | `sl.ts` uses *približek* for a midpoint estimate; *iterat* only as a gloss |
| trapezoid rule / Simpson's rule | trapezno pravilo / Simpsonovo pravilo | `sl.ts` `integral_method_help` uses *trapezno pravilo*; syllabus "Simpsonova formula" |
| direction (slope) field | polje smeri | FMF ODE notes (users.fmf.uni-lj.si/slapar/DE.pdf) and exercise sheets |
| Euler's method | Eulerjeva metoda | FMF *Numerične metode* course material |
| convergence order | red konvergence | FRI *Numerične metode* lecture 6 (2021) |
