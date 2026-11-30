# Phone workspace critique, round 1

Method: degraded, single context (no sub-agent tool; the impeccable context step ran, `impeccable detect` and the
overlay were not run: they read web markup, the phone shell is a screenshot review here). Surface: Operate
(exploring) and Read (Razlaga). Refinement of the incumbent elderflower identity, not a redesign. No dark theme exists
(no `prefers-color-scheme` rule in `src`), so light only. Shots are in `polish/shots/`, scripts `shoot.cjs`,
`states.cjs`, `closing.cjs` beside this file (real touch, 360x740, 390x844, 844x390, scale 1.5).

## Verdict

Design specificity: good. Cream paper, dark-green ink, serif lesson headings, green primary and the segmented
choice rows read as Bezeg, not a generic bottom sheet. The structure is sound: the board dominates, the sheet is calm,
Nazaj/Naprej are anchored, the lesson prose and math are well set (`s360-analysis-taylor-L7.png`,
`lesson-390-en-L2.png`). The weaknesses are mostly **affordance and finish**: the sheet chrome (handle, step
arrows, tabs) is faint and undersized next to its 44 px hit areas, sticky touch hover makes tabs and buttons look
selected, two controls sit in one panel in two different visual dialects, and the lesson has several small
orphan/competing elements (Povrni row, two green primaries at the end, tiny counter).

## Design health (Nielsen)

| # | Heuristic | Score | Key issue |
|---|-----------|-------|-----------|
| 1 | Visibility of system status | 3 | Value bubble and playback toggle good; counter "Korak 3/8 · del 2/3" tiny and ambiguous |
| 2 | Match system / real world | 3 | Slovenian terms fine; arrow glyph buttons (`← ↑ ↓ → + −`) have no visible meaning |
| 3 | User control and freedom | 3 | Povrni and Nazaj present; no way back from the closing card |
| 4 | Consistency and standards | 2 | Two slider styles, black vs green headings, sticky hover, board text in a serif face |
| 5 | Error prevention | 3 | Range limits stated; `+`/`-` aria-disabled shows no visual state |
| 6 | Recognition over recall | 3 | Tabs obvious; sheet step arrows and handle are not |
| 7 | Flexibility and efficiency | 3 | Typed entry plus slider plus steppers; handle drag plus step buttons |
| 8 | Aesthetic and minimalist design | 3 | Calm; heading "Odčitki" repeats the tab; the unused full sheet is empty |
| 9 | Error recovery | 3 | Refusal reads clearly (`state-390-refusal-range.png`); text refusal not checked beyond that |
| 10 | Help and documentation | 3 | Lesson prose strong; Orodja explains itself |
| **Total** | | **28/40** | Good |

Cognitive load: Parametri at rest has at most 4 to 5 groups; the two tab rows in Orodja (Parametri/Odčitki/Orodja,
then Uredi/Prikaz/Shrani) are the only place with >4 simultaneous options. Peak-end: the end of the lesson is the
weakest moment (two equal green buttons, no Nazaj).

## Strengths

1. Value bubble above the finger while dragging, clear refusal copy and the red tone (`state-390-drag-bubble.png`).
2. Lesson math is crisp, sized well, with tinted formula blocks; Nazaj (outline) and Naprej (filled green) hierarchy
   is right; landscape split (`l844-analysis-taylor-L0.png`) is the best-looking state.
3. Text clipped at the nav edge doubles as a "more below" cue (`s360-analysis-taylor-L3.png`).

## Ranked fixes

1. **Sticky hover/active tint on tabs and buttons.** After a tap the tab keeps a green-grey fill
   (`s390-curve-geometry-curvature-tab-readouts.png`, `s360-bezier-decasteljau-tab-params.png`, landscape
   `l844-bspline-deboor-tab-params.png`), which makes the tab look selected twice and blurs the selected state. Fix:
   inside `.phone-presenter`, apply the shared hover rules only under `@media (hover: hover)`, or reset
   `:hover` background in `phone.css`. Files: `phone.css` (possibly the global button rule). Effort S. Outside phone:
   maybe (if the hover rule is global, scope it from phone CSS only).
