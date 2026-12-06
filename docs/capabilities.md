# Current capabilities

- The Demonstrations catalog opens independent graphs and supported chapter-owned guided examples. The current inventory, paths and ordering come from [demonstrations.ts](../src/demonstrations.ts) and family registration modules.
- Learn presents bilingual chapter reading, exact starting-scene figures and graph examples. Chapter registries in [learning content](../src/learning/content/) own availability.
- Students can edit points and parameters, step constructions, fit and reset the graph, save browser-local Presets, import/export Preset files, and capture figures where supported. Classroom Presentation mode exposes free exploration.
- Bézier tensor and triangular patches provide construction, derivative and surface views through the JSXGraph surface adapter. [Patch contract](specs/bezier-patches.md) · [Surface decision](adr/0019-jsxgraph-surface-view.md)
- Catalog posters and short clips are prepared in advance. [Preview contract](specs/continuous-motion-previews.md) · [Pending clips](../src/demonstrationMotionPending.ts)

See [UI workflows](ui-functionality.md) for interaction details.
