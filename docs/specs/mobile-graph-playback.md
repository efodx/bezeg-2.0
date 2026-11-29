# Playback controls within reach of the graph on phones

**Status:** implemented 2026-11-10 in [Controls](../tasks/feature-streams/controls.md) step 6; evidence and limitations in [the task file](../tasks/mobile-graph-playback/graph-adjacent-controls.md#completion-evidence).
**Superseded in part (2026-11-29)** by the [phone graph workspace](phone-graph-workspace.md#existing-phone-specs): the playback row after the board, its board sizing rule, the companion disclosure and the inspector statements; removed from the code in slice 3f1 (the phone presenter is the default inside the boundary). The goal, acceptance 2 to 5 and the 700 px / 500 px boundary are kept.
**Reported:** 2026-10-20
**Related:** [workspace usability](tools-usability-redesign.md), [lesson graph access](lesson-graph-access.md), [guardrails](../guardrails.md).

## Problem and evidence

On the [fixed-point demonstration](https://efodx.github.io/bezeg-2.0/analysis/fixed-point), the owner reports that phone users must scroll down to start playback and then scroll back up to see the animation. They can miss the first iterations and must repeat the journey to pause or reset. The owner prefers controls accessible while viewing the graph over automatic scrolling.

Fixed-point is an illustrative example, not the scope boundary. This is a shared workspace usability problem: every demonstration with animation or iterative playback needs its relevant controls accessible while the graph is visible.

Source inspection supports the report: the shared workspace stacks the inspector below the graph at narrow widths, and `FixedPointGraph.renderControls()` puts Next step, Play/Pause, and Reset after example, initial-value, and tolerance settings. This is source evidence, not a reproduced phone/browser result; the deployed page could not be loaded through the research tool during preparation.

Other source-confirmed playback integrations include `BisectionGraph`, `SequenceGraph`, and the shared `DecasteljauAnimationControls` used by `DecasteljauGraph` and `DecasteljauGraph2`. This is a starting inventory, not an exhaustive route list; resolve all active routes and shared hosts when implementation begins.

## Recommended interaction

Add a shared, compact playback row immediately below the graph, outside the plotting surface, on narrow screens. Each demonstration supplies its supported actions: for iterative demonstrations, these may be Play/Pause, Next step, and Reset; De Casteljau currently provides Play, Pause, Stop, and Replay. Preserve their distinct meanings rather than forcing every demonstration into the fixed-point button set. Keep setup fields and detailed help in the existing inspector. Prefer moving the existing playback group into a shared graph-adjacent slot at the responsive breakpoint, retaining one accessible instance and the same graph-owned actions and state. Decide placement of live parameter/speed controls from each demonstration's workflow; keep controls needed to observe and adjust ongoing motion accessible with the graph, using a compact disclosure if necessary, rather than moving the entire inspector beside it.

The row and a useful graph view must fit together in the phone viewport. Account for the heading, navigation, browser chrome, safe areas, and text enlargement when sizing the board; appending buttons beneath an already full-height board would not solve the problem. Use a responsive layout rather than moving buttons over mathematical content. Keep the row in normal flow initially; add sticky positioning only if the prototype demonstrates a specific need without obscuring content or leaving unrelated playback controls floating while reading elsewhere.

| Alternative | Assessment |
| --- | --- |
| Graph-adjacent playback row | Recommended: users can start, pause, step, and reset while seeing the result; costs a small amount of vertical space. |
| Fixed toolbar over the graph or screen bottom | Reachable, but may obscure geometry, conflict with lesson controls, or remain detached from an offscreen graph. Avoid as the initial design. |
| Scroll to the graph when Play is pressed | Fallback only: causes a context jump and leaves Pause/Reset below the viewport. If ultimately selected, return to the graph before starting playback, respect reduced motion, and explicitly solve access to Pause. |

### Layout decision (prototype, 2026-11-09)

Decided by the controls handler from the prototype in [graph-adjacent-controls.prototype.md](../tasks/mobile-graph-playback/graph-adjacent-controls.prototype.md) and the before measurements in [graph-adjacent-controls.screenshots.md](../tasks/mobile-graph-playback/graph-adjacent-controls.screenshots.md) (Chromium emulation of a `fc9680af` production build; no real phone yet). Before: at 390 × 844 and 360 × 640 the playback button and the graph were never visible together on 11 of 13 representative routes.

- **Placement:** at `max-width: 700px`, and on short landscape screens (`max-height: 500px`), the graph's one existing playback group moves (not a copy) into a row directly after the board, in normal flow, no sticky positioning. The prototype moved the live DOM node; Play then Pause kept working and the page did not scroll.
- **Sizing (variant A):** the board takes the viewport height (`svh`) minus its top offset and the row, with a floor of about 200 px, through a CSS custom property or flex layout rather than a one-time JS measurement. Measured: 390 × 844 gives a 473–478 px board (about 53 % of the viewport, from 295 px) with every button visible; 360 × 640 gives 164–218 px (borderline, still together); 320 × 640 and 200 % text keep all buttons visible with a 120–267 px board; no horizontal overflow; every button at least 44 × 44.
- **Live parameter and speed controls:** stay in the inspector by default. A route whose motion needs one live control (De Casteljau `t` and speed) may opt in to a compact closed disclosure under the row (variant B). It costs about 52 px, so it is per route, never the default.
- **Short landscape:** the header alone fills most of 844 × 390 (board 53 px visible at scroll 0). The row still follows the board and the user scrolls once to the board; collapsing the heading on short viewports is left to implementation to measure, not assumed.
- **Several playback groups** (Voronoi has more than one `.inspector-playback` and no `play-pause`): the graph names which group is its playback group for the slot; the others stay in the inspector.

Rejected: variant B as the default (55 svh board plus disclosure), which did not fit at 360 × 640, 320 × 640 or 200 % text; a fixed bottom toolbar and scroll-on-Play, as assessed above.

## Scope

Cover all active demonstrations with user-operated animation or iterative playback through a shared workspace placement contract. Inventory every affected route, its supported actions and live controls, and its graph/host integration before implementation. Fixed-point may be the first prototype, but completion requires rollout to every inventoried playback route, including polynomial and rational variants where exposed. Do not add playback to demonstrations that do not support it. Keep the task bounded to playback accessibility rather than redesigning the whole inspector.

Desktop and projection retain their current control placement unless a demonstrated layout conflict requires an explicit adjustment. Shared chapter/activity hosts and Guided lesson exploration using these demonstrations must expose the same applicable playback access. Coordinate with lesson minimization and in-progress chapter/activity changes; this task does not replace those designs.

Reuse existing animation ownership, timing, mathematical transitions, end conditions, and availability rules. Layout changes must not create a second controller, reset a scene, remount a board, or alter preset data. No route or stored-data breaking change is intended.

## Acceptance criteria

1. On every inventoried playback route at 390 × 844 and 360 × 640 CSS pixels, the user can view a useful animated construction and operate its supported playback actions without scrolling between graph and controls. Capture the actual board area and visible construction, not just button visibility. At 320px width, short landscape, and 200% text enlargement, keep actions reachable without clipping or document-level horizontal overflow; where simultaneous fit is impossible, document the fallback and avoid covering geometry.
2. Playback actions do not programmatically scroll the page. The first animation change is visible from the graph view. Pausing remains reachable during playback, and terminal/disabled states match each demonstration's existing behavior. Preserve route-specific Step, Reset, Stop, and Replay semantics and assess access to live parameter/speed controls explicitly.
3. Exactly one playback group is exposed to keyboard and assistive technology in each layout. Touch targets are at least 44 × 44 CSS pixels, labels are clear, focus is visible and retained sensibly when availability or layout changes, and controls work without hover. Keep Slovenian and English labels in lockstep.
4. Resizing, rotating, opening/collapsing the inspector, and changing its tab preserve the scene, running/paused state, and existing timing. They do not add timers or trigger playback. Route exit and graph disposal still stop playback.
5. Setup fields, detailed help, and other controls remain available. Graph panning, zooming, labels, points, and navigation remain usable. Playback agrees with the graph and inspector, including automatic stop, reset, and parameter changes.
6. Desktop, Presentation mode, applicable Guided lesson entry/exploration/exit, and chapter/activity hosts remain usable, without overlapping lesson or playback chrome. Every inventoried playback route uses the shared placement behavior; representative nonanimated demonstrations show no empty toolbar or layout regression.

## Verification for future implementation

Start with `just --list` and [the command guide](../commands.md). Reproduce the issue in a production build and capture before/after mobile views. Maintain a route/action coverage matrix for every inventoried playback integration. Exercise the complete supported playback sequence per route, including iterative start → pause → step → reset and continuous start → pause → stop → replay, plus live parameter/speed changes where supported. Use focused shared-placement/control tests plus the existing affected model/controller tests; avoid changes to numerical evaluation. Run TypeScript and production build, including the required localization checks if catalogs change.

Use `$smoke-tester` and [the browser checklist](../smoke-tests.md) for affected routes/workflows; a shared workspace behavior change requires the full checklist. If the skill is unavailable, report that and the actual browser coverage. Check touch emulation, keyboard, both languages, enlarged text, rotation, Presentation mode, lesson interaction, and route disposal. Seek a real-phone check and distinguish it from emulation. Record incomplete coverage. No application tests are needed for preparing these documents alone.

## Implementation task

[Keep demonstration playback beside the graph](../tasks/mobile-graph-playback/graph-adjacent-controls.md).

## Implementation note: companion control (2026-11-20, owner decision O1)

**Superseded (2026-11-29):** the phone presenter shows the graph's own parameter row and the playback slot is gone ([phone graph workspace](phone-graph-workspace.md#existing-phone-specs)); outside the phone boundary `companion` still renders the Slider right after the group, as `{children}` (the label is no longer passed); the slot, the disclosure and the focus handling below are gone. The note as written for 2026-11-20 follows.

`PlaybackButtons` takes an optional `companion` (`{label, children}`): the graph's one existing time or parameter Slider, whose value and edits stay with the graph. It is rendered exactly once. Where the group sits in the inspector the companion follows it in place; when the group has claimed the phone slot, both render in the slot, the companion inside a closed `InspectorDisclosure` titled "Ročno: {label}" / "Manual: {label}" (`playback_companion_summary`). Because one `PlaybackButtons` instance decides the location, there is never a second slider in Edit. In the slot the companion is inert under a lesson lock, like the group. Focus in the slider is restored to its first control after a move across the breakpoint when nothing else holds focus, opening the disclosure for it; otherwise the disclosure reopens as the user last left it. In Presentation the slot is inactive, so the slider stays in Edit, which Presentation already hides. Opted in: Epicycles (`EpicycleGraph.tsx`) and De Casteljau (`DecasteljauAnimationControls.tsx`); Bisection has none. Tests: `PlaybackCompanion.test.tsx`, `PlaybackRoutes.test.tsx`.
