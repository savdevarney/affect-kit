---
title: Draw and run the rater in a native app
description: Draw the face, move it, sort the words and color the screen from affect-kit/core, in React Native or anywhere without a DOM.
sidebar:
  order: 6
---

`affect-kit/core` is everything a rater needs to draw and behave like `<affect-kit-rater>`, as plain data and pure functions. Use it in React Native (with Skia or react-native-svg), on a server, in a web worker, or in any renderer of your own. [The headless core](/docs/explanation/the-headless-core/) explains why it is built this way.

## Import from `affect-kit/core`

Every other entry registers custom elements, and they need a DOM. `affect-kit/core` registers nothing:

```ts
import { createRating, rehydrate, EMOTION_LABELS, type Rating } from 'affect-kit/core';
```

## Draw the face

`faceParams(v, a)` gives the face's eleven numbers (brows, lids, mouth). `facePaths(params)` turns them into SVG path data, and `faceGeometry(params)` into commands a canvas can draw without parsing. Draw the parts in `FACE_PARTS` order, with `FACE_STYLE` (stroke widths and fills, in face units) in your ink, or `faceInk(theme)`. The face's own box is `FACE_BOX`, 170 × 170.

```ts
import { faceParams, facePaths, FACE_PARTS, FACE_STYLE, faceInk } from 'affect-kit/core';

const paths = facePaths(faceParams(0.6, 0.4));
for (const part of FACE_PARTS) {
  const { strokeWidth, fill, lineCap, lineJoin } = FACE_STYLE[part];
  // draw paths[part] in faceInk('light'), stroked at strokeWidth, filled if fill
}
```

For a small face, call `faceTier(sizePx)` to see how much to draw, and `faceStroke(sizePx)` to scale the strokes. `<affect-kit-face>` applies both for its own size. See [`FACE_TIERS`](/docs/reference/api/variables/face_tiers/) for the sizes.

## Move the face

Move the face by elapsed time, so it looks the same at 60 and 120 Hz. Each frame:

1. Ease the numbers with `smoothFaceParams(current, faceParams(v, a), dtMs)`.
2. Add the offsets from `faceMotion(t, v, a, opts)`: the breath, the tremor and the shock. Pass `FACE_MOTION.dragScale` as `motionScale` while a finger is down, and 1 otherwise.
3. Rebuild the paths from the eased numbers. Don't interpolate the path strings; they would morph differently.

When a high-energy word goes up a level, start the shock with `kickShock`, and fade it each frame with `decayShock`. Stop animating when `faceSettled` is true. Under the system's Reduce Motion, pass `reducedMotion: true` to both: the face still eases, faster, and holds still otherwise. [`FACE_MOTION`](/docs/reference/api/variables/face_motion/) holds the constants.

## Turn a touch into a position

