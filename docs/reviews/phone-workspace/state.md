# Phone workspace state (task 09)

Handler: phone prototypes side session, started 2026-11-29 by board workspace handler 16. Board workspace stream: "Board workspace handler 17".

## Status (2026-11-30)

Task 09 step 3 is complete on master. The spec is `docs/specs/phone-graph-workspace.md` (implemented, with known gaps on its status line). On 2026-11-29 the owner chose B, the bottom sheet, and left O2 to O5 to the handler.

- Code lives in `src/workspace/phone/` (presenter, layout function, sheet, tabs, `params/` parameter rows, lesson). The boundary is `phoneBoundary.ts`: `(max-width: 700px), (max-height: 500px)`, except in Presentation. The lesson API is `LessonController` / `registerController` in `src/learning/runtime/GuidedLesson.tsx`; the view reset is `ViewDirector.resetView`.
- Slices on master: 3a 8270f81f8; 3b and 3c 2ad8aa97d; 3d 4ce6f200c; 3e ad7cbe69e; 3f (default, playback slot removed, phone checks restored, `just fuzz --phone`) 7af63d867, where CI passed and the site deployed; 3g (dead phone CSS, also task 10 slice F; leftovers; docs; a Presentation-narrow smoke spec) is in this commit's publish batch.
- Architecture: "Phone presenter" section in `docs/current-architecture.md`; also `capabilities.md` and `controls.md`.

## Open

1. **Real phone check:** not done. Emulated Chrome drops the first tap after a touch drag; confirm on a device. The owner has the live link.
2. **Fuzzer findings for the master-review session (its fix B):** on complex-multiplication, `complex-w-argument` drifts when the modulus changes; on counting, `counting-n` follows `counting-k` (designed coupling, which the fuzzer doesn't model); on linear-program, `lp-sweep` moves after a refused entry. De Casteljau seed 8 failed I5 once and wasn't reproducible.
3. **When the master-review slice 1 lands** (`docs/specs/parameter-semantics-and-sweep-fixes.md`): switch `src/workspace/phone/params/PhoneParameterList.tsx` to `stepRange(value, p, ±1, 'step'|'big')` and `entryDecimalsOf(p)`, and honour `sweep === false`. When its slice 3 lands, render `StatusBody` (`src/workspace/cards/`) at the top of Razlaga in a lesson and of Parametri while exploring. That session will message when each lands.
4. Smaller gaps: the lock text reads "v tem koraku razlage" while exploring (the same wording as on the desktop); "Bližnjice" doesn't exist; `scripts/controls-sweep/fresh-visit.cjs` queries the removed `#workspace-inspector`; the fuzzer has no Play/Pause action; non-Chromium browsers are untested.

## Housekeeping

- Worktrees: `.claude/worktrees/phone-workspace` (branch `phone-workspace`) and `.claude/worktrees/phone-proto` (local prototype branch, never pushed; remove once nobody needs the prototypes). Both have node_modules junctions: unlink them with PowerShell before removing.
- Prototype dev server on tailnet port 4490: stopped at closeout, and `tailscale serve --http=4490 off`.
