---
name: Bezeg web shell and homepage
description: The existing cream, green, and elderflower interface for exploring mathematical curves.
colors:
  canvas: "#f7f5e9"
  panel: "#fffdf5"
  preview-panel: "#fffdf6"
  ink: "#19372f"
  ink-secondary: "#526152"
  label: "#647557"
  label-selected: "#526152"
  action: "#244c37"
  action-hover: "#355c3d"
  on-action: "#fff"
  choice-ink: "#29452e"
  choice-selected: "#edf2e7"
  choice-hover: "#f8f9f4"
  rule: "#d6dccb"
  ochre: "#b88a43"
  lesson-ink: "#885512"
  focus: "#456db0"
  header-focus: "#577cc3"
rounded:
  action: "8px"
  choice: "10px"
  preview: "16px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.action}"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
  choice-selected:
    backgroundColor: "{colors.choice-selected}"
    textColor: "{colors.choice-ink}"
    rounded: "{rounded.choice}"
---

# Bezeg design system: existing web shell and homepage

<!-- impeccable:design-map -->
Name: Bezeg web shell and homepage
Colors: primary: action #244c37; secondary: ochre #b88a43; tertiary: focus #456db0; neutral: canvas #f7f5e9; primary: action-hover #355c3d; secondary: lesson-ink #885512 (+11 more in the sidecar)
Radius: action 8px, choice 10px, preview 16px

## Typography

Use self-hosted Literata for titles and the system sans stack for controls, labels, and running copy. The four title roles and their scale are defined in `src/shellTokens.css`; see `.impeccable/design-full.md` for detailed usage.

Don't:
- Do not introduce marketing claims, replacement artwork, further typography changes, dark mode, or new carousel behavior through this document.
Map: src/shellTokens.css
Map: docs/specs/homepage-preview-spacing.md
Map: docs/adr/0063-cards-on-the-board.md
Map: docs/specs/homepage-visual-flair.md
Map: docs/specs/botanical-studio-refinement.md
Map: docs/specs/annotated-ui-follow-up.md
Map: docs/specs/lesson-panel-visual-refinement.md
Map: docs/specs/learn-navigation-redesign.md
Full: .impeccable/design-full.md (read a section when you need its detail)