`padToFace(x, y)` turns a touch (0 to 1 from the pad's top-left) into a face position. `faceToPad(v, a)` places the dot. `vaColor(v, a)` is the face's own color, and `padColors(v, a, theme, glow)` gives the halo behind the face and the dot under the finger.

## Run the rater's behavior

`raterReducer(state, event)` is the whole behavior of the rater, and the web component runs on it. Your renderer owns the finger and the dwell timer and sends the events:

| Event | Send it |
|---|---|
| `move` | while the finger moves |
| `settle` | on release, or after `RATER_TIMING.dwellMs` of stillness |
| `tap` | when a word is tapped |
| `adjust` | when a screen reader adjusts the face |
| `showWords` | to go straight to the words, with no face |

```ts
import { createRater, raterReducer, raterRating, canFinish } from 'affect-kit/core';

let state = createRater();
state = raterReducer(state, { type: 'move', v: 0.6, a: 0.4 });
state = raterReducer(state, { type: 'settle' });          // the words re-sort
state = raterReducer(state, { type: 'tap', name: 'proud' });
if (canFinish(state)) save(raterRating(state));
```

The reducer keeps the rater's rules: five words at most, a tap cycles a word's level, the words re-sort only when the face settles, and **Done** waits for a word (`canFinish`). A face never touched is saved as `null`, never the center (`raterRating`). `RATER_TIMING` and `RATER_LAYOUT` hold every transition and proportion, as numbers that CSS and Reanimated both take.

## Sort and color the words

`wordOrder(v, a)` gives the 55 words nearest the face first, the order the rater shows them in. Ties keep vocabulary order, so every JavaScript engine sorts the same:

```ts
import { wordOrder } from 'affect-kit/core';

wordOrder(0.8, 0.7).slice(0, 3); // ['surprise', 'amused', 'excited']
```

`surfacePalette(v, a, theme)` gives the colors a screen takes from a face position. It is the same math as `<affect-kit-rater color-mode="background">`, so a screen your app paints matches the rater. `theme` is the paper under the color, `'light'` or `'dark'`. Every text color is chosen by contrast and meets `MIN_TEXT_CONTRAST` (4.5:1) against what it sits on.

```ts
import { surfacePalette } from 'affect-kit/core';

const p = surfacePalette(v, a, 'light');
// {
//   surface,  // screen background: the V/A color at SURFACE_MIX over the paper
//   ink,      // primary text: black or white
//   inkDim,   // secondary text, still at least 4.5:1
//   chipBg,   // unselected chip, or quiet control fill (translucent)
//   chipInk,  // text on chipBg
//   l3,       // selected chip, or button fill
//   l3Ink,    // text on l3
//   ring,     // outline of a selected chip: l3 pulled toward the dark ink
//   isLight,  // true when ink is black
// }
```

For no hue, use `neutralPalette('light' | 'dark')`. For `color-mode="words"`, where each word carries its own color, use `wordChipColors(v, a, theme)` with the word's own valence and arousal from `EMOTION_LABELS`.

## Draw a chip

A tap in a web view drops the native keyboard, so an app with a native word list can't use `<affect-kit-chip>`. `chipStyle(level, colors, basePx)` returns the same chip as plain data. Pass the platform's text size as `basePx` (16 by default), so its text-size setting scales the chip. Sizes are px; borders and rings stay px at every size. Rings sit outside the chip's box, like a CSS box-shadow with spread, so they don't move neighbors. `bleed` is how much room to leave around the chip, and `WORD_LIST_GAP` is the space between chips.

```ts
import { chipStyle, surfacePalette } from 'affect-kit/core';

chipStyle(3, surfacePalette(v, a, 'light'), 16);
// {
//   level: 3, fontSize: 14.4, fontWeight: 700, paddingX: 18.72, paddingY: 7.92, borderRadius: 999,
//   background, color,                       // l3 and l3Ink when selected, chipBg and chipInk at rest
//   border: { width: 2, color },             // the fill's color when selected, transparent at rest
//   rings: [                                 // one per level, outward from the chip
//     { kind: 'gap',  width: 1.25, color },  // a gap shows the surface color
//     { kind: 'ring', width: 1.5,  color },
//     { kind: 'gap',  width: 1.25, color },
//     { kind: 'ring', width: 1.25, color },
//     { kind: 'gap',  width: 1.25, color },
//     { kind: 'ring', width: 1,    color },
//   ],
//   bleed: 7.5,                              // px the rings extend past the chip
// }
```

## Say it for screen readers

Screen readers adjust the face as two values, "How pleasant" and "How energized", with nine stops each (`FACE_STEPS`).

- `nudgeFace(face, axis, ±1)` moves one stop.
- `axisValueText(axis, face)` is what is spoken for an axis.
- `describeFace(v, a)` reads a position: "pleasant, very calm".
- `chipLabel(word, level)` reads a chip: "anxious, strongly". `chipA11y` adds whether it is chosen, since a chip is a toggle.

Every string comes from `A11Y_STRINGS_EN`. Pass your own table for other words or languages.

## Check it against the fixtures

`affect-kit/fixtures` is golden JSON: what the core gives for known inputs. Run your renderer against it in CI, so a native rater and the web one fail together if they ever drift.

```ts
import fixtures from 'affect-kit/fixtures' with { type: 'json' };
```

It covers the face's numbers and paths, the word order, the colors and the description on a 9 × 9 grid, plus every word's chip colors, every chip level and the small-face sizes.

To see a working check-in made from these pieces, read [Build your own check-in](/docs/how-to/build-your-own-check-in/).
