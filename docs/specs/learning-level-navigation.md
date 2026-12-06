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
