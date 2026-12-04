---
title: Write a rating to Apple Health
description: Turn a rating into a State of Mind sample for HealthKit, with affect-kit/apple-health.
sidebar:
  order: 7
---

Apple Health's State of Mind (iOS 18 and later) holds a kind, a valence from -1 to 1 and labels from Apple's own list. `affect-kit/apple-health` works out what to write for a rating, as plain data. Your app calls HealthKit itself, so the entry has no HealthKit code and no DOM.

## Get the sample

```ts
import { stateOfMind } from 'affect-kit/apple-health';

const sample = stateOfMind(rating);
// { kind: 'momentaryEmotion', valence: 0.4, valenceFrom: 'face', labels: ['calm'] }
```

Save it with HealthKit from `sample.kind`, `sample.valence` and `sample.labels`. [`stateOfMind()`](/docs/reference/api-extras/apple-health/functions/stateofmind/) takes a second argument, `'dailyMood'`, for a mood across a day. The default is `'momentaryEmotion'`, which suits a check-in.

It returns `null` for a rating with neither a face nor words, since there is nothing to write. Check for it before you save.

## Where the valence came from

Health has one valence field. The valence is the face's. When the face wasn't set, it is the chosen words' composite. `valenceFrom` says which (`'face'` or `'words'`), so the difference stays on your side.

State of Mind has no field for arousal. Keep arousal in your own storage, with the rest of the rating.

## How words become labels

Each word maps to Apple's label for the same word, or its plain adjective: anger becomes angry, joy becomes joyful. [`APPLE_LABEL_OF_WORD`](/docs/reference/api-extras/apple-health/variables/apple_label_of_word/) holds every mapping.

A word with no label of its own has none. It is never forced into a near one: Health shows these words back to the person as theirs, so "serene" is never written as "peaceful".

`appleLabelsFor(words)` makes the labels for any list of words, each once, in the order chosen. It leaves out the words with no label, and ignores case and surrounding spaces.
