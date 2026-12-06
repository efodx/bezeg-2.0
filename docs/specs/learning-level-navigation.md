# Learning level navigation

Confirmed with the owner on 2026-12-06. Bezeg serves learners at school foundations, secondary school, and university levels. Each level gives learners an appropriate starting point and a route to shared material they need to review. See [the decision to share chapters and Demonstrations](../adr/0068-learning-levels-share-content.md).

## Acceptance criteria

- On the first visit to Home, Learn, or the Demonstrations catalog, a learner without a saved choice sees the level chooser. The choices use full names and describe what the learner can start with. The chooser also offers language selection before the learner picks a level. Choosing a level opens that level's home page and saves the choice in the browser.
- Home, Learn, and the Demonstrations catalog use the active level. The shared wordmark shows its abbreviation in smaller type as part of the name lockup. In Slovenian, use **SŠ** for secondary school and **UNI** for university. The whole wordmark links to the active level's home page.
- A labeled **Settings** dropdown in the shared header shows **Learning level** and **Language** with their current values. Learning level reopens the first-visit chooser and identifies the current level. Choosing a different level updates the saved choice and opens its home page. Changing the language preserves the active level. Settings and both choices are reachable with touch and keyboard at supported viewport widths.
- Direct links to a chapter, section, Demonstration, or Guided example open the destination immediately, including for a learner without a saved choice. The learner can choose a level when they enter a browsing page. Direct links and cross-level refreshers preserve any existing choice.
- Learners can browse **All topics** without changing levels. A refresher opened from a learning path provides a route back to that path. Guided examples still return to their owning chapter section. Existing chapter, section, and Demonstration URLs continue to resolve.

## Curriculum scope

The secondary-school area serves secondary students broadly, with matura revision as its first complete learning path. The exact school-foundations coverage and the other launch paths require a content review. Each level can reference the same chapter sections and Demonstrations.

## Routes and preferences

- The saved level controls the starting content on `/bezeg-2.0`, `/bezeg-2.0/learn`, and `/bezeg-2.0/demonstrations`. The wordmark and level chooser use the same Home route. Settings and the phone workspace’s More menu provide access to the chooser.
- Learn’s full library is available at `/bezeg-2.0/learn?topics=all`. With an active level, existing Learn index links with chapter anchors also open the full library and scroll to that chapter. The Demonstrations catalog keeps global search and its existing topic filters alongside level-specific suggestions.
- `/bezeg-2.0/learn?path=matura` gives an ordered revision path through topics already covered in Bezeg. The path links to shared chapter sections and labels a function-rules refresher. A path marker carries the return route through chapter reading and Guided example return.

## Acceptance evidence

Verified on 2026-12-06 against production builds of the working-tree implementation based on `c2d0a9dc0`. The broad Chromium baseline passed 208 checks across Home, the catalog, chapters, Guided examples, the Pages redirect, and workspace workflows. After correcting Settings panel clipping, the rebuilt app passed all seven [navigation checks](../../tests/learning-level-navigation.smoke.spec.cjs) and nine related language, graph editing and preview checks. These exercised first visits, preference persistence, direct links without a level, All topics, and exact section URL and focus restoration through a Matura Guided example.

Visual inspection covered the chooser, Settings, Learn, catalog and Matura at 310 px, the phone More menu at 360 px, and Settings and Matura at 1280 px. Chromium exercised keyboard and emulated touch, and verified the foundations and university start links and wordmark return. The chapter crawler listed 37 chapters from the full library. Physical-device testing and curriculum review for the provisional foundations and university starts remain outside this acceptance.

All seven navigation checks passed in both hosted Chromium attempts on `cf5c917f3`. The separate [narrow Presentation check](../../tests/presentation-narrow.smoke.spec.cjs) now allows fractional-pixel rounding at the viewport edge. It still checks that Next advances the lesson, the graph fits at 390 px, and exiting Presentation opens the phone workspace.
