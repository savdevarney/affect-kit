---
title: Read a note on the device
description: Find what a note mentions and fill the note's screen when the person taps Done, with affect-kit/text.
sidebar:
  order: 8
---

`affect-kit/text` reads a note for what it mentions, on the device, and fills the note's screen in place when the person taps **Done**. Nothing is suggested while they type, and note text never leaves the device. The entry has no elements, no DOM and no network.

## Read the note

Bring your own classifier (anything with `version` and `classify(text)`), or build one from phrase lists with `phraseListClassifier`. Then pass its output through `cut`, and give the result to `heardReducer`, which runs the screen:

```ts
import { phraseListClassifier, cut, createHeard, heardReducer } from 'affect-kit/text';

const areas = phraseListClassifier({
  version: 'v1',
  lists: { sleep: { anchors: ['slept|insomnia', 'nap|naps'], except: ['sleeping on it'] } },
});
const result = cut(areas.classify(note), note, { suppressed });
const screen = heardReducer(createHeard(), { type: 'read', text: note, result, listVersion: areas.version });
```

`version` names a version of your lists. Change it with any change to them, because the counts are kept per version.

## What shows

Whichever classifier you use, the library's `cut` decides what shows:

- At most three of each kind, strongest first.
- None when the cut falls on a tie.
- Nothing for a note under four words.
- Never a pair the person dismissed twice. Pass those as `suppressed`, from `suppressedPairs`.

[`CUT_RULES`](/docs/reference/api-extras/text/variables/cut_rules/) holds the numbers.

## Run the screen

`heardReducer(state, event)` holds the screen's state. Areas come in kept, each with a ✕. Feeling words, when your config allows them, are offered dashed, at the base level. The events are `read`, `reread` (the note was edited and **Done** tapped again), `keep`, `remove`, `add`, `raterClosed` and `withdraw`.

The crisis check can withdraw everything at once. Send `withdraw` and every entry from the note goes, even mid-typing.

## Remember what was dismissed

When the check-in is saved, `dismissalsAtSave` gives the dismissals to record, and nothing counts if it isn't saved. Add them to a log with `recordDismissals`, and store the log on the device. `suppressedPairs(log)` gives the pairs to pass to `cut` as `suppressed`: a pair dismissed twice (`DISMISSALS_TO_SUPPRESS`) stops coming back. `suggestAgain` starts a pair's count over.

The log and the counts hold pairs and numbers only, never note text, so they can be synced without the note.

## Keep the lists honest

`tallyCheckin` adds one saved check-in to the day's counts: what the note showed, what the person took off, and what was held back for a dismissed pair. `guardRate` gives a name's share lost, and `overGuard` says when it passes `GUARD_LIMIT` (1 in 20). A name over the guard goes back to the full list only.

Every function and type is in the [TypeScript API](/docs/reference/api-extras/text/readme/).
