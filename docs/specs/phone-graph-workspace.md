# Phone graph workspace

**Status:** draft for owner sign-off (task 09 step 1). Nothing here is built.
**Source:** [task 09](../tasks/ux-picks-app-wide/09-phone-presenter.md); [board workspace spec](ux-picks-app-wide.md) requirement A6 and decision 8; [ADR 0065](../adr/0065-graphs-declare-presenters-render.md); [guardrail on smaller screens](../guardrails.md#independent-study-and-classroom-teaching). Owner, 2026-11-22: on phones the controls, tools and Guided lessons can be completely redesigned; it is currently hard to follow a lesson or play with the graph; pucks looked like a good direction because they are small and more fits on the graph.

## Problem and evidence

Phones get the desktop presenter at a narrow width. Measured on the production build of `board-workspace-2`, Chromium touch emulation, `analysis/taylor` (script and numbers in `.command-logs/h16-phone-measure.*`):

| Size | Board | Finding |
| --- | --- | --- |
| 390×844 | 364×295 px, top at y = 598 | Header, breadcrumbs, title and two tall buttons fill the first screen; 53 px of the board show without scrolling |
| 390×844, lesson | same | Cards are 116 px wide; the lesson card is 116×471 px, taller than the board; the puck strip (224×349) covers most of the plot |
| 844×390, lesson | 794×400, top at y = 191 | Lesson card, strip and cards overlap (the last row of the task's table) |

The prototype's phone findings (`docs/reviews/ux-picks/state.md` on `ux-picks`, R11C and R12A) add: a tap-catcher over the board swallowed every touch on the pucks; about 1.5 lines of lesson text showed above Nazaj/Naprej; a 40 px touch drag moved a parameter across most of its range; cards worked as chips with one open at a time; the lesson head needed a "⋯" menu; pan arrows duplicated pinch and drag in lessons.

## Model

**P1. A second presenter.** A phone presenter in `src/workspace/phone/` renders the same `GraphDeclaration` and `FrameDeclaration` (`src/graphs/base/declare/graphDeclaration.ts`) and writes through the same store and arbiter as the desktop presenter in `src/workspace/presenter/`. The workspace host chooses the presenter; graph classes and lesson content do not know which one runs. It reuses the card bodies (`ReadoutsBody`, `LegendBody`, `ToolsBody`, `LessonCardBody`) and the puck rules in `pucksModel.ts` (range, step, format, refusal, snapping). It does not use card dragging, docking or the desktop card budget.

**P2. One boundary.** The phone presenter runs at `(max-width: 700px), (max-height: 500px)`, the query the app already uses (`GRAPH_ADJACENT_PLAYBACK_QUERY`, `ONE_COLUMN_QUERY`). It is a size rule, not a pointer rule, so a desktop window at 200 % zoom gets it too, with a keyboard. Crossing the boundary (rotation, resize, zoom) swaps presenters without remounting the board, resetting the scene, or stopping or starting playback.

**P3. One layout function.** A pure phone layout takes the window size, safe areas, text scale, the open sheet and the lesson state, and returns the board rectangle, the control area and the lesson area before paint. The view director fits content into the board rectangle it returns, as on desktop (A4, A5).

**P4. Stored layout.** The phone presenter reads no desktop placements or folds and writes none. It may store only which sheet was last open. No route or preset change.

## What a phone shows

**Exploring.** A compact top bar replaces the page header, breadcrumbs, title and the two large buttons (decision O4). The board follows and takes at least half the window height at 390×844 and 360×740. The declared board parameters sit at the bottom edge, within thumb reach (O2). A chip row names the cards. Nothing needed for the main path requires scrolling the page.

**Following a lesson.** The board stays where it is. The lesson is a band under the board, not a card on it (O3): the frame text, then the declared controls the frame uses (A9) without opening anything, then Nazaj/Naprej in a fixed position at the window bottom, equal width, with the step counter. The lesson title and the rarely used actions (Skrij, Končaj, Nazaj v poglavje, Bližnjice) are in a "⋯" menu. Rules:

- Pressing Naprej or Nazaj never scrolls the page and never covers the board; the graph change is seen where the learner is looking.
- At rest the band shows at least four body lines at 360×740 (the prototype showed 1.5). Longer text scrolls inside the band, or the band is pulled up; even pulled up, the board keeps at least 30 % of the window height.
- No element lies over the board or the controls to catch taps. A tap on the board never folds the lesson. Reading frames never lock the controls; "Povrni" appears in the band when the graph differs from the frame.
- The pan and zoom arrows are hidden during a lesson; drag and pinch pan and zoom, and "Ponastavi pogled" is in the "⋯" menu. While exploring the arrows stay available.
- The supplemental "Preizkusi in opazuj" prompt stays hidden on phones.

## Changing parameters

Every declared parameter with `placement: "board"` is changeable without opening a sheet; `placement: "tools"` parameters are in the Orodja sheet. All kinds (range, count, choice, toggle) keep the roles, names, value text, refusal messages and typed entry of the [puck](../controls.md#puck). Phone rules, whatever O2 decides:

- **One hand:** every parameter change, card and lesson action works with a single pointer; no action needs two fingers or a long press (pinch zoom has the "⋯" reset and the arrows as alternatives). Targets are at least 44×44 px. In portrait the parameter controls and Nazaj/Naprej lie in the lower half of the window.
- **Fine enough:** a range's whole span maps to at least 2.5× the control's width or the window width less margins, whichever is larger. A 40 px drag changes the value by no more than a sixth of the range. The value is shown above the finger, not under it.
- **Count** uses its − and + buttons. **Typed entry** opens on a tap on the value and keeps the control visible above the on-screen keyboard.
- **Playback:** where a parameter has playback (De Casteljau `t`), Play/Pause and Reset sit with that parameter's control. Exactly one playback group exists. Touching the control stops playback (parameter writes rule).
- **Sweep (∿)** and hover previews are not offered on touch; a keyboard user on the phone presenter keeps the sweep key.

## Cards

| Card | On a phone | Opens by |
| --- | --- | --- |
| Odčitki | Sheet over the lower part of the window; the frame's highlighted rows first | Chip; a frame that opens it shows it at its resting height |
| Legenda | Sheet | Chip |
| Orodja | Sheet with its tabs; holds `tools` parameters, example pickers, point lists, presets, export | Chip; a frame whose used control lives there opens it at that section |
| Section cards | Sheet | Chip, named by the section's title |
| Lesson | The band, not a sheet | Always present in a lesson; "⋯" → Skrij folds it to the navigation row |

One sheet is open at a time. A sheet never covers the board's top 30 % of the window, closes with its chip, a close button, Escape or a downward drag on its handle, and returns focus to its chip. Chips carry full names and wrap to a second line. A sheet is a region with a heading, not a modal: the board and the parameter controls stay operable while it is open.

## Keyboard, enlarged text, landscape

- **Keyboard:** focus order is top bar, board, parameter controls, chips, open sheet, lesson text, Nazaj/Naprej. Puck keys work as on desktop. Focus is visible, never under a sheet or the navigation row, and kept across a presenter swap when the control exists in both.
- **Enlarged text and 320 px:** at 200 % text and at 320 px width every action stays reachable with no document-level horizontal scroll and no clipped label. The lesson band and controls may then take more height; the board keeps at least 200 px, or the measured fallback is recorded where that cannot fit.
- **Short landscape (844×390):** board and controls side by side (O5); the top bar takes one row at most; no two panels overlap.
- **Reduced motion:** sheets and the band jump.

## Existing phone specs

| Spec | Kept | Superseded by this spec |
| --- | --- | --- |
| [mobile-graph-playback](mobile-graph-playback.md) | The goal and acceptance 2 to 5: playback is operated while the graph is in view, no programmatic scroll, one playback group, 44 px targets, scene and running state survive resize and rotation, no second controller, route exit stops playback; the 700 px / 500 px boundary | The playback row after the board (`PlaybackSlot`, `useGraphAdjacentPlayback`), the board sizing rule (variant A), the companion disclosure "Ročno: {label}", and every statement about the inspector |
| [lesson-mobile-controls](lesson-mobile-controls.md) | 44 px targets; equal Nazaj/Naprej columns with wrapped English labels; no reading spacer; the hidden supplemental prompt; the check matrix (Slovenian and English, 320 px, 200 % text, landscape) | Panel layout, footer placement and the hide actions (already replaced by [stable navigation](lesson-navigation-stability.md), whose rule "navigation does not move between frames" is kept, now at the window bottom) |

The handler adds the "superseded in part" line to both files when this spec is accepted.

## Plan for the skipped phone checks

| Row in task 09 | Plan |
| --- | --- |
| De Casteljau Play/Reset beside the `t` puck | New phone check: at 390×844 and 360×740 Play, Pause and Reset are visible with the `t` control and the curve; `DecasteljauAnimationControls` stays unchanged, the phone presenter renders the declared playback |
| `lesson-graph-access`: Back/Next at the window bottom; narrow and 200 % text in Presentation; touch hide/reopen/exit | Restore the first as written. Rewrite hide/reopen/exit against the "⋯" menu. The Presentation part is restored for the desktop presenter at narrow width only if O4 keeps Presentation on phones; otherwise removed with the reason recorded |
| `standalone-learning`: guided example keyboard-accessible at narrow width and enlarged text | Rewrite: Tab reaches lesson text, the frame's controls and Nazaj/Naprej in order; "⋯" → Skrij and reopen by keyboard |
| `count-setter`: Bernstein degree uncovered at 390 and 614 px | Restore at 390 px against the phone count control (pointer-reachable, 44 px). 614 px is inside the phone boundary, so the same check runs there |
| `lesson-experience-checks`: Back/Next under the pointer; 390 px collapsed tab; persistent actions at narrow, enlarged and 320 px; card within window | Restore "Back/Next under the pointer across frames" and "persistent actions" against the band; replace the collapsed tab with the folded band; replace "card within window" with "band and open sheet within the window"; re-enable the 320 px degree stepper and heading checks against the phone presenter |
| `guided-lessons` 390 px walk: interval-sweep, curve-parametric, ear-clipping, linear-program | Empty `PHONE_WALK_BROKEN`: the view director fits each frame's view marks into the phone board rectangle (P3). A lesson that still fails is a view-mark defect fixed in its declaration |
| `guided-lessons` 390 px walk: rational-elevation, rational-subdivision | Restored by design: Naprej is outside the board, so a board label cannot intercept it |
| `lesson-experience-checks`: card clear of other cards at 844×390 | Replace with "no two phone panels overlap at 844×390", from the layout function's rectangles and in the browser |

## Owner decisions

Each is a taste choice. O1 to O3 are shown as prototypes (step 2) before the owner chooses.

- **O1. Arrangement.** (a) *Strip and chips:* board on top, one row of pucks at its bottom edge, chips below, sheets one at a time. Closest to what the owner liked; the graph is largest; many parameters scroll sideways. (b) *Bottom sheet:* one sheet with three heights and tabs (Parametri, Odčitki, Orodja, Razlaga). Familiar from map apps; everything in one place; the parameters hide when another tab is open. (c) *Fixed graph, scrolling page:* board pinned to the top half, everything else an ordinary page below. Simplest and most robust at 200 % text; the most scrolling. **Recommendation: (a).**
- **O2. The phone parameter control.** (a) Desktop pucks in one sideways-scrolling row, each dragged in place. (b) Pucks are small value chips; tapping one opens a full-width slider row with − and + above the chips, and a lesson frame selects its parameter. Finest scrubbing, largest target, one extra tap when switching. (c) After tapping a puck, a sideways drag anywhere on the board scrubs it. No added chrome; conflicts with panning and is hard to discover. **Recommendation: (b).**
- **O3. Lesson text.** (a) Band under the board with a fixed resting height, pulled up to read more. (b) Caption laid over the lower board. Largest graph; covers content, the defect the desktop passes fought. (c) Text below a pinned board, read by scrolling the page. **Recommendation: (a).**
- **O4. Top bar and Presentation.** (a) One-row bar: back, title, "⋯" with Zamenjaj demonstracijo, language and Presentation. (b) The same without Presentation on phones (the guardrail ties it to classroom projection). (c) Keep today's header and let it scroll away. **Recommendation: (b).**
- **O5. Landscape.** (a) Board left, a scrolling column right with controls, chips, lesson text and navigation. (b) Full-screen board with pucks over it and the lesson in a side drawer. (c) Portrait layout unchanged, scrolled. **Recommendation: (a).**

## Acceptance criteria

1. At 360×740 and 390×844, touch emulation, Slovenian and English: a learner completes the Taylor and De Casteljau pilot lessons, and on every pilot route changes every declared parameter (board and tools) to its minimum, its maximum and one typed value, using single-pointer actions only on targets of at least 44×44 px.
2. On every frame of the pilot lessons, pressing Naprej or Nazaj leaves `window.scrollY` unchanged, the board rectangle unchanged, and every view mark the frame keeps visible inside the board rectangle; the frame's used controls are visible without opening a sheet or, for a `tools` control, in the sheet the frame opened.
3. Board height is at least 50 % of the window while exploring and 40 % in a lesson at rest, at both sizes; at least four body lines show at 360×740.
4. Range fineness: a 40 px touch drag changes a range by at most a sixth of its span (unit test on the mapping, browser check on Taylor).
5. Nothing covers the board in a lesson: a touch drag of a board point and of each parameter control changes the value on every reading frame; Povrni then appears and restores the frame.
6. Keyboard at 390×844 and at 1280×800 with 200 % zoom: every control, chip, sheet, "⋯" item and Nazaj/Naprej is reachable and operable; focus is never hidden.
7. 320 px width, 200 % text and 844×390: no document-level horizontal overflow, no clipped or overlapping panel, all actions reachable.
8. Rotating and resizing across the boundary keeps the scene (preset export equal), the lesson frame and the playing or paused state, with no board remount.
9. Presenter boundary: a search finds no phone media query, `matchMedia` or phone class in any graph class or lesson content file; `PlaybackSlot` and `useGraphAdjacentPlayback` are removed; the contract test passes unchanged.
10. Fuzzer: `just fuzz --phone` runs with a touch context at 390×844 and the actions tap, touch drag on a parameter control, board touch drag and pinch, sheet open and close, typed entry, Nazaj/Naprej and rotation. Invariants I1 to I5 pass for 20 seeds per pilot route and lesson and 3 per other route.
11. Every row of the table above is restored or replaced and no phone check stays skipped; the desktop suites pass unchanged.
12. Catalogs in lockstep; a screenshot of each changed phone panel at 360×740 is looked at before acceptance. A real-phone check is sought and reported separately from emulation.

## Step 2: prototypes

Three arrangements on one preview, served to the tailnet, switched by a query parameter, on `analysis/taylor` (count and range, lesson) and the De Casteljau route (playback, board points): **A** = O1a + O2b + O3a; **B** = O1b with its own Razlaga tab; **C** = O1c + O2a + O3c. Each is a throwaway presenter over the real declaration and store, so the prototypes also test P1. Each lane reports screenshots at 360×740, 390×844 and 844×390, the acceptance 3 and 4 numbers, and what broke. The owner picks one arrangement and settles O1 to O5; the spec is then updated and step 3 is cut into slices.

## Out of scope

Tablet-specific layouts above the boundary; the catalog, chapter reader and home page; new lessons or lesson prose; tilt or other sensor controls; changes to graph mathematics.

## Breaking changes and user impact

Phone users get a different workspace: no draggable cards, sheets instead, lesson text under the graph. No route or preset format change. The phone playback row under the board is removed.
