---
title: How a rating works
description: Why the face comes first, why the words are the measurement, and what a Rating holds.
sidebar:
  order: 1
---

## The words are the measurement

Emotion science's best-tested instrument is the word: someone says how they feel by naming it. The [NRC VAD Lexicon](https://saifmohammad.com/WebPages/nrc-vad.html) scores twenty thousand English words on three scales: valence (how pleasant), arousal (how much energy) and dominance (how in control). The hard part has never been the list of words. It's finding the right one in the moment.

affect-kit turns finding the word into the same act every time, in three steps.

1. **Gesture.** The person drags a face to how they feel, before they have words for it. Left to right is unpleasant to pleasant; bottom to top is low to high energy. The face changes as they drag.
2. **Refine.** When they let go, the 55 words in affect-kit's vocabulary reorder, with the words closest to that spot first. The person taps the ones that fit, up to three times each, for how strongly they feel it.
3. **Commit.** They tap **Done**, and the rater gives you one `Rating`.

The face sorts the words. The words are what you measure.

## Two answers, kept apart

A rating keeps the gesture and the words separately, so you can use either or both:

- `face` is where the person let go of the face: the gut answer, before any words. It's `null` when they never set it and only chose words. The center is never saved as a choice.
- `labels` are the words they chose, each with its level from 1 to 3.
- `composite` is one point made from the words: each word's valence, arousal and dominance, weighted by its level. It's `null` when no word was chosen. It's derived by affect-kit, not a validated measure.

When you need one point, use `ratingPosition(rating)`. It gives the face's position when the face is set, and the words' composite otherwise, with `source` saying which: `{ v, a, source: 'face' | 'words' }`. It's `null` for a rating with neither.

`<affect-kit-result>` draws its face and color from `face`, not from the words. The picture keeps the gut answer even when the words point somewhere else.

## Change and commit

The rater fires `change` whenever the rating changes while the person is still choosing: when they let go of the face, after a half-second pause mid-drag, and on each word they tap. It fires `commit` once, when they tap **Done**. Show `change` if you want a live preview. Save on `commit`, which is the person saying they're finished.

A `change` before any word is chosen is already a valid rating: `labels` is empty and `composite` is `null`. A face with no words is an answer too.

## The face

The face carries the rating and nothing else: no skin, hair or body. It says how someone feels without saying anything about their race, gender or age. Its brows, eyes and mouth follow valence and arousal, as the [research page](/research) explains.

## Other ways to draw it

`<affect-kit-rater>` is the whole flow in one element. The same flow also comes in pieces, for an app with its own screens: [`<affect-kit-pad>`](/docs/reference/elements/pad/) is the face you drag, [`<affect-kit-chip>`](/docs/reference/elements/chip/) is one word, and [the headless core](/docs/explanation/the-headless-core/) holds the rest.

## Further reading

[The research page](/research) has the science behind the face, the words and the colors, with its sources.
