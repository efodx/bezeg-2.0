# Localization

Slovenian is the default, with English available from the header’s Settings dropdown and the first-visit level chooser. Choice is browser-local and persists separately from the learning level and Presets. Language switching preserves board, scene and selection. Exports lock the selected language across the capture.

## Contributor workflow

- Keep `src/localization/sl.ts` and `en.ts` in lockstep. Graph declarations use bilingual `fragments/<family>.ts` registered in `fragments/index.ts`. Keep stable keys and identical placeholders.
- Use `useT()` in components and the module `t` in graph controllers. Call `t('key')` or `t('key', {value0: value})` with exact catalog names. For TS2345, repair the call shape and preserve type checking.
- Store structured messages or `LocalizedError` until display. Keep routes, DTOs, stored keys and user-authored names stable across languages.
- In lesson prose, wrap all symbols and formulas in `\(...\)` or `\[...\]` with doubled backslashes in TS strings. Write decimal commas as `{,}`. Keep `latex`, `calculationLatex` and `resultLatex` undelimited. Run `lessonMathNotation.test.ts` with its checks intact.
- Run the applicable localization tests and `just check-localization` (typecheck and production build). Verify affected browser behavior. [Localization contract](specs/localization.md)

## Choosing new terms

Reuse [approved terminology](localization-terms.md) and existing source wording. For a new term, prefer University of Ljubljana FMF/FRI teaching materials and RUL theses, then textbooks and general sources. When usage varies, choose transparent mathematical wording and gloss it in English on first use. Add the choice to the terminology table and record sources and reasoning in the spec or commit. Apply the [one-shot text policy](specs/new-lesson-families.md#one-shot-lesson-text--owner-decision-2026-10-31) to new lesson families.
