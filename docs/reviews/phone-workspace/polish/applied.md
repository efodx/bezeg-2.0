# Phone workspace polish, round 1: applied

Shots are in `shots/`; each "after" is the critique shot name plus `-after`. Scripts: `after.cjs` (shots, desktop check),
`probe.cjs` (computed colours). All phone-scoped; no shared stylesheet or desktop file was edited.

| # | Result | Before | After |
|---|--------|--------|-------|
| 1 | Done. Under `@media (hover: none)` the presenter puts the resting background back on `:hover`; selected and primary controls name their fill in `--phone-rest`; a press tints through `:active`. Desktop hover rules untouched. | `s390-curve-geometry-curvature-tab-readouts.png` | `s390-curve-geometry-curvature-tab-readouts-after.png`, `l844-bspline-deboor-tab-params-after.png` |
| 2 | Done. Handle bar `ink-soft` at .75; drawn SVG chevrons on a visible 44 px rounded target; the disabled one is dashed and faint, still `aria-disabled` and focusable. | `s360-analysis-taylor-tab-params-full.png` | `s390-curve-geometry-curvature-tab-params-full-after.png` |
| 4 | Done. "Nadaljuj v poglavju" stays the one primary; "Končaj" is an outline when the lesson has a chapter (a primary when it has none). No Nazaj: the desktop lesson has none on the closing card either. | `lesson-390-closing-card.png` | `lesson-390-closing-card-after.png` |
| 5 | Done. Povrni is a 44 px underlined chip with a restore icon in the flow, not sticky, no band over the prose; `data-phone="restore"` kept. | `lesson-390-restore.png` | `lesson-390-restore-after.png` |
| 6 | Done. Same words; step bold over the part in a quieter tone, 15 px, ink. `textContent` unchanged (separator kept, hidden). | `s360-analysis-taylor-L7.png` | `s360-analysis-taylor-L7-after.png`, `lesson-390-restore-after.png` |
| 7 | Done in round 3 (owner, 2026-11-30: phone only): `Slider.tsx` sets `--slider-fill` and only `phone.css` draws the green fill (`notes/polish-3/visual/tools.png`). Round 1: Headings (including `.card-title`) take the sheet ink; the slider has the green thumb, soft track and the row's field look for the value box. No green fill left of the thumb: a native range cannot do it in CSS alone and `Slider.tsx` is shared. | `s360-bezier-decasteljau-tab-tools-full.png` | `s390-bezier-decasteljau-tab-tools-full-after.png`, `s360-bezier-decasteljau-tab-tools-full-after.png` |
| 9 | Done. The Odčitki card drops its repeated heading; Orodja's Uredi/Prikaz/Shrani is a segmented control in a rounded track. | `s390-curve-geometry-curvature-tab-readouts.png`, `s360-analysis-taylor-tab-tools-full.png` | same names with `-after` |
| 10 | Done. Switches lose their boxes: a hairline list, 48 px rows, one rule at each end of a run. | `s390-curve-geometry-curvature-tab-params-full.png` | `s390-curve-geometry-curvature-tab-params-full-after.png` |
| 11 | Done. Where a group has a swatch column, the formula row and notes align with the labels. Long values already wrap in the shipped build. | `s360-analysis-taylor-tab-readouts-full.png` | `s360-analysis-taylor-tab-readouts-full-after.png`, `s390-analysis-taylor-tab-readouts-full-after.png` |
| 12 | Done. The back control is a 44 px chevron button named "Demonstracije" (visually hidden text and `title`); the title takes the bar, left aligned, with a `title` for the full text. | `s390-curve-geometry-curvature-rest.png` | `s390-curve-geometry-curvature-rest-after.png` |
| 13 | Done. Sections (lesson actions, view and switch, language) with a rule, a quiet "Jezik" label, 44 px rows. | `s360-analysis-taylor-menu.png` | `lesson-390-menu-after.png`, `s360-analysis-taylor-menu-after.png` |
| 14 | Done in round 3 (owner, 2026-11-30: phone only): `GuidedLesson` puts the summary after the step heading in the DOM when a presenter registers a controller (the phone); the desktop order is unchanged (`notes/polish-3/visual/taylor.png`). Round 1 had skipped it: The lead paragraph is the lesson summary, rendered before the frame heading by the shared `GuidedLesson`; a phone CSS reorder would break the reading order. Report to the lesson owner. | `s360-analysis-taylor-L0.png` | none |

Not in this round: 3, 8, 15 and the English fragment in the formula block.

Desktop: `after.cjs desktop` (1440x900 Taylor, exploring and lesson) found 133 stylesheet rules naming `phone-` or
`is-phone` and none matched an element (`desktop-taylor-after.png`, `desktop-taylor-lesson-after.png`). No "before"
build was kept; the guarantee is the selector scoping and `git diff` touching only `src/workspace/phone/**`.
