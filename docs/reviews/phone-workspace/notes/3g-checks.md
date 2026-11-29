# Slice 3g checks (phone closeout)

Commits: 8d9ebabef (CSS), a3f9b20ea (companion label), 8b7cbbf40 (fuzzer flag, two scripts); docs in a later commit.

## CSS removed or narrowed

Reasoning: inside `(max-width: 700px), (max-height: 500px)` a workspace outside Presentation is `.is-phone-presenter` (phone.css hides everything but the board stage), so a rule whose selector reaches `.demonstration-workspace` without `.is-presenting` at that width is dead. Presentation at a narrow window (entered on a desktop window, then resized) still uses the desktop presenter, so the `.is-presenting` selectors stay.

Removed or narrowed (5 blocks, 4 stylesheets):

1. `DemonstrationWorkspace.css`, `@media (max-width: 700px)`: selector `.demonstration-workspace, .is-presenting` narrowed to `.is-presenting`; `.workspace-graph #jgbox, .is-presenting .workspace-graph #jgbox` narrowed to the second. The other rules in the block (heading, actions, hidden `.workspace-learning` and gesture hint) are kept for Presentation.
2. `DemonstrationWorkspaceIdentity.css`, `@media (max-width: 700px)`: the same two narrowings, comment rewritten.
3. `WorkspaceControls.css`, `@media(max-width:700px) { .workspace-inspector .inspector-heading ... }`: removed whole; `.inspector-heading` is rendered by no component (not only dead on phones). Also `.inspector-heading button` dropped from the coarse/narrow 44 px list.
4. `GuidedLessonLayout.css`, `@media (max-width: 700px)`: the non-presenting selectors (`.demonstration-workspace.lesson-open...` without `.is-presenting`) removed from the one-column grid rules, the `overflow-anchor` rule and the `grid-area: lesson` rule; the presenting selectors are kept verbatim.
5. Nothing else found: `GuidedLesson.css` narrow rules also style the lesson portalled into the phone's Razlaga tab (padding, scroll margins) and Presentation, so they stay; `BezierCurveControls.css`, `ControlRow.css`, `Slider.css` and the 44 px rules in `WorkspaceControls.css` serve the phone Orodja tab and stay. No `presenter.css` or `pucks.css` has a phone rule (searched all `@media` with 700/500/520/1000 px in `src/`).

Kept on purpose for Presentation: all `.is-presenting` rules above; the `.lesson-explore ... .workspace-graph { padding-top: 36px }` rule (matches Presentation).

## GuidedLesson narrow-window code

Nothing removed. `ONE_COLUMN_QUERY`/`useOneColumn`, `alignLessonInWindow` and the `matchMedia('(max-width: 700px), (max-height: 520px)')` branches serve Presentation at a narrow window and the 501 to 520 px tall band (desktop presenter, outside the phone boundary); `alignLessonInWindow` is already a no-op under the phone presenter (`presenterOwnsLayout`). Only the comment was updated.

## Leftovers

- `companion.label` dropped (type, `DecasteljauAnimationControls`, `EpicycleGraph`); nothing read it.
- `docs/specs/mobile-graph-playback.md` companion note marked superseded.
- `--skip-entry-escape` removed from `scripts/fuzz/fuzz.cjs` and its README (the 3f3 and state notes keep the historical mention).
- `scripts/controls-sweep/fresh-visit.cjs` (the "fresh-visit" script) lost its `[data-playback-slot]` reads; `scripts/inventory/inventory.cjs` lost the `useGraphAdjacentPlayback|PlaybackSlot` regex terms. Note: fresh-visit.cjs still queries `#workspace-inspector`, which no longer exists, so it is stale for other reasons (not changed).

## Docs

`docs/current-architecture.md` (new "Phone presenter" section and the inspector sentence), `docs/capabilities.md`, `docs/controls.md`, `docs/specs/phone-graph-workspace.md` (status), `docs/tasks/ux-picks-app-wide/09-phone-presenter.md` (slice commits) and `10-closeout.md` (slice F done).

## Screenshots

`shots/3g/{before,after}-{phone,desk}-{explore,lesson}/` (360x740 and 1440x900, `bezier/decasteljau` and `?learn=1`). Phone before and after are byte-identical; desktop differ in bytes but looked identical by eye (rendering noise).

## Check results

See the sections below.

- `just check-changed`: passed in 3120 s (full selection because a shared stylesheet changed; waited about 320 s for a test slot). Warnings: it flagged `.workspace-inspector`, `.md` and `data-playing` as removed classes still referenced by tests; those are heuristic hits (the classes still exist in `ToolsBody` and elsewhere; only an `.inspector-heading` selector chain was deleted, and `data-playing` belongs to an earlier slice), and the specs that touch them passed below.
- `just lint`: passed. `just build`: passed (three times, before and after the CSS change).
- `just smoke-built` of `lesson-graph-access`, `phone-playback`, `demonstration-motion`, `curve-ownership`, `rendered-appearance`: 65 passed, 102 skipped (skips are the suites' own: other projects or viewports), 0 failed.
- `just smoke-lesson taylor ear-clipping`: 4 passed (sl desktop walk and en 390x844 walk for each).
- New `tests/presentation-narrow.smoke.spec.cjs` (1 passed): enter Presentation at 1280x800 on De Casteljau with `?learn=1`, narrow to 390x844; the workspace stays `is-presenting`, no phone sheet, board and exit visible, lesson Next reachable and advances; Exit then shows the phone presenter.
- Not run: the whole `guided-lessons` spec (only two lessons), real phone, Presentation at 501 to 520 px height, non-Chromium browsers.
