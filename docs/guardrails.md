# Product and engineering guardrails

## Product constraints

- Bezeg teaches mathematics through interactive graphs. Keep the graph central, controls clear and the elderflower identity. Prioritize desktop and support essential touch and keyboard use on narrow screens.
- Keep Bezeg static and client-only. Browser-local Presets and file exchange are supported. Slovenian is the default, with English available from the header. Write contributor docs in English. [Static app decision](adr/0001-static-client-only-app.md)

### Independent study and classroom teaching

Chapter sections own guided graph examples. Use one session and instructional surface, restore the chapter's reading position and focus on return, and keep the graph editable at completion. Catalog guidance opens the same experience. Students use the guided experience independently. Teachers use free exploration and Presentation mode with reachable controls, built-in examples or loadable Presets. [Learning contract](specs/chapter-owned-guided-learning.md)

## Release policy — owner decision, 2026-10-24

Available drafts count as released when concrete acceptance criteria are met. Record actual defects and verification gaps. Existing translations are approved. Agents own new wording, with a specific [one-shot policy for new lesson families](specs/new-lesson-families.md#one-shot-lesson-text--owner-decision-2026-10-31). Classroom observations, physical devices, projectors and separate owner translation sign-off are optional. Browser accessibility, keyboard, touch and responsive checks, mathematical correctness and concrete acceptance criteria still apply. Desktop is the performance reference.

## Mathematical behavior

Preserve mathematical meaning in evaluation, drawing and constructions. Compare representative numeric results and edge cases with suitable tolerances. Apply relevant invariants such as endpoint, subdivision and degree-elevation equivalence, spline continuity, and PH or rational properties. Explain visible approximations. Measure representative dragging and slider interactions before choosing optimizations or a renderer. [Performance plan](performance-plan.md)

## Architecture practices

Separate hosting, app shell and mathematics. Keep geometry independently testable. Give boards, listeners and generated objects explicit ownership and disposal. Keep dependency stamps and invalidation correct. Keep control rendering free of board mutations. Evaluate build, renderer and UI migrations independently.

## Breaking changes and data

Document the reason, impact and migration choice for route or Preset breaks. Test representative old data. Validate imported structure and numeric inputs, protect saved Presets and report actionable errors.

## Evidence required for changes

Choose checks per affected behavior using [developer commands](commands.md). For route, control, lesson or rendering changes, use the [browser checklist](smoke-tests.md) and [smoke-tester](../.agents/skills/smoke-tester/SKILL.md). Focus on affected workflows and use the full checklist for shared app shell, workspace or lesson runtime changes. Report failures and coverage gaps. Docs, test-only work and behavior-preserving changes covered by unit tests can skip browser smoke. Hosting checks cover production assets, direct routes, refresh and query/hash preservation. Persistence and export changes cover save/reopen, invalid imports and actual figures.

## Documentation and review

Update the implementation guides when behavior changes. Use [GLOSSARY.md](../GLOSSARY.md) for domain terms and [ADRs](adr/) for consequential decisions with alternatives. Keep planning in the repo and follow the [retention policy](specs/documentation-lifecycle.md) at closeout.
