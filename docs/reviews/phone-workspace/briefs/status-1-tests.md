# Brief: tests for StatusBody in the phone sheet (handoff-v13)

Role: bezeg-worker, Sonnet medium. You may edit only the test files named below; do not change app code. If app code looks wrong, report it instead.

## Goal

The handler wired the graph's outcome status lines (`StatusBody`, `src/workspace/cards/StatusBody.tsx`) into the phone sheet (uncommitted diff in this worktree; read it with `git diff`). Source: `docs/specs/parameter-semantics-and-sweep-fixes.md`, section C2 and C3.

Behaviour to pin down:

1. While exploring (no lesson), the lines render once, at the top of the Parametri tab panel, inside `[data-phone="status"]`.
2. In a lesson, they render at the top of the Razlaga panel (`[data-phone="status"]` inside `.phone-lesson`), and not in Parametri; when the lesson is complete they are gone.
3. The Odčitki tab panel never contains `[data-card-status]` on the phone (all tab panels stay mounted, so a second copy would be a second live region).
4. Only outcome lines (tone `warning` or `success`) show; with none, `[data-phone="status"]` is absent.
5. The desktop readouts card still gets the lines: `buildCardSpecs` without the new option still passes status (a short assertion is enough).

## Owned paths

- New `src/workspace/phone/PhoneStatus.test.tsx` (jsdom unit test). Reuse the harness of `src/workspace/phone/PhoneLesson.test.tsx` (real graph via `mountGraph`, `installBoardShims`) and of `src/workspace/phone/params/PhoneParameterList.test.tsx` for the exploring case. Pick a real graph whose state you can drive to a `warning` and a `success` outcome line; search `tone: 'warning'` under `src/graphs` (for example the Coons patch graph moves a corner off its linked curve; the mean-value graph has statuses). If driving a real graph is impractical, a small fake `PresentedGraph` whose `getDeclaration()` returns `status` lines is acceptable for items 1, 3 and 4.
- `tests/guided-lessons.smoke.spec.cjs`, only the Coons row (around line 2477-2505): C3 wants the mismatch warning visible at step 6 on the phone as well. The row reads `#board-card-readouts [data-status-line]`, which exists only on the desktop. Make the locator also match the phone's `[data-phone="status"] [data-status-line]` (one comma-joined locator, as `nextButton` does in `tests/lesson-smoke-helpers.cjs`), and check how the rows run at phone size (search `390` and `phone` in that file); if no phone run covers this row, add one focused phone test for the Coons lesson that walks to step 6 and asserts the same ids and texts.

## Checks

- Each new unit assertion must fail without the change: temporarily revert the relevant hunk (`git stash` is forbidden; copy the file aside or edit and restore by hand), observe the failure, restore, and record it.
- `just unit src/workspace/phone src/workspace/presenter` passes. `npx tsc --noEmit --pretty false` clean. `just lint src/workspace/phone tests/guided-lessons.smoke.spec.cjs` clean.
- Smoke: `just smoke-lesson patch-coons` (it uses the existing build; run `just smoke --grep coons` instead if the build is stale, see `docs/commands.md`). Report the phone and desktop results.

## Return

At most 250 words: files changed with `file:line`, the observed pre-change failures, check results. Put long logs in `docs/reviews/phone-workspace/notes/status-tests.log`. Do not commit.
