# Guided lesson panel visual refinement

## Scope — 2026-10-25

Refine the expanded lesson overlay identified on `/bezier/curve`. The owner approves the existing UX and requests a better visual treatment. Preserve the overlay/minimize interaction defined in [lesson-overlay-minimize.md](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/specs/lesson-overlay-minimize.md), all lesson copy, scene state, navigation, routes and presets. This is an Operate surface within the existing cream, green and elderflower identity.

## Acceptance

- Give the lesson title a full reading-width row; utility actions must not squeeze it into a narrow column. Group those actions quietly beneath it, with an obvious primary Next action in the footer.
- Use a warm opaque reading surface, consistent typography, modest panel padding and restrained rules. Remove redundant visual eyebrows above headings and the automatic full-panel focus outline while preserving meaningful keyboard focus on controls.
- Preserve natural content height, bounded scrolling for long prose and persistent narrow-screen controls. At 320px, 390px, intermediate desktop, wide desktop and short landscape, all controls remain reachable without document horizontal overflow. Check English expansion and enlarged text.
- Preserve minimize/reopen, previous/next, observation actions and exit confirmation behavior. No mathematical, localization or runtime logic changes.
- Preserve all pre-existing uncommitted changes; commit only this refinement.

## Verification

Focused lesson/workspace unit tests, production build and delegated browser checks of Bézier and a long lesson. Inspect actual rendered desktop/mobile screenshots and keyboard focus. No renderer or performance changes are intended.

## Follow-up refinement — 2026-10-25

The owner likes the interaction but finds the expanded panel visually poor. Refine the incumbent Operate surface: cap the panel's desktop reading width, inset it slightly over the graph, distinguish the smaller lesson title from the current frame heading, and bring progress and navigation together in a compact footer. Keep all copy and actions; move frame-type metadata out of the space above the frame heading. Use the existing shell palette and sans-serif type, with no decorative imagery or new visual system. Preserve the full-width title row and quiet utility actions beneath it. Narrow layouts retain full-width reading and persistent actions.

Acceptance additionally requires visible graph around the short desktop panel, a readable prose measure, no extra full-width navigation row on wide screens, and unchanged formula scrolling, lesson transitions, graph state, language support and exit behavior. Check the existing responsive reading suite and Bézier/long-lesson walks; inspect desktop, 390px, 320px and enlarged-text screenshots.

### Verification evidence

- Focused runtime/workspace unit tests: 36 passed. Typecheck and production build passed. Lint was unavailable because this checkout lacks its local ESLint executable.
- Delegated Chromium smoke: 22 selected checks passed, covering Bézier/Taylor lesson walks, responsive reading and observation flows. Manual inspection covered 1517×1004, 390×844, 320×844 English at 200% text, and 844×390; keyboard focus and Enter navigation worked. A visual review found awkward mid-word navigation wrapping at enlarged text; the responsive grid now stacks buttons when their text needs more room.
- After that CSS-only repair, all 15 responsive reading checks passed again, including projection, short landscape, enlarged text and wide-font variants. Final desktop/enlarged-mobile screenshots confirmed containment and legible navigation. The earlier 22-check run and final 15-check recheck overlap; full lesson walks were not repeated after the narrow grid adjustment.
- The design scan returned palette/radius advisories against the shell-focused catalog; the lesson retains its existing geometry and local component shapes. No detector blockers were reported. Desktop graph exposure and final enlarged-text screenshots were inspected directly. Physical devices/projectors were not tested.

## Lean, movable overlay — 2026-10-31

The owner asked for leaner frames during guided lessons, and for both the open instructions and the closed tab to be draggable across the graph. This supersedes the full-width title row above: the panel had grown to three header rows (title, Hide/Exit, chapter line) and covered most of the desktop graph.

### Decisions

- **Lean card.** Desktop width 34rem (was 52rem), tighter padding, max height `min(68vh, 640px)`. One heading row holds a grip, the 15px lesson title and quiet Hide/Exit actions; the actions wrap beneath the title only when the row is too narrow. Visible labels are short (Skrij/Končaj, Hide/Exit), and the full accessible names are unchanged. Each visible label is contained in its name (WCAG 2.5.3) and given as a tooltip. The chapter line is one ellipsized row with the full text as a tooltip. The frame heading is 20px and reading text 15px/1.55. Notes and worked examples are separated from the reading surface by tint alone, without a nested border. The footer stacks by a container query on the panel's own width (was a 1100px viewport query), so a lean panel stacks when its text needs it, at any viewport.
- **Dragging.** The panel's heading row (outside its buttons and links) and the whole closed tab are drag surfaces. The movement is a translate offset from the CSS home placement, kept within the part of the graph that is in the window. It is re-clamped when the graph or element resizes and kept across frames and hide/show, and it resets when another lesson starts. A press under 5px of travel stays a click, so tapping the tab still reopens the instructions. A press that ends a drag does not reopen them. The grip and the tab also move with arrow keys (Shift for larger steps), declared through `aria-keyshortcuts`. A lifted shadow while carrying is the only added motion, and reduced motion removes its transition. Positions are not stored: there are no route, preset or storage changes.
- Touch targets stay at least 44px tall; the grip is 28×44px and the heading row around it is also draggable.

