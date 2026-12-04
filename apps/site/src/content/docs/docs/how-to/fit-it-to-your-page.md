---
title: Fit it to your page
description: Size, theme and color the elements to suit the page they're on.
sidebar:
  order: 4
---

Each element brings its own styles, so it looks right with no CSS of yours. These are the ways to change that look.

## Dark pages

Set `theme` on any element: `light` (the default) for dark ink on a light page, `dark` for light ink on a dark page, or `auto` to follow the person's system setting.

```html
<affect-kit-rater theme="auto"></affect-kit-rater>
```

## Color

`color-mode` chooses where the feeling's color goes:

- `background`: the element's surface takes the color of where the face is.
- `words`: the surface stays plain, and each word takes its own color.
- Leave it off for no color at all.

`theme` and `color-mode` don't affect each other, so any pair works.

## Size

Set the base font size with `--affect-kit-font-size`. Every size inside an element is measured from it, so this one value scales the whole element:

```css
affect-kit-rater { --affect-kit-font-size: 0.875rem; }
```

The rater, result and compare stop growing at a maximum width. Change it with `--affect-kit-rater-max-width`, `--affect-kit-result-max-width` or `--affect-kit-compare-max-width`.

The face is 120 × 120 pixels unless you size it, and its drawing fills whatever box you give it:

```css
affect-kit-face { width: 80px; height: 80px; }
```

## Ink

The face draws with `currentColor`, so setting `color` on `<affect-kit-face>` recolors it. The result's words use `--affect-kit-ink`.

## Motion

The face breathes and trembles a little, more as energy rises. Set `animated="false"` to keep it still. People whose system asks for reduced motion always get a still face, whatever `animated` says; the rater's face still follows a drag, because that's how the rater works.

Each element's page lists all of its attributes and CSS custom properties: [rater](/docs/reference/elements/rater/), [result](/docs/reference/elements/result/), [compare](/docs/reference/elements/compare/), [face](/docs/reference/elements/face/).
