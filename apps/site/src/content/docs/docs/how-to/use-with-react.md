---
title: Use affect-kit in React
description: Use the elements as React components, with typed props and onChange and onCommit handlers.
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

`onChange` fires on every drag and every tap while the person is still choosing. `onCommit` fires once, when they tap **Done**: save the rating then.

```tsx
import { Rater } from '@affect-kit/react';
import type { Rating } from 'affect-kit';

export function CheckIn({ onDone }: { onDone: (rating: Rating) => void }) {
  return <Rater colorMode="background" onCommit={(e) => onDone((e as CustomEvent<Rating>).detail)} />;
}
```

## Reach the element

Pass a `ref` to reach the element and its methods, such as `reset()` and `setRating(rating)`:

```tsx
import { useRef } from 'react';
import { Rater } from '@affect-kit/react';
import type { AffectKitRater } from 'affect-kit/rater';

export function CheckIn() {
  const ref = useRef<AffectKitRater>(null);
  return (
    <>
      <Rater ref={ref} colorMode="background" />
      <button onClick={() => ref.current?.reset()}>Start over</button>
    </>
  );
}
```

## Compare two periods

`useAverageRatings()` averages a list of ratings and remembers the result until the list changes. [Compare two periods](/docs/how-to/compare-two-periods/#in-react) shows it with `Compare`.