### Acceptance

Every pre-existing overlay contract still holds: minimize/reopen focus, Escape, exit confirmation, observation handoff, locking, reading position, 44px reachable controls with fitting labels, and no horizontal overflow at 320px with enlarged text. Additionally, the panel and the tab move by pointer and keyboard, stay within the visible graph, and keep their places for the lesson.

### Follow-up — the instructions hide and reopen in place (2026-10-31)

The owner found that after moving the panel and hiding it, the tab was still at its own home, so reopening meant travelling back across the graph. Once either the panel or the tab has been moved, hiding now places the tab at the panel's top-left corner. Reopening places the panel's top-left corner at the tab, clamped so the whole panel stays inside the visible graph. Until the learner moves either one, both keep their default homes (panel top-centre, tab top-left).

A placement requested while the target is unmounted is applied in the first ResizeObserver notification after it mounts. That notification arrives before paint, so the tab never flashes at its old place. If the target is still mounted, as on a rapid reopen during the closing fade, the placement is applied at once.

Verification:
- Typecheck, lint, the production build, 211 runtime unit tests and the lesson smoke suites (155/155) passed. The drag test now covers the hand-off in both directions, including the right-edge clamp.
- In Chromium, a panel moved to (508, 553) hid to a tab at (508, 553).
- A tab dragged to (830, 850) reopened the panel at (508, 633), clamped to the visible graph; hiding it again returned the tab to that corner.

### Verification evidence

- Typecheck, lint of the changed files and production build passed. Runtime and workspace unit tests passed (228, 13 files), including new tests for the clamp and for panel/tab dragging, the action-press exclusion, arrow keys, drag-release not reopening and positions surviving Next and hide/show.
- The lesson smoke suites (`guided-lessons`, `lesson-graph-access`) passed 155/155 on the final build.
  - The first run found two failures. The 200%-text Presentation check failed because three rem sizes had been converted to px; rem was restored.
  - The same-frame reading-position check no longer had a scroll range at 1100×540: the lean panel fits that observation frame, and its old overflow came from the viewport-stacked footer. The fixture now applies 200% page zoom.
  - That fixture then exposed an older defect. On reopen, the reading position was restored before MathJax re-typeset the content, so the restore was clamped to the shorter untypeset height. The panel now re-applies the saved position once typesetting settles, unless the learner hides or navigates first.
- Chromium checks on `/bezier/curve` at 1440×900 and 390×844 in Slovenian and English (screenshots inspected):
  - the panel follows a header drag, and an overshoot stops 6px inside the visible graph, including the window's bottom edge;
  - arrow keys move it by 16px, and it keeps its place across Next and hide/reopen;
  - the tab drags without reopening, and a plain click reopens it.
- Not tested: real touch devices, projectors and the full smoke checklist (the shared app shell is unchanged).


## Stable navigation follow-up — 2026-11-07

The owner selected and tried the compact top-toolbar layout. [Stable lesson navigation](lesson-navigation-stability.md) supersedes the earlier footer placement and separate observation action: the utility row keeps Skrij on every frame and the progress/short Back/Next toolbar sits above the changing body. Existing scene, placement, reading-position and focus contracts still apply.

## Opening placement on wide boards — 2026-11-07

When the graph area is at least about twice the reading card’s desktop width, the expanded card starts at the upper left. A default 2D guided scene starts with its plot panned right by about half the space the card occupies, at the original scale. This leaves room to see the construction and keeps Orodja available beside the graph. Scenes with an authored view and 3D cameras keep their existing framing. Narrow boards keep the existing card home and graph view.

- Opening bisection on a wide board shows the bracket, endpoint markers and both branches around the crossing beside the card. Ordinary demonstration entry uses the same view as before.
- The framing adjustment runs with guided scene setup. Advancing within a scene, hiding and reopening, or moving the card leaves the view steady. Re-entering a scene does not accumulate shifts.
- Exit restores the pre-lesson view and state. Completion retains the final construction and respects learner camera changes. The card and tab keep their existing drag, clamp and focus behavior.
- Verify bisection on wide and narrow boards, a 2D lesson with an authored view, a surface lesson, and lesson exit back to exploration. Use the existing lesson smoke suite for the shared runtime.

### Ultrawide spacing

- Keep the half-card pan up to three card widths of plot space. Taper it linearly to zero by four card widths so the lesson card and construction stay closer on ultrawide displays.
- Measure the plot rather than the browser window. At desktop and ultrawide sizes, verify that only the guided pan changes and that the plot scale, card home and free-exploration view stay the same.

