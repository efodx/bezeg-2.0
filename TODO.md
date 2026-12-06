# Historical backlog

This list holds ideas from the original Bezeg TODO, curated on 2026-10-11 against the current code. Completed items were removed; they remain in git history. Nothing here is scheduled. Before implementation, each item needs an educational goal, a bounded spec in `docs/specs/`, and the relevant mathematical checks (see [roadmap](docs/roadmap.md), phase 5).

## Engineering cleanup

These items continue the [curve ownership refactor](docs/specs/curve-ownership-refactor.md) and the follow-up slices in the [architecture assessment](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/curve-architecture-deep-dive.md).

- [ ] **Stop calling `board.update()` from curve setters.** There are about 40 direct `board.update()` calls (2026-11-07), 11 of them in `src/graphs/curves/object/`, many inside setters on `AbstractJXG*Curve` objects. The owned `GraphSession` should schedule refreshes. (Merges the old "setters should update in `componentDidUpdate`" and "`curve.board.update()` shouldn't be needed" items.)
- [ ] **Initialize graphs from presets/scenes and remove `initialize()`.** `BaseGraph.initialize()` is still abstract and overridden by each graph. Presets exist, but defaults are still hand-built in code. This belongs to the planned scene/preset-codec migration.
- [ ] **Capability interfaces for curve operations and commands.** Split the Bézier API into capabilities (subdivide, extrapolate, elevate, ...) and show a graph command only when the selected curve implements it. Guided lessons already use typed graph capabilities, but graph commands do not. (Merges two old items.)
- [ ] **Remove duplicated methods across the `JXG*Curve` classes** (needs an audit first).
- [ ] **Make `JSX*`/`JXG*` naming consistent.** Note that `JSXBezierCurve` and similar names are stored preset identifiers. Renaming them breaks saved presets and imports unless a migration is added, so limit renames to code-only names or record the breaking change.
- [ ] **Assess the fixed `JGBox` id if multiple primary boards become necessary.** `src/JGBox.tsx` is now a small forwarded-ref container; dead thesis sizing is already removed. Its comment records that JSXGraph-generated ids and styles still depend on `jgbox`. Audit those consumers before changing it; this is not a current lifecycle defect.

## Dropped or superseded

- *Bézier curves in arbitrary dimension*: superseded by the [Bézier patches](docs/specs/bezier-patches.md) work. `Point` has an optional height, curves evaluate in 3D, and the kernels take rows of any dimension. Nothing above 3D has an educational goal.
- *Own script/build setup*: completed by the [Vite migration](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/specs/vite-migration.md).
- *Move cache state out of the geometry core*: completed by [per-curve geometry versions](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/engineering-implementation-history.md); `src/bezeg/cache/GeometryCache.ts` and graph-global cache imports are gone.
- *Use JavaScript `get`/`set` accessors instead of `getX()`/`setX()`*: low value with broad churn. The original note already doubted it was worth doing. Reconsider only as part of an API redesign.
- *De Casteljau without the full scheme, drawing the two interpolated lower-degree curves*: implemented as `DecasteljauGraph2` (`/bezier/decasteljau2`). Its helper curves follow the live control points, so the old "add points in De Casteljau 2" request is covered too.
