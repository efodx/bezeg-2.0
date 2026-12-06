# Graph controls catalogue

Choose an existing shared control. When adding one, place it in `src/inputs/`, exercise it in `fixtures/controls/main.tsx` and list it here. [Behavior contract](specs/shared-graph-controls.md) · [Design](../DESIGN.md#graph-controls)

## Which control

| Value or action | Control |
| --- | --- |
| Ranged number, angle | `Slider` with exact entry, or `AngleSlider` for wrapping 0–360° angles |
| Count | `CountSetter` |
| Point or point collection | One row per point in `PointListInput`, with `PointCollection` for add/clear |
| Number list or matrix | `ValueListInput` or `NumberGrid` |
| Number with no useful range | `NumberInput` |
| Named option or example | `ChoiceSelect`, with `ResetExampleButton` when applicable |
| Board tool | Named pressed buttons |
| Toggle or independent choices | `OnOffSwitch` or `CheckboxGroup` |
| Reveal result or play a sequence | `RevealButton` or `PlaybackButtons` |
| Unavailable action | `UnavailableButton` with a focusable reason |

## Puck

Declared graphs put frequently explored ranges, counts, toggles and choices on board. Keep scene setup, tables, data editors and auxiliary views in Orodja. One value has one control. Use `PuckOwned` for alternate placement. Learner writes go through the arbiter. Use the declaration for labels, bounds, help and applicability. Verify keyboard and exact entry, grid snapping and refusal, lock feedback and indirect changes. [Presenter contract](adr/0065-graphs-declare-presenters-render.md) · [Puck implementation](../src/workspace/pucks/)

## Layout in the inspector

Align fields, keep each point on one row, group related controls, and connect reasons with `describedBy`. Keep help short and show each status once. The phone sheet uses touch targets of 44 px. [Phone presenter](current-architecture.md#phone-presenter)

## Checking a panel

Inspect a cropped screenshot with `just shot --width 310 --selector <panel>` and check the sheet at 360×740. Exercise keyboard and relevant interactions, including Reset and lesson/Preset writes. Use `just controls-fixture` for shared controls.
