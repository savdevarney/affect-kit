---
title: What stays fixed
description: Why affect-kit's vocabulary, face and public surface don't change from app to app.
sidebar:
  order: 2
---

Much of affect-kit can't be configured, on purpose. Its value is that a rating means the same thing wherever it was made.

## The vocabulary

The rater offers the same 55 English words everywhere, each with its valence, arousal and dominance taken straight from the NRC VAD Lexicon. You can't add, remove or rename words. The order the words appear in, and how their colors and intensities spread, depend on those exact coordinates; a different list would change what a rating means. `EMOTION_LABELS` holds every word's coordinates, if your own code needs them.

Other languages are welcome, from validated lexicons. The NRC lexicon exists in about a hundred languages.

## The face

How valence and arousal turn into brows, eyes and mouth is grounded in research on facial expression, so it isn't a setting either. You choose its size, its ink and whether it moves; not what it shows. The same goes for how the rater behaves: the order of the words, how many a person can pick and when the list re-sorts are fixed, and the same in a native app that builds on [the headless core](/docs/explanation/the-headless-core/).

## No reading between the lines

affect-kit records and shows ratings. It never says what they mean. `<affect-kit-compare>` puts two ratings side by side and leaves the comparison to the person looking at it.

## A small public surface

The package's public surface is the six elements, the `Rating` types, the helpers (`createRating`, `averageRatings`, `stripVad`, `rehydrate`, `ratingPosition`), the `EMOTION_LABELS` table, the CSS custom properties and the headless entries: `affect-kit/core`, `affect-kit/apple-health`, `affect-kit/text` and `affect-kit/fixtures`. Everything else is internal, and the package's `exports` map makes it unreachable, so internals can change without breaking anyone. Each element also has its own entry, such as `affect-kit/rater`, so a page loads only what it uses.

[Contributing](https://github.com/savdevarney/affect-kit/blob/main/CONTRIBUTING.md#scope) lists which changes the project accepts.
