---
title: Compare two periods
description: Show how someone felt last week next to how they feel this week.
sidebar:
  order: 2
---

`<affect-kit-compare>` shows two ratings side by side. To compare two periods, average each period's ratings into one rating first, then give it the two averages.

## Average each period, then compare

```html
<affect-kit-compare show-face show-labels color-mode="background"
  before-label="Last week" after-label="This week"></affect-kit-compare>
```

```ts
import 'affect-kit/compare';
import { averageRatings } from 'affect-kit';
import type { AffectKitCompare } from 'affect-kit/compare';

const compare = document.querySelector<AffectKitCompare>('affect-kit-compare')!;
compare.beforeRating = averageRatings(lastWeek);  // lastWeek: Rating[]
compare.afterRating = averageRatings(thisWeek);
```

`averageRatings()` returns one rating. The face is the average face. Each word's level is its average level, weighted so a word chosen in many ratings outranks one chosen once, so a level can be 2.3 rather than 2 or 3; the words are drawn at in-between sizes to match. It returns `null` for an empty list, and the compare then shows that side's caption with nothing under it.

The compare never averages for you. You know which ratings belong to which period, and when they change; averaging on every render would repeat that work for nothing.

## When many ratings wash the color out

With `color-mode="background"` the card is a gradient between the two sides' colors. Averaging many different feelings can pull a side's color toward gray. Use `color-mode="words"` instead: the background stays plain and each word keeps its own color.

## In React

`useAverageRatings()` from `@affect-kit/react` averages and remembers the result until the list changes:

```tsx
import { Compare, useAverageRatings } from '@affect-kit/react';

function WeekComparison({ lastWeek, thisWeek }) {
  const before = useAverageRatings(lastWeek);
  const after = useAverageRatings(thisWeek);
  return <Compare beforeRating={before} afterRating={after} showFace colorMode="background" />;
}
```
