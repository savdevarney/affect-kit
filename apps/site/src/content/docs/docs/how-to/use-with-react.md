---
title: Use affect-kit in React
description: Use the elements as React components, with typed props and an onChange handler.
sidebar:
  order: 3
---

`@affect-kit/react` wraps each element as a React component, with [`@lit/react`](https://www.npmjs.com/package/@lit/react). Props are typed, and objects such as `rating` go straight to the element without being turned into text.

## Install

```sh
npm install affect-kit @affect-kit/react
```

## Rate, then show the rating

```tsx
import { useState } from 'react';
import { Rater, Result } from '@affect-kit/react';
import type { Rating } from 'affect-kit';

export function CheckIn() {
  const [rating, setRating] = useState<Rating | null>(null);
  return (
    <>
      <Rater colorMode="background" onChange={(e) => setRating((e as CustomEvent<Rating>).detail)} />
      {rating && <Result rating={rating} showFace showLabels colorMode="background" />}
    </>
  );
}
```

The components are `Rater`, `Result`, `Compare` and `Face`. Each attribute in the elements' reference becomes a camelCase prop: `color-mode` is `colorMode`, `show-face` is `showFace`. Properties with no attribute, such as `rating`, `beforeRating` and `afterRating`, are props with the same name.

## Know when they're done

`Rater` has an `onChange` prop for the element's `change` event. It has no prop for `commit`, the event that fires when the person taps **Done**. Listen for it on the element, through a ref:

```tsx
import { useEffect, useRef } from 'react';
import { Rater } from '@affect-kit/react';
import type { Rating } from 'affect-kit';
import type { AffectKitRater } from 'affect-kit/rater';

export function CheckIn({ onDone }: { onDone: (rating: Rating) => void }) {
  const ref = useRef<AffectKitRater>(null);
  useEffect(() => {
    const rater = ref.current;
    const done = (e: Event) => onDone((e as CustomEvent<Rating>).detail);
    rater?.addEventListener('commit', done);
    return () => rater?.removeEventListener('commit', done);
  }, [onDone]);
  return <Rater ref={ref} colorMode="background" />;
}
```

The same ref reaches the element's methods, such as `ref.current.reset()` and `ref.current.setRating(rating)`.

## Compare two periods

`useAverageRatings()` averages a list of ratings and remembers the result until the list changes. [Compare two periods](/docs/how-to/compare-two-periods/#in-react) shows it with `Compare`.
