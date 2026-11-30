# Brief: phone workspace critique (impeccable), round 1 (handoff-v13)

**Role:** `bezeg-worker`, read-only for app code. You write only under `docs/reviews/phone-workspace/polish/` (findings, shots, scripts). Do not commit; the handler does. Never push. Stop every server you start.

**Goal.** The owner approved the new phone workspace and asked for "a round of improvement using impeccable". This brief is the evaluate half: a design critique of the phone presenter (`src/workspace/phone/**`) as it runs today, so the handler can choose what a polish worker changes. It is a **refinement** of an incumbent identity (elderflower, cream and dark green; see `DESIGN.md`, `PRODUCT.md`), surface mode **Operate** for exploring and **Read** for the lesson's Razlaga tab. Not a redesign.

**Skill.** You cannot invoke skills; read the files. `C:\Users\1337Hacker\.claude\skills\impeccable\SKILL.md` (Setup, Modes, refinement rules), then run its context step from this worktree: `sh C:/Users/1337Hacker/.claude/skills/impeccable/scripts/impeccable context --target src/workspace/phone/PhonePresenter.tsx` (or `impeccable.cmd` if `sh` fails; if both fail, say so and read `PRODUCT.md` and `DESIGN.md` directly). Then follow `reference/critique.md`, and use `reference/adapt.md` and `reference/operate.md` where it points there. Do not load `craft-floor.md` (no edits in this brief).

**Spec constraints the critique must respect** (`docs/specs/phone-graph-workspace.md`): board ≥ 50 % exploring / ≥ 40 % lesson at rest / ≥ 30 % at full sheet; 44 px targets; no element over the board catching taps; Naprej/Nazaj never move the board or scroll; one-row top bar without Presentation; the sheet is a region not a modal; reduced motion jumps. Findings that would break these are out of scope unless you argue the spec is wrong (mark those "spec question").

## What to look at

Build once (`just build`), serve `just preview 4498` in the background, touch-emulated Playwright (`hasTouch`, `isMobile`, Chromium), real interactions, at 360×740, 390×844 and 844×390, light theme and dark theme if the app has one:
- Exploring: `/bezeg-2.0/analysis/taylor`, `/bezeg-2.0/bezier/decasteljau`, plus three other routes of different kinds (a count-heavy one, one with choices/toggles, one with many readouts; pick from the registry), each tab (Parametri, Odčitki, Orodja) and each sheet height, the "⋯" menu open.
- Lesson: `?learn=1` on Taylor and De Casteljau: first frame, a calculation frame with formulas, a frame with used controls in Razlaga, Povrni visible, the closing card; English once.
- Interaction states: dragging a range row (value bubble), typed entry open, a refusal message, a locked row, disabled Nazaj on the first frame, playback running.

Look at every screenshot yourself. Judge hierarchy, spacing rhythm, typography (sizes, weights, math alignment), colour and contrast (WCAG AA for text and controls), affordance clarity (is the handle obviously draggable, are tabs obviously tabs, is the value obviously editable), copy, consistency with the desktop workspace's look, motion, and the felt quality on a phone (thumb reach, density, what feels cramped or empty).

## Return

Write `docs/reviews/phone-workspace/polish/critique.md`: the critique per `critique.md`'s format (scores where it asks), then a **ranked list of concrete fixes** (at most 15), each with: what is wrong (screenshot path), the fix in one or two sentences, files likely touched, effort S/M/L, and whether it touches anything outside `src/workspace/phone/**` (shared CSS, tokens, desktop). Shots in `polish/shots/`. Chat return ≤250 words: the top 8 fixes in one line each, and anything you could not check. No trailing whitespace in the notes; run `just lint docs/reviews/phone-workspace` on any script.
