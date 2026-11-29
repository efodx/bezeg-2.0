# Slice 3f2 checks

Full Chromium smoke run against the production build (just smoke-built, no filter) at commit 82517f1b3 minus the Escape fix build:
627 passed, 102 skipped (phone-playback routes with no playback on the desktop), 3 failed. All three passed on rerun alone or in a
smaller group, so they are load flakes, not phone defects:

- `curve-ownership` "PH child board and model points survive batch scene disposal and restoration": extra tick label ids under load
  (desktop 1280x720); failed in the full run and in a 3-spec run, passed alone.
- `guided-lessons` "root-finding en 390x844 every frame": 60 s timeout under load; passes alone.
- `unified-learning` convexity-hulls: `ERR_NO_BUFFER_SPACE` on page.goto; passed on rerun.

Focused runs after the fixes: guided-lessons `-g "Lesson reading experience|phone"` 30 passed; phone-playback 38 passed (2 De Casteljau,
36 playback routes), 102 skipped; curve-editing-modes, standalone-learning, lesson-graph-access, count-setter passed.
`just typecheck`, `just lint tests src/workspace/phone` and `just unit src/workspace/phone` passed.

Phone defects fixed: the more-menu heading was untypeset TeX; the top bar clipped at 320 px with enlarged text and its more button
overflowed the bar; the Back and Next buttons lost their 48 px height to the workspace `min-height: 34px` rule in landscape; Escape in a value field
committed the typed value.
