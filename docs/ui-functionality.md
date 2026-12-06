# Current UI functionality

Open a graph from the Demonstrations catalog or from a chapter example. The catalog picker pauses graph playback and preserves the mounted workspace when dismissed. Chapter guidance has its own entry scene and exit path back to the owning section.

## Navigation and workspace

Home, Learn and Demonstrations use the learner’s saved level. The first visit to any of those pages opens the level chooser. **All topics** shows the chapters for that level, and the Home carousel, Demonstrations catalog and graph switch picker show its Demonstrations. The shared wordmark opens Home for the active level. Direct chapter, section, Demonstration and Guided example links open their content immediately. Use the return link after a refresher to resume the learning path. [Learning level navigation](specs/learning-level-navigation.md)

Desktop graphs use board cards and, for declared graphs, parameter pucks. **Orodja** holds controls and editors, **Odčitki** computed values and **Legenda** marks. The phone presenter uses a bottom sheet or landscape side panel. Use a typed point row as the keyboard counterpart to dragging. [Controls catalogue](controls.md)

## Presets and file exchange

**Shrani** gives access to graph-family Presets. Save named examples locally or export a file for reuse. Files from the original site enter through import. Keep a file backup when switching browser profiles or origins.

## Figure export and observed limitations

Use the figure controls for the formats offered by that graph. Batch exports capture each scene in order. Review graph labels and alignment in the output when changing capture code. [Export architecture](current-architecture.md#export-pipeline)

## Settings

The header’s **Settings** dropdown shows the current learning level and language. Open **Learning level** to revisit the chooser. A different level opens its home page. The language can also be chosen before selecting a first level. Both preferences are browser-local, and changing the language preserves the active level and live scene. [Localization](localization.md)
