# Learning level navigation

Confirmed with the owner on 2026-12-06. Bezeg serves learners at school foundations, secondary school, and university levels. Each level gives learners an appropriate starting point and a route to shared material they need to review. See [the decision to share chapters and Demonstrations](../adr/0068-learning-levels-share-content.md).

## Acceptance criteria

- On the first visit to Home, Learn, or the Demonstrations catalog, a learner without a saved choice sees the level chooser. The choices use full names and describe what the learner can start with. The chooser also offers language selection before the learner picks a level. Choosing a level opens that level's home page and saves the choice in the browser.
- Home, Learn, and the Demonstrations catalog use the active level. The shared wordmark shows its abbreviation in smaller type as part of the name lockup. In Slovenian, use **SŠ** for secondary school and **UNI** for university. The whole wordmark links to the active level's home page.
- A labeled **Settings** dropdown in the shared header shows **Learning level** and **Language** with their current values. Learning level reopens the first-visit chooser and identifies the current level. Choosing a different level updates the saved choice and opens its home page. Changing the language preserves the active level. Settings and both choices are reachable with touch and keyboard at supported viewport widths.
- Direct links to a chapter, section, Demonstration, or Guided example open the destination immediately, including for a learner without a saved choice. The learner can choose a level when they enter a browsing page. Direct links and cross-level refreshers preserve any existing choice.
- **All topics** shows the chapters curated for the active level. Home’s Demonstrations carousel, the Demonstrations catalog and the graph switch picker use the same level-specific collection. Search, topic choices and result counts reflect that collection. Secondary-school browsing excludes Bernstein polynomials and complex multiplication. Switching levels updates the visible collections.
- A refresher opened from a learning path provides a route back to that path. Guided examples still return to their owning chapter section. Existing chapter, section, and Demonstration URLs continue to resolve even when their content belongs to a different level.

## Curriculum scope

The secondary-school area serves secondary students broadly, with matura revision as its first complete learning path. Its browsing collection follows the supported Matura topics and includes related school geometry and functions. School foundations starts with geometry, and the university collection also includes prerequisite material. The exact school-foundations coverage and the other launch paths require a content review. Levels may share chapters and Demonstrations, and learning paths can link explicitly to selected sections in shared chapters.

## Routes and preferences

- The saved level controls the starting content on `/bezeg-2.0`, `/bezeg-2.0/learn`, and `/bezeg-2.0/demonstrations`. The wordmark and level chooser use the same Home route. Settings and the phone workspace’s More menu provide access to the chooser.
- `/bezeg-2.0/learn?topics=all` lists all chapters for the active level. Existing Learn index links scroll to a chapter when it belongs to that collection. The Demonstrations catalog applies search and topic filters within the level’s collection.
- `/bezeg-2.0/learn?path=matura` gives an ordered revision path through topics already covered in Bezeg. The path links to shared chapter sections and labels a function-rules refresher. A path marker carries the return route through chapter reading and Guided example return.

## Acceptance evidence

Verified on 2026-12-06 against production builds of the working-tree implementation based on `c2d0a9dc0`. The broad Chromium baseline passed 208 checks across Home, the catalog, chapters, Guided examples, the Pages redirect, and workspace workflows. After correcting Settings panel clipping, the rebuilt app passed all seven [navigation checks](../../tests/learning-level-navigation.smoke.spec.cjs) and nine related language, graph editing and preview checks. These exercised first visits, preference persistence, direct links without a level, All topics, and exact section URL and focus restoration through a Matura Guided example.

Visual inspection covered the chooser, Settings, Learn, catalog and Matura at 310 px, the phone More menu at 360 px, and Settings and Matura at 1280 px. Chromium exercised keyboard and emulated touch, and verified the foundations and university start links and wordmark return. The chapter crawler listed 37 chapters from the full library. Physical-device testing and curriculum review for the provisional foundations and university starts remain outside this acceptance.

All seven navigation checks passed in both hosted Chromium attempts on `cf5c917f3`. The separate [narrow Presentation check](../../tests/presentation-narrow.smoke.spec.cjs) now allows fractional-pixel rounding at the viewport edge. It still checks that Next advances the lesson, the graph fits at 390 px, and exiting Presentation opens the phone workspace.

For the scoped browsing follow-up on 2026-12-06, Chromium passed 204 checks on a production build of the changes based on `57c77d088`. The nine navigation checks compared the six secondary Home cards with the filtered catalog, exercised search and topic recovery, switched to university, and opened excluded destinations by direct link. They also checked exact Matura section and focus restoration. The [chapter crawler](../../scripts/lesson-crawl/list-chapters.cjs) visited 37 unique chapters from the union of the three level indexes. Curriculum review and physical-device testing remain open.

Visual inspection covered Home, All topics and the catalog at 310 px and 1280 px. At 310 px the catalog controls fit and Settings restored keyboard focus. A direct graph opened the scoped switch picker with a saved secondary level and the global picker without a saved level.