## Docked beside the graph — 2026-11-20

> Superseded 2026-11-22 by [ADR 0063](../adr/0063-cards-on-the-board.md): there is no tools column; the card is a board card placed by the layout function and reading frames do not lock controls. Kept as history; items 1 and 2 below no longer hold.

The lesson crawl ([triage](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/lesson-bug-crawl/triage.md), sections 1 and 5) found the floating card over the board's upper part in nearly every lesson at 1440×900, formula rows cut at the card's edge and titles cut to one line. [ADR 0061](../adr/0061-lesson-card-docks-beside-the-graph.md) records the decision and its alternatives; this section is its acceptance. It supersedes "Opening placement on wide boards" and "Ultrawide spacing" above (the card's home and the view pan) and the one-line title of "Lean, movable overlay"; dragging, the tab hand-over, focus, Escape, exit and reading-position contracts stand.

### Acceptance

1. At 1440×900, 1920×1080, 1024×768, 844×390 and in Presentation, the open card's box does not intersect the board at its home position in any lesson frame. The crawler's `panel-covers-graph` count is zero over all chapters.
2. While a lesson is open the tools column is `clamp(310px, 32.5%, 34rem)` wide in every lesson mode, so hiding and reopening the card does not resize the board. While the docked card is read the tools are hidden; a card dragged from its home leaves them dimmed in view; on the completion card they are live below it.
3. At 700px and narrower the card follows the graph in the page at its natural height, the locked pan and zoom rows are not shown while it is read, a graph with a playback row keeps the ordinary phone board height while it is read, and the Next button is inside a 390×844 window on the first frame. Long text scrolls with the page and nothing of the card pins to the top of the window (owner decision 2026-11-20, replacing a heading and navigation that stuck there). Back and Next are the card's last row, after the text in document and focus order, and rest on the bottom edge of the window while the card reaches below it, also at 200 % text and in Presentation; a frame that ends inside the window has the row at the card's end. Text focused by keyboard stops above the row. Hide and Exit stay in the heading at the card's top and scroll with the page. Back or Next pressed with the start of the text above the window returns the page to the graph's top; pressed with the start of the text in view, it moves neither the page nor a row resting on the window's edge.
4. The card's title wraps and is never cut. When the page heading carries the lesson title, the card's first row reads "Vodeni primer" / "Guided example".
5. A display-formula row is never cut at the card's edge while it can be set at 72 % or more, or broken between statements, before an implication arrow or after a list comma. The crawler's `card-text-cut` findings list the rows that still scroll.
6. Exit restores the pre-lesson view: the board returns to its width and JSXGraph keeps the scale and centre across both resizes.
7. No route, Preset or stored data changes.

### Verification evidence

Recorded in the stream's handoff notes: [the decision and first measurements](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/lesson-card-layout/handler-handoff-1.md), [the full crawl, reviews and smoke repair](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/lesson-card-layout/handler-handoff-2.md) and [the final checks](https://github.com/efodx/bezeg-2.0/blob/2be4aad25d8aa992340ba0fa36b301333d282266/docs/reviews/lesson-card-layout/handler-handoff-3.md).

## Docking a moved card back — 2026-11-21

The owner asked to make it easier to "dock" a dragged card back to its starting place. Before this, a moved card returned home only when it was dropped at exactly its home offset or when another lesson started. The owner chose all three aids offered: snapping near home, a double-click, and a return button.

### Acceptance

1. A card carried by its heading or grip snaps home when the pointer brings it within 48px of home, once it has been farther than that during the drag; a drag that starts at home can still set the card down nearer than 48px. The distance is read before the window clamp, so a card taller than the window (one column) also docks.
2. While a moved card is carried, a dashed outline in the `rule`-green marks its home; it is never a pointer target and disappears when the card docks.
3. A double-click on the heading row (not on its links or action buttons) and Home on the grip dock the card; arrow keys leave home freely and dock when they bring the card back within 48px.
4. While the card is away from home, "Na mesto" / "Put back" ("Vrni navodila na njihovo mesto" / "Put the instructions back in their place") joins the utility row before Hide; it docks the card and its tab and moves focus to the grip.
5. Docking also returns the closed tab to its home, so hiding a docked card leaves the tab at the graph's corner.
6. A card away from home is stacked above the graph layer, so its buttons work where it lies over the graph. Before, a press on such a card reached the transparent catcher that hides the card when the graph is clicked.

### Verification evidence

`GuidedLesson.test.tsx` "a moved card docks back…" (seen failing on the old code); the runtime suite (397); typecheck and lint. Browser at 1440×900 and 390×844 against the production build: snap, outline, button and focus to the grip observed; screenshots `.shots/dock/` (untracked).
