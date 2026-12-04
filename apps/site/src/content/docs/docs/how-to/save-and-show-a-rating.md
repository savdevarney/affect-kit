---
title: Save and show a rating
description: Keep the rating someone made, show it again later, and let them change it.
sidebar:
  order: 1
---

A `Rating` is plain data, so you can keep it anywhere JSON goes. This guide saves one when the person taps **Done**, shows it again, and opens it back up for editing.

## Save it when they're done

Listen for `commit`, not `change`. `change` fires on every drag and every tap while the person is still choosing; `commit` fires once, when they tap **Done**.

```ts
import 'affect-kit/rater';
import { stripVad, type Rating } from 'affect-kit';

rater.addEventListener('commit', async (e) => {
  const rating = (e as CustomEvent<Rating>).detail;
  await save(stripVad(rating)); // your own storage: a database, a file, localStorage
});
```

`stripVad()` is optional. It drops each word's coordinates (`vad`), which are always the same for the same word, so they don't need to be stored. A stripped label is just `{ name, level }`.

## Show it again

Put the saved rating back together with `rehydrate()`, then hand it to `<affect-kit-result>`:

```ts
import 'affect-kit/result';
import { rehydrate } from 'affect-kit';
import type { AffectKitResult } from 'affect-kit/result';

const result = document.querySelector<AffectKitResult>('affect-kit-result')!;
result.rating = rehydrate(await load(id));
```

`rehydrate()` fills each word's coordinates back in from the vocabulary. A rating that was never stripped passes through unchanged.

`rating` is a property, not an attribute: set it from JavaScript. Choose what the result shows with attributes, such as `show-face`, `show-labels` and `color-mode`. [`<affect-kit-result>`](/docs/reference/elements/result/) lists them all.

## Let them change it

Load the rating into a rater with `setRating()`. The face moves to where it was and the words come back selected:

```ts
import type { AffectKitRater } from 'affect-kit/rater';

const rater = document.querySelector<AffectKitRater>('affect-kit-rater')!;
rater.setRating(rehydrate(await load(id)));
```

`reset()` clears the rater back to empty.

## Make a rating in code

To make a rating without the rater, for tests or sample data, use `createRating()`. It fills in the timestamp, each word's coordinates and the composite point, and throws if a word isn't in the vocabulary:

```ts
import { createRating } from 'affect-kit';

const rating = createRating({
  face: { v: 0.5, a: 0.3 },
  labels: [
    { name: 'calm', level: 2 },
    { name: 'grateful', level: 1 },
  ],
});
```
