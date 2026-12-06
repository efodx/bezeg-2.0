# Bezeg browser smoke checklist

Use the [smoke-tester](../.agents/skills/smoke-tester/SKILL.md) and [developer commands](commands.md). Choose checks for the affected routes, controls, lessons and rendering. Run the broader baseline for a shared app shell, workspace or lesson runtime change.

## Setup

Confirm preview owner, revision, dirty state and whether it is development or production. Resolve routes from [the catalog](../src/demonstrations.ts) and use the provided origin under `/bezeg-2.0/`. Isolate browser storage or use a unique temporary Preset and clean it up.

## Baseline

- Enter via the catalog. Open polynomial Bézier, rational Bézier, spline and PH. Drag a point, adjust De Casteljau's puck and a rational weight, and use the PH generating-point editor.
- Navigate away and back twice. Verify boards, controls and auxiliary views retain the expected lifecycle.
- Switch Slovenian/English while editing. Verify translated controls and preserved points, selection and board.
- Save, change and reopen a temporary Preset. Check matching geometry.
- Enter a guided example with edited geometry. Exercise graph actions and navigation, then verify the return or exit restores the expected scene, reading position and focus.
- At a narrow viewport, check touch reachability, keyboard focus and operation, and absence of horizontal overflow. For classroom workflows, verify free exploration in Presentation.

## Change-specific additions

| Change | Check |
| --- | --- |
| Catalog | Combine search and topics, clear zero results, refresh filters and verify Back/Forward, breadcrumbs, restored scroll and focus. |
| Picker | Preserve graph identity, drafts and view on cancel/current selection, pause playback, test focus containment and isolation, dispose on deliberate navigation. |
| Persistence or export | Round-trip, cancel or reject an invalid file, inspect actual downloaded figures. |
| Motion | Interrupt playback, sweep, view glide or lesson animation with drag, typed entry, Escape, Reset and lesson navigation as applicable. Verify the learner's value wins and remains, with no flicker or errors. Use the dev server to catch untagged writes and supplement with `just fuzz`. |
| Hosting | Load production assets, direct routes, refresh and unknown routes, including relevant query/hash data. Check hosted behavior after deploy. |

## Evidence and limits

Report each chosen check as passed, failed, blocked or skipped, with observed behavior, viewport, revision, reproduction steps and cleanup. Keep mathematical and automated acceptance evidence alongside browser results.
