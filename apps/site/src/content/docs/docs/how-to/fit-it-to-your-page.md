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

## Put the rater on your page's colors

The rater draws on white paper with dark ink, or on dark paper with white ink under `theme="dark"`. To sit on your own page, set `--affect-kit-paper` (the rater's paper, and the gaps between a chip's rings) and `--affect-kit-ink` (its ink and the face's strokes) together. They win in both themes, so give them your page's light and dark values. `light-dark()` does both in one:

```css
affect-kit-rater {
  --affect-kit-paper: light-dark(#fffdf8, #15151a);
  --affect-kit-ink: light-dark(#222, #f2f2f2);
}
```

The face has a soft drop shadow. Set `--affect-kit-face-shadow: none` for the bare glyph.

## Ink

The face draws with `currentColor`, so setting `color` on `<affect-kit-face>` recolors it. The result's words use `--affect-kit-ink`.

## Motion

The face eases to each new position and breathes and trembles a little, more as energy rises. Set `animated="false"` and it jumps to each position and holds still. For people whose system asks for reduced motion, the face still eases, faster, and holds still otherwise, whatever `animated` says. It follows a drag either way, because that's how the rater works.

## Use your own button and hint

When your own screen has the button that moves on (Next, Save), hide the rater's **Done** with `hide-submit`. `change` still fires on every edit, so enable your button once `rating.labels.length > 0`, as the rater's own `canFinish` does:

```html
<affect-kit-rater hide-submit chips-hint=""></affect-kit-rater>
```

`chips-hint` is the line above the chips until a word is chosen. An empty string hides it, for an app that writes its own. With `hide-submit` too, the header row goes. To style the hint, use `affect-kit-rater::part(hint)`. The rater fires `reveal` once, when the words first show (the face settled, or the person chose words without the face), so you can change a hint around it.

Each element's page lists all of its attributes and CSS custom properties: [rater](/docs/reference/elements/rater/), [result](/docs/reference/elements/result/), [compare](/docs/reference/elements/compare/), [face](/docs/reference/elements/face/), [pad](/docs/reference/elements/pad/) and [chip](/docs/reference/elements/chip/).
