# Current architecture

Bezeg is a static React/TypeScript SPA using Vite, JSXGraph and Bootstrap. See the [hosting playbook](github-pages-spa-playbook.md) for deployment and [capabilities](capabilities.md) for product entry points.

## Feature-local registration

Each family owns cheap `registration.ts` metadata, `collections.ts` Preset definitions and `runtime.ts` lazy graph loading. `src/demonstrations.ts`, `graphLoaders.ts` and `PresetImport.ts` compose these explicitly. Keep metadata independent of graph constructors, React and lesson providers. `allGraphFactories.ts` is eager and test-only. Chapter registry ownership drives primary lesson lookup. [ADR 0059](adr/0059-feature-local-registration.md) · [Graph conversion](guides/converting-a-graph.md)

## App shell and deployment

The Vite base, router and Pages 404 recovery agree on `/bezeg-2.0/`. The history-entry bridge carries allowlisted navigation identifiers in a same-tab one-use record. Reading return holds geometry in memory. [Hosting playbook](github-pages-spa-playbook.md)

The app shell resolves the browser-local learning level before rendering Home, Learn or the Demonstrations catalog. These browsing routes share the same preference, and chapter, section, graph and Guided example URLs stay canonical. Learning paths choose from shared content and carry their own return context. [Learning level navigation](specs/learning-level-navigation.md)

## Geometry and interactive graphs

Render through the graph adapters in `src/graphs/`. Numerical curve evaluation and cache dependencies live in `src/bezeg/`. Keep geometry testable independently of React and boards. Patch views use the SurfaceView contract and JSXGraph implementation. [Curve ownership](adr/0006-model-input-ownership-before-renderer-migration.md) · [Surface view](adr/0019-jsxgraph-surface-view.md)

## State and persistence

`GraphHost` owns the mounted graph and board lifecycle. Graphs declare transient state and Preset collection ownership. The workspace holds board card layout separately from graph state. Distinguish runtime snapshots from stored Preset DTOs; validate before import. [Transient state](adr/0015-graph-transient-state-declaration.md) · [Collections](adr/0016-preset-collections-owned-by-graph-families.md) · [Board cards](adr/0063-cards-on-the-board.md)

## Interaction and update flow

Lesson actions run synchronously in one tick. `setState` writes the scene store synchronously so later actions can read `this.state`. Board effects run in `onStateChange` after the host commits. Keep state in the scene store and test multi-action sequences in one tick. Route writes through the arbiter with their source so learner locks and view policy apply. [Source-tagged writes](adr/0064-source-tagged-scene-writes.md)

Declared graphs supply pure data for readouts, legend, parameters and marks. Presenters render the declarations and the view director fits marked geometry. Waves retains the legacy workspace. [Presentation contract](adr/0065-graphs-declare-presenters-render.md)

## Phone presenter

`src/workspace/phone/` handles the phone and short-landscape boundary. Outside Presentation, `GraphHost` swaps the presenter without remounting the board. The sheet reuses card bodies and the persistent lesson slot. [Phone contract](specs/phone-graph-workspace.md)

## Guided lessons

Chapter registries supply authorship and ownership. `learning/chapter/guidedExamples.ts` adapts an example to one `LessonDefinition` and one graph-owned `LessonSession`. `guidedExampleReading.ts` restores reading position and focus. Chapter reading uses prepared images and mounts no board. [Chapter-owned learning](specs/chapter-owned-guided-learning.md) · [Lesson authoring](specs/lesson-authoring-architecture.md)

## Export pipeline

Figure export locks the language across capture and batch export. Board math labels are typeset on SVG export. [SVG math labels](adr/0008-export-time-mathjax-svg-typesetting.md) · [Localization](localization.md)

## Current coverage

Use [developer commands](commands.md) for declaration, build and unit checks, and [the browser checklist](smoke-tests.md) for route and interaction coverage.
