# Critique r1: desktop board workspace (Operate)

Method: ⚠️ DEGRADED: single-context (workers do not delegate; no sub-agent tool used). Detector (`impeccable detect`) not run; evidence is live Playwright capture of https://efodx.github.io/bezeg-2.0/ at 1440x900 and 1024x768 (Chromium), plus DOM probes. The deployed build may predate the Taylor "c" label and de Boor board text changes (excluded below). Screenshots: `.command-logs/h17-crit1/` (`<route>-<width>.png`, `inv-*`, `taylor-*`, `lang-menu-1440.png`). Routes: `/`, `/analysis/taylor`, `/bspline/deboor`, `/analysis/phase-portrait`, `/linear-map`, `/inversion`, `/patches/tensor` (3D). Surface mode: Operate. Not checked: touch, projection contrast, the 3D drag path, real screen reader.

## Verdict

The workspace is a clear step up from a settings-panel layout: the graph owns the frame, the parameter puck strip sits under it, and the lesson prompt is a single quiet line. The Slovenian/English switch is complete and instant. The elderflower identity is carried by serif titles, cream surfaces and a sparing green/ochre palette. The main weakness is that floating cards and board text are placed independently of the plot: cards cover axis labels and curves, board text collides with ticks and with other text, and several readouts appear twice. At 1024 the plot area loses roughly a third of its width to cards.

## Design health score

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | System status | 3 | Drag shows a ghost coordinate and live readouts; the ghost is faint and does not say the point is clamped |
| 2 | Match real world | 3 | Math notation is right; "Odčitki/Orodja" are clear in context |
| 3 | User control | 3 | Cards fold, move, reset; the reset glyph has no visible label |
| 4 | Consistency | 2 | Card header icon sets differ per state; Tools open by default on some routes, folded on others; board text is a third text style |
| 5 | Error prevention | 3 | Sliders clamp; clamping is silent |
| 6 | Recognition | 2 | Grip-only drag affordance; board mixes text, labels and handles |
| 7 | Flexibility | 3 | Keyboard works across cards; Tab order puts plot handles before cards |
| 8 | Minimalist design | 2 | Duplicate readouts, board text blocks, overlapping layers |
| 9 | Error recovery | 3 | Reset per card and "Ponastavi" present |
| 10 | Help | 3 | Prompt strip and "Spoznaj to demonstracijo" are good; in-card help is thin |
| **Total** | | **27/40** | Good, with layout-collision debt |

## Strengths

- The graph stays the largest element; the puck strip with a grip, symbol and live value is compact and readable (`taylor-1440.png`).
- Readout rows carry swatch, symbol (typeset) and value with right-aligned numerals, so scanning is fast (`taylor-1440.png`).
- Focus rings are a consistent 3px solid outline on every tabbed element, including grips (`taylor-tab-1440.png`).
- The English switch changes every surface, including card titles and the prompt, with no layout break (`taylor-lesson-1440.png`).

## Ranked fixes

