# 0006: Our own CSS with design tokens, no component library

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The client needs one look on every page, a light and a dark theme, and
controls that work with a keyboard and a screen reader. It is also a project
to learn from, so it should show how a web page works underneath.

## Decision

- Plain CSS. Each component has its own file, and Angular limits those rules
  to that component.
- Colours and sizes that several files share are custom properties in
  `client/src/styles.css`. `light-dark()` holds both versions of a colour in
  one line.
- The page follows the theme of the device. People can pick a fixed one, and
  the browser remembers it in `localStorage`.
- Native elements first, such as radio buttons for the theme. They bring
  keyboard and screen reader support along.
- The font, Atkinson Hyperlegible Next, comes from an npm package and is
  served with the app. No visitor's address goes to a font service.

## Options considered

| Option | For | Against |
|---|---|---|
| **Own CSS with tokens** (chosen) | A look of its own; only CSS to learn; little to download | We design and test every control ourselves |
| Angular Material | Ready-made and tested controls from the Angular team | Looks like Google's products unless much is overridden; more to download |
| Tailwind CSS | Fast once you know it; consistent sizes | A second vocabulary while still learning CSS; long class lists in templates |

## Consequences

- The colours need a browser from May 2024 or later. An older one shows the
  app in black on white.
- Red and green are no brand colours: charts will need them for falling and
  rising prices.
- For a complex control, such as a search box with suggestions, look at
  [Angular Aria](https://angular.dev/guide/aria/overview) first. It brings the
  keyboard and screen reader behaviour, but no look.
