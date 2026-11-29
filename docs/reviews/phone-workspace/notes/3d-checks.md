# 3d checks (phone lesson)

Scripts: `3d-check.cjs` (walk), `3d-check2.cjs` (touch edits, Povrni, reset view, English). Raw output: `3d-checks-walk.txt`, `3d-checks-touch.txt`. Run against `just preview 4494`, touch-emulated Chromium.

## Walk (Naprej to the last frame, Nazaj back), 360x740 and 390x844, Taylor and De Casteljau
Every combination: Nazaj returns to the first frame; `window.scrollY/X` 0 at every press; board rect constant; sheet height `half` throughout; no console errors.
View marks are not exposed to the page, so "every mark inside the board" is checked as: every visible JSXGraph point (size >= 2) inside the board's bounding box, at every frame; none outside.
Body lines below the heading at rest, Razlaga at half height: Taylor 13 (360x740) and 15 (390x844); De Casteljau 9 and 12. Acceptance 3 (>= 4) holds.

## Touch (360x740)
- A touch drag of a used parameter row (taylor-center, decasteljau-t) changes the value; Povrni appears; Povrni restores it and goes away.
- A touch drag of a board point (Taylor, De Casteljau) moves it; Povrni appears and restores it.
- A tap on the board keeps the sheet at half; no pan/zoom arrows during the lesson.
- Observation: the first tap after any touch drag on a slider or point yields pointerdown/up but no click (for any control, e.g. a tab as well); the second tap works. Seen in emulated touch; not investigated further, not specific to Povrni. The check taps twice.
- Ponastavi pogled after a pan and a pinch restores the exact starting view, exploring and in a lesson frame (the first run snapped to the unfitted declared box; fixed by keeping the scene's axis-unit flag in the director).
- English: language switch in the menu works during a lesson (not locked); Taylor walked to "Finish", the closing card shows one Finish button, which leaves to the chapter route. No console errors.

## Bug found and fixed during the checks
Povrni scrolled out of view when the panel was scrolled to the rows; it is now sticky at the top of the panel.

## Unit
New `PhoneLesson.test.tsx` 8 tests pass; the unit file stalled before because the test's own `registerFrameDeclaration` callback was unstable (a render loop; its worker had to be left spinning, see the report). `just typecheck`, `just lint src/workspace src/graphs/base src/learning` and `just build` pass.
