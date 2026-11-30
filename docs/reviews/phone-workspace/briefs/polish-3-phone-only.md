# Brief: phone-only slider fill and lesson lead order (handoff-v13)

Role: bezeg-worker, Sonnet medium. You may edit the files named below. Do not commit or push. Never use `git stash`.

## Owner decision (2026-11-30)

The owner chose "phone only" for both remaining polish items in `docs/reviews/phone-workspace/polish/critique.md` (items 7 and 14; what round 1 did is in `polish/applied.md`, rows 7 and 14). The desktop must look and read exactly as before: no visual, DOM-order or behaviour change outside the phone presenter (`src/workspace/phone/`, boundary in `phoneBoundary.ts`).

## A. Slider fill on the phone (fix 7, the remaining part)

Inside the phone sheet, the shared `Slider` (Orodja, for example "Hitrost animacije" on `/bezeg-2.0/bezier/decasteljau`) should show a green fill left of the thumb, like the Parametri rows (`src/workspace/phone/params/phoneParams.css`). A native range input cannot do this in CSS alone. Allowed: `Slider.tsx` (find it with search) may expose the value's position as a CSS custom property on its own element (for example `--slider-fill: 37%`), kept up to date on every value change, including during a drag. Only phone-scoped CSS (`src/workspace/phone/phone.css`) may consume it. No stylesheet outside the phone may reference it. Read `docs/controls.md` for the Slider entry first.

Checks: a unit test that the property follows the value (min gives 0%, max gives 100%, a midpoint between them), with an observed failure before the change. Visual: `just shot --width 390 --height 844 --selector '[data-phone="sheet"]'` of the Orodja tab on De Casteljau, and a desktop `just shot --width 1440 --selector '#board-card-tools'` before and after, which must match (compare the PNGs byte-for-byte or by pixel diff and report).

## B. Lesson lead below the step heading on the phone (fix 14)

On the phone's Razlaga tab, the lesson summary (the muted lead paragraph that the shared `GuidedLesson`, `src/learning/runtime/GuidedLesson.tsx`, renders before the frame heading on the first frame, see `polish/shots` Taylor L0) should come after the bold step heading, in the DOM, not only visually (a CSS `order` swap breaks the reading order and was rejected in round 1). Find how the phone already gets lesson behaviour that differs from the desktop (the `LessonController`, the host's lesson slot, the `presentation` prop), and gate the new order on the phone presenter through the narrowest such channel. If the only way is a new prop or controller field on `GuidedLesson`, add it with a default that keeps today's order.

Checks: a unit test in `src/workspace/phone/PhoneLesson.test.tsx` (it mounts the real Taylor lesson) that the heading precedes the summary on the phone, and a test or assertion that the desktop order is unchanged; observed failure first. `just smoke-lesson analysis-taylor` (or `just smoke --grep taylor` if the build is stale) passes on both desktop and the 390 px walk.

## Common checks

`npx tsc --noEmit --pretty false`, `just lint` on the changed files, `just unit` on `src/workspace/phone`, the Slider's tests and `src/learning/runtime`. A preview of the current build runs at `http://127.0.0.1:4471/bezeg-2.0/` but shows the old code; to see your change, run `just build` and then `just preview 4472` in the background, shoot against 4472, and stop it when done. In Git Bash, prefix `just shot` with `MSYS_NO_PATHCONV=1`.

## Return

At most 250 words: `file:line` changes per part, the channel you chose for B and why, observed failures, check results, and the screenshot paths. Write screenshots and logs to `docs/reviews/phone-workspace/notes/polish-3/`.
