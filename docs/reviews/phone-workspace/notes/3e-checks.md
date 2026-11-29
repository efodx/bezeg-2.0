# Slice 3e checks

Scripts: `3e-check.cjs` (sizes, keyboard, English walk; 168 assertions, output `3e-checks-browser.txt`) and `3e-check2.cjs` (playback, stored sheet, picker focus, locked row, count entry, nav colours; output `3e-checks-browser2.txt`). Both ran against `just preview 4495` on the final build, Playwright Chromium with touch emulation (keyboard cases without touch). Shots in `shots/3e/`.

## Commands (final tree)

- `just unit src/workspace/phone src/learning`: passed (before the tab strip and nav CSS edits); `just unit src/workspace/phone src/learning/chapter` after them: passed.
- `just typecheck`, `just lint src/workspace src/learning` (and `docs/reviews/phone-workspace`), `just build`, `just check-localization`: passed.
- New unit assertions were written together with the code; the red run before the code was not observed.

## Observed browser results

- Keyboard (390x844 and 640x400, exploring and lesson, both routes): Tab order topbar, board, handle (portrait only), tabs, panel, nav; every stop visible, with a focus indicator and not under the nav row; Enter opens the menu, Escape returns focus; arrows move tabs; the handle changes height with ArrowUp; Enter on Naprej and Space on Nazaj navigate.
- 320x640, 360x740 and 320x640 with 200 % root text, 844x390, 640x400: no document or panel horizontal overflow, nothing clipped, Nazaj and Naprej inside the window and of equal width. Smallest board 360x200 and 320x200 (at 200 % text), so the 200 px floor holds exactly.
- First 200 % shot showed defects the numbers had missed: tab labels overlapping and "Napr/ej" broken. Fixed (tab row scrolls sideways and keeps the chosen tab in view; nav button font follows `min(1rem, 6vw)`, counter shrinks), then re-measured: the harness now also fails a wrapped nav button and overlapping tabs.
- English at 360x740, both lessons, every frame: nothing clipped, equal width Back/Next, no Slovenian letters in the phone chrome.
- De Casteljau on the real graph: Play moves t, Pause holds, Reset returns to 0, a touch on the track stops playback and the button shows paused.
- Stored sheet view (Orodja tab at full height) restored after reload; the picker from the menu opens and closing it returns focus to the menu button.
- Locked row: uniform convergence with x = 1 pins r; the row shows "Zaklenjeno v tem koraku razlage." and the slider points at it.
- Count typed entry on Taylor n: Enter commits, focus returns to the value, 99 is refused with "Vnesi celo stevilo med 0 in 10." and the field stays open.
- Console errors: 0 in every case.

## Frames that ask for a change without declaring it

- Taylor step 1, parts 4 and 5 (the retained exploration frames, built in `src/learning/chapter/guidedExamples.ts`): the prompt asks to change the centre, `x` and `n`; they declared nothing. Now `uses: taylor-center, taylor-x, taylor-degree` through a small per-lesson table.
- De Casteljau step 6, part 3: compares the end points at `t=1/4` and `t=3/4` without declaring `decasteljau-t`. Added.
- Other frames of both lessons declare what they ask for or ask for no change.

## Not verified

- Real phone, real browser text-size setting and real 200 % browser zoom: emulated with CSS and viewport size only. The presenter measures the root font size on resize, so a text-size change while the page is open without a resize is not picked up.
- Taylor step 1 part 5 in the browser: the unit tests and the lesson suite pass, but the frame's rows in Razlaga were not looked at in a screenshot.
- Tab strip scrolling by touch swipe was not exercised; keyboard and tap reach every tab.