2. **Sheet handle and step arrows are faint and cryptic.** The handle bar is a 5 px pale green on cream (about 1.4:1),
   the two arrows are 8 px glyphs, and the disabled one is almost invisible (`s360-analysis-taylor-tab-params-full.png`
   shows a pale tinted box on `▲`). Nothing says "drag". Fix: darker handle (about 3:1 against the sheet), larger
   `▲▼` chevrons with a visible 44 px rounded target on the active one, disabled shown as hidden or dashed rather than
   a tinted box. Files: `phone.css`, `PhoneSheet.tsx`. Effort S. Phone only.
3. **De Boor board text covers the graph at 360 px.** The board-drawn status text (`t = 0,5, vozelni razpon ...`)
   is 3 lines of 20 px serif across the top and runs over axes, labels and points
   (`s360-bspline-deboor-tab-params-full.png`; at 844 wide it also covers the grid,
   `l844-bspline-deboor-tab-params.png`). Fix: this text is not phone-aware; move the readout to Odčitki on the phone
   (or shrink and clamp to one line, 12 to 13 px) by checking board width in the demo's text element. Files:
   `src/graphs/curves/bspline/...` (the de Boor graph's text), maybe a shared board-text helper. Effort M. Outside
   `src/workspace/phone/**`: yes (graph code). Spec question: should phone ever draw board text at all?
4. **Lesson closing frame has two identical primaries and no way back.** "Nadaljuj v poglavju" and "Končaj" are both
   filled dark green (`lesson-390-closing-card.png`); the card is mostly empty and Nazaj is gone. Fix: make the chapter
   link the single primary and "Končaj" a secondary outline (or put "Nazaj" back beside it). Files: `PhoneLesson.tsx`,
   `phone.css`. Effort S. Phone only.
5. **Povrni floats on its own row and hides text.** A lone 44 px outlined "Povrni" sits right-aligned and sticky
   above the used controls and covers one line of prose when scrolled (`lesson-390-restore.png`). Fix: put it as
   a quiet inline text button at the right of the "Kaj bi morali opaziti" disclosure or the controls' heading, with a
   restore icon and the same 44 px target; drop the sticky background band. Files: `PhoneLesson.tsx`, `phone.css`.
   Effort M. Phone only.
6. **Counter is tiny and ambiguous.** "Korak 3/8 · del 2/3" is 12 to 13 px, small next to 48 px buttons, and "del" is
   unexplained (`s360-analysis-taylor-L7.png`). Fix: raise to about 13 to 14 px with stronger ink, show a two-line form
   (`3 / 8` bold over `del 2/3` muted), or dots/progress bar. Keep in the same row (spec: row height). Files:
   `PhoneLesson.tsx`, `phone.css`. Effort S. Phone only. Copy decision for the owner.
7. **Two slider dialects in one panel.** Parametri uses a green fill with a round thumb; the Orodja "Hitrost animacije"
   slider is an outlined track with a dark thumb and visible min/max (`s360-bezier-decasteljau-tab-tools.png`), and the
   numeric box there has a heavier border. Also "Konstrukcija" and "Animacija konstrukcije" are black while other headings
   are green-black. Fix: use the phone row component (or at least its track and thumb styles) for Orodja sliders and a
   single heading ink. Files: `PhoneTabPanels.tsx`, shared slider CSS. Effort M. Outside phone: yes (shared inputs).
8. **Arrow point-nudge buttons are unlabelled.** The row `← ↑ ↓ → + −` plus "Prilagodi točkam" under Parametri
   (`s390-curve-geometry-curvature-tab-params-full.png`) gives no hint what moves or what `+/-` mean. Fix: add a heading
   ("Premakni točko"), a selected-point label, or group the `+/-` as "Povečaj/Zmanjšaj pogled" with a visible gap. Files:
   `PhoneTabPanels.tsx` or the shared graph controls. Effort M. Outside phone: yes. Copy needs terms decided by the
   owner.
9. **Tab sets are doubled and headings repeat.** Under "Odčitki" the panel opens with a bold "Odčitki" heading
   (`s390-curve-geometry-curvature-tab-readouts.png`); under Orodja a second tab row (Uredi/Prikaz/Shrani) is drawn in
   the same underline style and width logic as the main tabs (`s360-analysis-taylor-tab-tools-full.png`), so the two
   rows read as one stack. Fix: drop the repeated heading on phone, make the sub-tabs a pill/segmented control (the
   choice-row style already exists). Files: `PhoneTabPanels.tsx`, `phone.css`. Effort S to M. Phone only.
10. **Switch and segmented rows are boxed individually.** "Kontrolni poligon" and "Konveksna ovojnica" are two full
    bordered cards each 50 px tall (`s390-curve-geometry-curvature-tab-params-full.png`); with the slider and the arrow
    row the panel feels like stacked form fields. Fix: drop the box and use a divider list, rows 48 px, so more fits
    above the fold at half sheet. Files: `params/phoneParams.css`. Effort S. Phone only.
11. **Readout rows misalign.** In Odčitki the swatch column makes "Funkcija" start at 42 px and the plain rows at 86 px,
    and a long value ("ni prikazana (glej opombo)") breaks away from the right edge
    (`s360-analysis-taylor-tab-readouts-full.png`, `lesson-390-closing.png`). Fix: always reserve a swatch column (or
    never indent), wrap long values below the label. Files: shared readout CSS / `PhoneTabPanels.tsx`. Effort M.
    Outside phone: likely (readout component).
12. **Title truncates and the back label is long.** "Ukrivljenost in krivinska k..." (`s390-curve-geometry-curvature-rest.png`)
    competes with "‹ Demonstracije". Fix: on phone shorten the back label to a chevron plus "Nazaj" or only the chevron
    (44 px) and let the title take two lines in the same bar height at 12 to 14 px. Files: `PhonePresenter.tsx`,
    `phone.css`. Effort S. Phone only. Needs an a11y label kept.
13. **"⋯" menu is tight and lacks hierarchy.** Menu items are 17 px plain text; the language radios sit below
    "Zamenjaj demonstracijo" with only a hairline (`s360-analysis-taylor-menu.png`); no icons, no shadow separation from the
    board. Fix: group labels ("Jezik") as quiet headings, stronger border. Files: `phone.css`, `PhonePresenter.tsx`.
    Effort S. Phone only.
14. **Lesson heading type.** The lead paragraph (muted) sits above the bold step heading on the first Taylor frame
    (`s360-analysis-taylor-L0.png`), so hierarchy reverses. Also English math string inside a Slovenian formula block
    ("for all t between c and x", `s360-analysis-taylor-L7.png`). Fix: content order and one string; tell the lesson
    owner. Files: `src/learning/content/...` (not phone). Effort S. Outside phone: yes.
15. **Board labels collide with axes and ticks.** "c" lands on the `-2` tick at 360 (`s360-analysis-taylor-rest.png`,
    `lesson-390-closing.png`: `-0` overlapped by c). Board content, not phone chrome; at 360 the larger label font on
    a 1.5 scale looks heavy against the 12 px ticks. Fix: board label offset or font size below 400 px width. Files:
    graph code. Effort M. Outside phone: yes. Optional.

## Minor observations

- Reduced motion jumps (per spec) was not exercised in the browser; transition rule reviewed in `phone.css:47`.
- Landscape (844x390) has no sheet step arrows (panel), tabs with sticky hover only (fix 1); otherwise well proportioned.
- Active drag shows a heavy dark focus ring around the whole slider track (`state-390-drag-bubble.png`); a thinner ring
  around the thumb only would suit a touch drag better.
- Typed entry: the field gets a thick focus ring and selected value; no on-screen keyboard in headless, so layout above
  the keyboard is unchecked.

## Provocative questions

- Does the sheet need three visible heights plus two arrow buttons plus a handle, or would the handle and a double-tap
  do?
- Could the last lesson frame end on the chapter, with Končaj living in the "⋯" menu?

## Not checked

Real-device keyboard overlap, a locked row in a lesson frame (none appeared on Taylor), a real screen reader pass,
contrast of tokens measured numerically (read by eye; fixes 2 and 6 flagged from the screenshots), the opposite of
`prefers-reduced-motion`, the other two tab sets of count-heavy De Boor beyond Parametri.
