# Task 10 full smoke checklist (2026-11-29)

**Setup**
- Production preview of `board-workspace-2` at `18f63d4b5` (bundle `index-BQMSvRXX.js`), at `http://127.0.0.1:4474/bezeg-2.0/`.
- Chromium headless at 1440x900, plus 1280x720 for the smaller-desktop rows.
- Run by a `bezeg-smoke` worker. Scripts and logs are in `.command-logs/10-*`; the route sweep is in `10-sweep.json`.

**Result:** 17 pass, 0 fail, 1 skipped (the 390 px narrow-viewport row, which is phone scope and waits for task 09). There were 0 page errors and 0 console errors on every route.

## Checklist rows (`docs/smoke-tests.md`)

- **Entry and graph families:** pass. bezier/curve, rational/base, spline/c1spline and ph/cubic show the right heading and a drawn board.
- **Point and slider response:** pass. Dragging p0 moves the curve. The decasteljau `t` puck changes the construction by keyboard (0.5 → 0.6) and by drag (0.6 → 0.43).
- **Family-specific controls:** pass.
  - On rational/base, changing the weight from 2 to 5 changes the curve.
  - The PH hodograph editor opens its second board, and editing w1,y changes the curve.
- **Navigation and lifecycle:** pass. Going bezier → PH → bezier twice, by reload and by the picker, leaves 1 board, 1 cards layer and 1 puck strip, and an edit after returning still works.
- **Language switch:** pass. The heading, selection, points and curve path survive SL → EN → SL.
- **Presets:** pass. Save, change, reopen and delete all work, and the list is clean afterwards. Clicking the already-selected preset after an edit does not re-apply it; switching to Default and back does. This was not compared against master.
- **Guided lesson:**
  - bezier/curve: pass. The observation frame, a board drag, the compact-tab reopen, Next/Back and Exit all work, and Exit restores the entry inputs.
  - decasteljau: pass. The puck works inside the lesson.
- **Keyboard (desktop):** pass. Focus rings are visible, the language select works with ArrowUp/Down, and Enter/Space operates the controls.

## Other checks (all pass)

- **Catalog sweep:** 138 routes, each with the exact heading, a drawn board and no overflow. 15 routes have no puck strip, waves among them.
- **Library:** search, filters, Back/Forward and scroll/focus restore.
- **Picker:** it opens as a modal and keeps focus inside, and Esc cancels. Choosing the current graph or another one works, including during a lesson, in Presentation mode and during playback.
- **Routing:** deep links and unknown routes.
- **Preset files:** export/import, including rejection of an invalid file and cancel.
- **Image export:** SVG and PNG download.
- **Interrupting motion:** with Play running, opening the picker pauses it, and a slider drag, Esc, Reset and arrow keys leave the value steady. The self-moving puck behaves the same way.
- **Cards:** at 1280x720 the Odčitki card drags, folds and keeps its place after a reload.
- **waves:** its old workspace still works.
- **Learning link:** works.
- **Lesson walks:** these lessons complete in Slovenian: decasteljau, rational/base, ph/cubic, spline/c1spline, bernstein, rational-functions, phase-portrait, waves and patches/decasteljau.

## Informational

- Library search is not typo-tolerant: `berstein` and `spline c1` return no results.
- ArrowRight on the Odčitki card's grip does not move the card; other keys were not tried.
- Preset export downloads as `presets.txt`.

## Not covered

- Phone layouts (task 09).
- `just smoke`, the full guided-lessons suite and `just fuzz`, which start their own server. CI runs the smoke suites, and the handler runs the fuzzer separately.
- The dev-server variant of "interrupt what moves".
- Surface (3D) interaction.
- Visual inspection of the exported images.
- Hosting on GitHub Pages, which CI deploys.