1. **Cards occlude the plot and its axis labels** (`linmap-1440.png`, `inversion-1024.png`, `phase-1024.png`). The Odčitki card covers x ticks "20, 25, 30" on the linear map; on inversion at 1024 it sits on the dashed ray. Fix: when a card overlaps a plot feature, auto-pan the view or shrink the plot viewport by the card column, and keep axis tick labels clear (draw them under the card gutter, not behind). Files: `src/workspace/layout/boardLayout.ts`, `src/workspace/view/*`. Effort L. Taste call: yes (layout model).
2. **Board text blocks collide with plot and each other** (`phase-1024.png`, `linmap-1440.png`, `deboor-1440.png`). Phase portrait stacks four key lines over the axes; "Zgodaj ustavljene polovice..." prints under the puck strip and is clipped; linear-map labels a2=Ae2, p, Ap overlap each other and grid lines; the de Boor "[0, 1)" line hits the y tick "4". Fix: give board text a halo (cream stroke) and collision-nudge labels; move key lines to Legenda. Files: `src/graphs/analysis/*` phase portrait declarations, `src/graphs/linear/*`, `src/graphs/base` label helpers. Effort M. Taste call: no for halo, yes for moving keys.
3. **Puck strip wraps into three rows and covers the plot at 1024** (`phase-1024.png`). Five sliders plus a segmented control occupy about 190 px of a 480 px board. Fix: cap the strip at one row, overflow into a "Več" puck or a scrollable row. Files: `src/workspace/pucks/PuckStrip.tsx`, `pucks.css`. Effort M. Taste call: yes (layout model).
4. **Readout duplicated on board and in card** (`inversion-1024.png`: "Slika X' = (6/5, 2/5)" appears both at the plot top-left and in Odčitki; phase portrait repeats "Zgodaj ustavljene..." in both). Fix: keep the board copy only where the text points at a plot object; otherwise card only. Files: `src/graphs/compgeo/declaredText.ts`, inversion graph declaration. Effort S. Taste call: yes (copy placement; touches the "text is catalog readouts" decision).
5. **Plot squeezed in lesson mode at 1440** (`taylor-lesson-1440.png`). Lesson card (415 px) plus Readouts and an open Tools card leave about 550 px for the plot; the curve hugs the axis. Fix: fold Tools by default when the lesson card is open; lesson body should not truncate mid-sentence ("The center c tells us"), so show a fade and a scroll cue or grow to content. Files: `src/workspace/cards/LessonCardBody.tsx`, `cards.css`, `layout/boardLayout.ts`. Effort M. Taste call: no.
6. **Lesson card typography fights the card title** (`taylor-lesson-1440.png`). An in-body serif heading (about 22 px) is larger than the card title and the page uses two heading-like lines before the content. Fix: step down the in-card h to 16 to 17 px and drop the duplicate lesson title above it. Files: `src/workspace/cards/LessonCardBody.tsx`, `src/learning/*.css`. Effort S. Taste call: yes (copy and hierarchy).
7. **Drag clamp is silent** (`taylor-drag-1440.png`). Cursor at x ≈ 5.2 (ghost label "(5.21, 0)") while the point stops at 3 and the error line leaves the board at the top. Fix: show a "največ 3" end-stop cue on the point (outline flips to ochre) and darken the ghost label (it reads below 3:1). Files: `src/graphs/analysis/taylor/*`, `src/graphs/base/movablePointCursor*`. Effort S. Taste call: no.
8. **Tools card opens unpredictably and gaps inside** (`deboor-1440.png`, `inv-orodja-1440.png`). On de Boor it renders open with a blank band under "Prikazane ravni" and double divider lines; scroll fade and "VEČ VSEBINE" bar crop the last control (`taylor-tab-1440.png`: note under the select is cut off mid-sentence "točko x in"). Fix: remove empty section gaps, size the card to content up to a max, and move the fade only when content overflows. Files: `src/workspace/cards/ToolsBody.tsx`, `tools.css`, `SectionBody.tsx`. Effort S to M. Taste call: no.
9. **Card header icon set shifts between states** (`taylor-1440.png` vs `taylor-tab-1440.png`). A reset glyph appears only after any change, shifting the chevron; icons carry no tooltip text visible without hover. Fix: reserve the slot; show the label on focus. Files: `src/workspace/cards/CardShell.tsx`, `CardShell.css`. Effort S. Taste call: no.
10. **Tab order starts with plot handles, then cards, puck strip last** (`taylor-tab-1440.png`, 22 Tab presses to reach Legenda grip without touching a slider). Fix: order parameters (puck strip) before cards, or offer a "skip to controls" landmark. Files: `PuckStrip.tsx`, board DOM order in `src/workspace/view/`. Effort M. Taste call: no.
11. **Header actions weight** (`taylor-1440.png`). Three equal outlined buttons ("Zamenjaj", "Spoznaj", "Predstavitveni način") compete with the title; in lesson mode "Spoznaj" vanishes and "Switch demonstration" turns green, an unexplained state change. Fix: one primary, two quiet text actions; keep the same slot in lesson mode. Files: `src/App*`/page header, search `Spoznaj to demonstracijo` in `src/i18n`. Effort S. Taste call: yes (identity).
12. **3D board keeps the card at inspector height, hiding the model** (`tensor-1024.png`). Tools card covers the right third and its first control is an unlabelled "Brez izbire" select pair; drag hint is a 1-line strip at the bottom in 11 px. Fix: default-fold Tools for 3D until a point is selected; raise the hint to 12 px with a cue icon. Files: `src/graphs/patches/*`, `src/workspace/cards/ToolsBody.tsx`. Effort S. Taste call: no.
13. **Home hero is large for a tool** (`home-1440.png`). The hero, then a featured card, then thumbnails: a first-time user must scroll to see more than one demonstration. Fix: pull the catalogue grid up by trimming hero height. Files: `src/` library page CSS. Effort S. Taste call: yes (identity).

## Minor observations

- Duplicate "Odčitki"/"Legenda" headings in the DOM (probably the phone variants); confirm they are `display:none` and not announced (`cap.log`).
- Axis tick labels are bold 10 px on the board and clash with italic labels near origin (`inversion-1024.png`: "2" and "r").
- The plot never rests under the lesson prompt strip; at 900 px height the page scrolls slightly so the prompt is partly below the fold.
- "Opombe (2)" link is a text link in a card of readouts: it works, but stands apart from the grey/black hierarchy.
- 0 buttons under 24 px on the board; touch targets fine.

Taste calls needing the owner: 1, 3, 4, 6, 11, 13 (and the "move keys to Legenda" part of 2) = 6 items.
