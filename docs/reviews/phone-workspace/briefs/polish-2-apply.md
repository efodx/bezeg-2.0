# Brief: phone workspace polish (impeccable), round 1 apply (handoff-v13)

**Role:** `bezeg-worker`, edit permission in `C:\Users\1337Hacker\Desktop\bezeg-2.0\.claude\worktrees\phone-workspace` (branch `phone-workspace`). Owned paths: `src/workspace/phone/**` and phone-scoped CSS rules. Shared stylesheets may gain rules **only under the phone presenter's root selector** (find it in `PhonePresenter.tsx`/`phone.css`), so the desktop at ≥ 701 px is byte-for-byte unchanged in behaviour and look. No graph classes, lesson content or catalog copy changes (except new keys for new aria labels, sl and en together). Commit explicit paths in logical commits. Never push. Stop servers you start.

**Goal.** Apply the handler-selected fixes from the critique `docs/reviews/phone-workspace/polish/critique.md` (read the whole "Ranked fixes" section and its screenshots in `polish/shots/`). This is a **refinement**: keep the elderflower identity (cream, dark green, existing fonts and tokens), Operate mode for exploring, Read for Razlaga.

**Skill.** Read `C:\Users\1337Hacker\.claude\skills\impeccable\SKILL.md`, then `reference/polish.md`, then **`reference/craft-floor.md` immediately before your first edit**. Run the context step once: `sh C:/Users/1337Hacker/.claude/skills/impeccable/scripts/impeccable context --target src/workspace/phone/PhonePresenter.tsx` (fallback `impeccable.cmd`; if both fail, say so and read `PRODUCT.md`/`DESIGN.md`).

**Spec constraints (do not break):** `docs/specs/phone-graph-workspace.md`: board shares (≥ 50 % exploring, ≥ 40 % lesson at rest, ≥ 30 % full), 44 px targets, nothing over the board catching taps, Naprej/Nazaj never move the board or scroll, sheet is a region not a modal, reduced motion jumps, one-row top bar. `src/workspace/phone/phoneLayout.ts` heights may change only if the unit tests still pass unchanged.

## Fixes to apply (critique numbering)

1. Sticky hover/active tint after tap: hover styles only under `@media (hover: hover)`; touch gets a brief `:active` only.
2. Sheet handle and ▴/▾: handle bar visible (≥ 3:1 against the sheet), arrows legible at a glance, the disabled arrow hidden or clearly inert (keep `aria-disabled` and focusability rules from 3b).
4. Closing card: one primary only. "Nadaljuj v poglavju" (when present) primary, "Končaj" secondary; Nazaj available if the desktop lesson allows going back from the closing card (check `GuidedLesson.tsx`; do not change desktop).
5. Povrni: an inline, clearly labelled action that does not hide prose (e.g. in the frame heading row or as a compact chip), still ≥ 44 px target, still `data-phone="restore"`.
6. Step counter: larger and easier to read (size, weight, layout), **same words**; do not change the catalog text.
7. Orodja sliders and headings: inside the phone sheet, Orodja range controls and section headings match the Parametri row look and the dark-green heading colour (phone-scoped CSS; desktop untouched).
9. Doubled tab rows and repeated headings: no heading that repeats the tab's own name; nested tab sets inside a tab visually subordinate to the sheet tabs.
10. Switch/segmented rows: group adjacent toggles in one list surface instead of separate boxes.
11. Readout rows: one alignment column for labels with and without swatches.
12. Title truncation: the back control becomes a compact icon button (‹) with an accessible name ("Demonstracije" / "Demonstrations"), giving the title the width; long titles still ellipsize with the full title available (title attribute or aria).
13. "⋯" menu: clear grouping (lesson actions / view / language), comfortable 44 px rows, a visible separator.
14. Lesson heading order: on a frame with a lead paragraph and a step heading, the heading comes first, phone-scoped (check how `LessonCardBody` renders; if the order is data-driven and shared with desktop, report instead of changing).

Not in this round (report only, do not fix): 3 De Boor board text, 8 nudge-row label, 15 board label collisions, the English fragment in a formula block.

## Checks

- `just unit src/workspace/phone` (and `src/workspace/phone/phoneLayout.test.ts` unchanged and green); `just typecheck`; `just lint src/workspace/phone`; `just build`.
- Smoke against the build: `phone-playback`, `lesson-graph-access`, `guided-lessons` phone rows (`just smoke-lesson taylor decasteljau`), `presentation-narrow`, `demonstration-motion`, `count-setter`.
- Desktop unchanged: screenshots at 1440×900 of Taylor exploring and in a lesson before and after; compare (pixel diff or careful look) and report.
- Phone after: re-shoot the critique's screenshots for each fixed item (same names with `-after`) in `polish/shots/`; look at every one; write `polish/applied.md` with item → result → before/after paths.

## Return

≤300 words: per item done / partly / skipped with reason, commit hashes, check results, desktop comparison result, gaps. No trailing whitespace; `just lint docs/reviews/phone-workspace` on any script. Handoff note if out of budget: `polish/handoff.md`.

Commit attribution lines:

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01UfEZWMv7fpAaCBLBHd3Wkc
