---
title: The headless core
description: Why affect-kit has a pure core with no DOM, and how a native rater and the web one stay the same.
sidebar:
  order: 3
---

The web components are one way to draw a rater. `affect-kit/core` is the other half: everything a rater needs to draw and behave like `<affect-kit-rater>`, as plain data and pure functions, with no custom elements and no DOM. The elements are built on it, so they and a native rater are the same rater.

## Why a core with no DOM

Every other entry registers custom elements as a side effect, and Lit's browser build needs `HTMLElement` the moment it is imported. React Native, servers (Node, Workers, Deno) and web workers don't have one. A rating means the same thing wherever it was made, and that has to hold in an app that never loads a web view, so the parts that decide what a rater looks like and how it behaves can't depend on the browser.

So the core holds only decisions, and the elements hold only the DOM. The face's geometry, the order of the words, the colors, the rater's rules and what a screen reader hears all live in the core. The elements read from it. [What stays fixed](/docs/explanation/what-stays-fixed/) says why those decisions aren't settings.

## Plain data in, plain data out

The core's functions take numbers and return numbers, strings and arrays:

- **Colors are `#rrggbb` strings and sizes are px.** Face geometry is in the face's own 170 × 170 box (`FACE_BOX`). Any renderer can read them: SVG, Skia, a canvas, a native view.
- **Themes are resolved before they arrive.** Functions take `'light'` or `'dark'`, never `'auto'`. The OS setting is your renderer's to read, so the core never reaches for a browser API to find it.
- **Behavior is a reducer.** `raterReducer(state, event)` takes the state and an event and returns the next state. Your renderer owns the finger and the dwell timer and sends the events, so the rules (five words at most, words re-sort only when the face settles, a face never touched stays unset) are written once.

## Worklets

Everything a frame calls starts with a `'worklet'` directive, so React Native Reanimated can run it on the UI thread, where an animation can't be held up by the JavaScript thread. Anywhere else it is an ordinary string that does nothing.

## Motion by elapsed time

The face's motion runs by elapsed time, not by frame. Easing, the breath, the tremor and the shock all take the time that has passed, so the face moves the same at 60 and 120 Hz, and the same on a phone and in a browser.

Each frame, ease the numbers toward where the face should be, then add the offsets for the breath, the tremor and the shock. The animation moves the numbers and rebuilds the paths each frame, rather than interpolating path strings, which would morph differently.

The idle breath is 12 a minute, an ordinary resting rate. It stays out of the 4 to 8 a minute range that breathing pacers use, and it never follows arousal, so a calm face never drifts into a pacing rhythm. Nothing on the face sways slower than that either.

Under Reduce Motion the face still eases, faster, and holds still otherwise. It never snaps, because in the rater the face moves under the finger and carries the meaning. The constants are in [`FACE_MOTION`](/docs/reference/api/variables/face_motion/).

## The same chip without a web view

A tap in a web view drops the native keyboard, so an app that keeps a note field next to its word list can't use `<affect-kit-chip>`. `chipStyle()` returns the chip's look as plain data, so a native view can draw the same chip. Intensity is the ring count and selection is color, with no change in size, so chips never reflow when tapped.

## Accessibility as a table

Screen readers adjust the face as two values, "How pleasant" and "How energized", with nine stops each. What they hear comes from a table of strings (`A11Y_STRINGS_EN`), so an app passes its own for other words and languages, and the elements take the same table as `strings`.

## Fixtures: the contract for native apps

Two renderers drift when nobody notices. `affect-kit/fixtures` is golden JSON: what the core gives for known inputs. It covers the face's numbers and paths, the word order, the colors and the description on a 9 × 9 grid, plus every word's chip colors, every chip level and the small-face sizes.

A native app runs its renderer against the fixtures in CI. When the core changes on purpose, the fixtures change with it and the native app's build fails until it follows. When the native app drifts by accident, its build fails. Either way a native rater and the web one fail together, rather than quietly disagreeing about what a rating looks like.

## What else is headless

Two more entries follow the same rule, with no elements and no DOM:

- **`affect-kit/apple-health`** says what to write to Apple Health for a rating, as data, and leaves the HealthKit call to the app. A word maps only to Apple's label for the same word, never to a near one, because Health shows these words back to the person as theirs. See [Write a rating to Apple Health](/docs/how-to/write-a-rating-to-apple-health/).
- **`affect-kit/text`** reads a note for what it mentions, with no network, so the note's text never leaves the device. The library's cut decides what shows, whichever classifier you bring, so every app suggests with the same restraint. See [Read a note on the device](/docs/how-to/read-a-note-on-the-device/).

To use the core, see [Draw and run the rater in a native app](/docs/how-to/draw-the-rater-natively/).
