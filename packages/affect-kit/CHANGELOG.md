# affect-kit

## 0.6.0

### Minor Changes

- 7a0c419: In the rater's wide layout (860px and up), the face stays in view while the words scroll past it, and it now sits at the top beside the words instead of centred. `--affect-kit-rater-sticky-top` keeps it clear of a fixed header. The docs for `--affect-kit-rater-max-width` now say the wide layout needs it at 860px or more, or `none`; the 640px default is unchanged.

## 0.5.0

### Minor Changes

- d99de42: Chip intensity reads the same in every palette: one ring per level, each outside the chip, separated by a gap of the surface.

  - Level 1 now has a ring of its own. It used to be marked only by the chip's border, which on a colorless chip (`neutralPalette`) was nearly invisible, so levels read as 0, 1, 2.
  - The border is the fill's color when selected and transparent at rest. Size never changes, and the border is never read as a ring.
  - Rings, nearest first: gap 1.25 px then ring 1.5 px (level 1), then 1.25 + 1.25 (level 2), then 1.25 + 1 (level 3). `bleed` is 2.75, 5.25 or 7.5 px.
  - `WORD_LIST_GAP` is 16 × 16 px, up from 14 × 12, to clear two level-3 chips side by side.

- d99de42: A headless core, so a rater can be built natively, plus `<affect-kit-pad>` and `<affect-kit-chip>` for apps that build their own check-in from the pieces.

  **`affect-kit/core`** is everything a rater needs to draw and behave like `<affect-kit-rater>`, as plain data and pure functions, with no custom elements and no DOM. It works in React Native, on servers and in web workers. The web components are built on it, so a native rater draws the same face, sorts the same words and paints the same colors.

  - **The face:**
    - `faceParams(v, a)` gives the face's eleven numbers.
    - `facePaths(params)` and `faceGeometry(params)` give its paths, as SVG path data or as path commands.
    - `FACE_PARTS`, `FACE_STYLE`, `FACE_BOX` and `faceInk(theme)` say how to draw them.
  - **Small faces:**
    - `faceTier(sizePx)` drops the crow's feet below 48 px and the nose below 28 px, and draws a dot in the face's color below 20 px.
    - `faceStroke(sizePx)` scales the strokes together below 48 px, so none renders under 1 px.
    - `<affect-kit-face>` applies both for its own size. From 48 px up every part and stroke width is the same as before.
  - **The pad:**
    - `padToFace(x, y)` and `faceToPad(v, a)` convert between a touch and a face position.
    - `vaColor(v, a)` is the face's color, and `padColors(v, a, theme, glow)` gives the halo and the dot under the finger.
  - **The words:** `wordOrder(v, a)` gives the 55 words nearest the face first, which is the rater's order. Ties keep vocabulary order, so every engine sorts the same.
  - **Chips:**
    - `chipStyle(level, colors, basePx?)` gives a chip's look as plain data in px, from a base text size so the platform's text size can scale it. Rings sit outside the box; `bleed` says how far.
    - `WORD_LIST_GAP` is the space between chips in a list.
    - `neutralPalette(theme)` gives chips with no hue; `wordChipColors(v, a, theme)` gives a word its own color.
  - **Color:** `surfacePalette(v, a, theme)`, `SURFACE_MIX` and `MIN_TEXT_CONTRAST`: the surface, text, chip and ring colors for a face position, matching `<affect-kit-rater color-mode="background">`. Every text color meets 4.5:1.
  - **Accessibility:**
    - `describeFace(v, a)` gives a position in words.
    - `chipLabel(word, level)` gives a chip's name: "anxious, strongly".
    - `FACE_STEPS`, `nudgeFace` and `axisValueText` treat the face as two adjustable values, "How pleasant" and "How energized", for screen readers.
    - Every string comes from `A11Y_STRINGS_EN`; pass your own table to change it.
  - **Worklets:** every function a frame calls starts with a `'worklet'` directive, so React Native Reanimated can run it on the UI thread. Elsewhere the directive does nothing.

  Two more entries without a DOM:

  - **`affect-kit/apple-health`:** `stateOfMind(rating, kind?)` is what to write to Apple Health's State of Mind: the kind, the face's valence, and Apple's labels for the words (`appleLabelsFor`, `APPLE_LABEL_OF_WORD`). A word maps only to Apple's label for the same word, or its plain adjective, never to a near one.
  - **`affect-kit/fixtures`:** golden JSON of what the core gives for known inputs. Run a renderer against it in CI.

  New elements:

  - **`<affect-kit-pad>`** (`affect-kit/pad`): the rater's face pad alone.
    - Drag anywhere to move the face. It fires `input` while dragging and `change` on release, both with `{ v, a }`.
    - `glow="neutral"` draws the halo and dot in the ink (white on `theme="dark"`); `glow="none"` drops the halo.
  - **`<affect-kit-chip>`** (`affect-kit/chip`): one emotion word as a pill with 1–3 intensity rings. It's colorless by default and has a `readonly` variant for result screens. The rater now draws its words with it.

  `<affect-kit-rater>` now takes its chip and background colors from these helpers, which changes how it looks:

  - Unselected chip text is picked by contrast. In `color-mode="background"` on pink and blue surfaces it was white at 2–3.5:1, and is now dark.
  - With `theme="dark"`, selected chips and the button lift the V/A color instead of darkening it, as `color-mode="words"` already did.
  - With no `color-mode`, unselected chip text is slightly darker, to reach 4.5:1.
  - In `color-mode="words"`, selected chips pick their text color by contrast instead of from the pad's position.
  - Colors follow `theme` changes, including the OS setting under `theme="auto"`.
  - Screen readers hear a chip's level in words ("anxious, strongly") instead of "intensity 3 of 3".

- d99de42: The rater's behavior and motion in `affect-kit/core`, so a native rater moves and responds exactly as the web one does, and ratings no longer record a face nobody set.

  **Breaking: `Rating.face` can be `null`.**

  - **Why:** a face the person never set used to be saved as the centre, as if they had chosen it. A rating chosen with words only now has `face: null`.
  - `createRating({ labels })` takes the face as optional.
  - `averageRatings` averages only the faces that were set.
  - `ratingPosition(rating)` gives one position for any rating: the face when set, otherwise the words' composite, with `source: 'face' | 'words'`.
  - Ratings saved before always have a face, so they read the same.

  **Motion, by time** (`affect-kit/core`):

  - `smoothFaceParams(current, target, dtMs, { reducedMotion })`, `kickShock`, `decayShock`, `faceMotion(t, v, a, opts)`, `faceSettled` and `FACE_MOTION`.
  - Every rate is per elapsed time, so the face moves the same at 60 and 120 Hz. At 60 Hz it matches 0.4's per-frame motion.
  - **The idle breath is now 12 a minute.** It was about 5.3, inside the range breathing pacers use. Nothing on the face sways slower than 12 a minute either: the joyful tremor's slowest sway was about 8.5.
  - **With Reduce Motion the face eases faster instead of snapping.** Breath, tremor, jitter and shock stop.

  **The rater's behavior, as a reducer** (`affect-kit/core`):

  - `createRater`, `raterReducer(state, event)`, `canFinish`, `raterRating`, `tapShocks`, `RATER_RULES`, `RATER_TIMING`, `RATER_LAYOUT` and `UNSET_FACE`.
  - The events are `move`, `settle`, `adjust` (a screen-reader step), `showWords`, `tap`, `load` and `reset`. The renderer owns pointers and the dwell timer.
  - `chipA11y(word, level)` reads a chip as a toggle: `{ label, selected }`.

  **`<affect-kit-rater>`** now runs on that reducer:

  - **Re-sort:** the words slide to their new order (320 ms) instead of jumping. With Reduce Motion they crossfade, and the rings appear without growing.
  - **Before the first touch:** the face sits faded and still. It inks in on the first move.
  - **Saving:** a face never touched is saved as `null`.
  - **Keyboard and screen readers:** two adjustable values, "How pleasant" and "How energized", set the face, and a skip-link-style button goes straight to the words. The words are in `strings`.
  - **Chips:** they're toggles (`aria-pressed`).
  - **The dot under the finger:** ink at 35% (was 28%), or the chosen-word color on a face-colored surface.
  - **Timings:** they come from `RATER_TIMING`.

  **`<affect-kit-result>`:** a rating with no face shows its words only, with no mark where the face would be, and screen readers hear "Face, not set".

  **`affect-kit/apple-health`:** `stateOfMind` takes the words' valence when the face wasn't set and says so in `valenceFrom`. It returns `null` for a rating with neither a face nor words.

- d99de42: New `affect-kit/text` entry: read a note for what it mentions, on the device, and fill the note's screen with it when the person taps Done. It needs no DOM and no network, and note text never leaves the device.

  - **Bring your own classifier:** anything with `version` and `classify(text)`, returning candidates with the phrases that found them and near-misses with a reason (`'someone-else'`, `'past'`, `'negated'`, `'idiom'`, `'below-bar'`).
  - **`phraseListClassifier({ version, lists, setAsides })`:** a classifier from phrase lists.
    - Each name gets whole-word anchor groups, scoring one per group, with a group's words spent once matched.
    - Exceptions (idioms, someone else's things) are taken out first, and so are set-asides ("work was fine").
    - The app brings the lists; the mechanics are the library's.
  - **`cut(output, note, { suppressed, shippable })`:** the library's rule for what shows, whichever classifier ran.
    - Per kind, at most three, strongest first.
    - None of a kind when the cut falls on a tie.
    - Nothing for a note under four words.
    - A pair the person dismissed twice is dropped, while other phrases for the same name still count.
    - Everything is ranked first and then filtered to what may ship.
  - **`heardReducer`:** the note's screen as a reducer, with the events `read`, `reread`, `keep`, `remove`, `add`, `raterClosed` and `withdraw`.
    - **Areas** come in kept, each with ✕.
    - **Feeling words** are offered dashed, at the base level, but only with `offerFeelings` and only when no words were chosen before the note.
    - **Never offered:** nothing under a crisis check, nothing once a hopeless-family word is chosen, and those words themselves never.
    - **Editing the note** keeps removed areas removed unless new words mention them, keeps hand-added ones, and leaves chosen words alone.
    - **Closing the rater** clears un-acted offers and stops new ones.
  - **`literalMatch(word, note)`:** where a chosen word, or a form of it, appears in the note. Never a word that only means something like it.
  - **`dismissalsAtSave`, `recordDismissals`, `suppressedPairs` and `suggestAgain`:** the person's dismissals, as pairs only, counted when the check-in is saved. An area added back by hand after its ✕ is neither a dismissal nor a removal.
  - **`tallyCheckin`, `guardRate` and `overGuard`:** shown, removed and suppressed counts per day, list version and name, against a 1-in-20 guard. No person and no note text.
  - **`HEARD_TIMING` and `heardSchedule`:** the moment the screen fills in.
    - Results arrive within 300 ms of Done.
    - The quote settles, then each phrase lights in reading order, 450 ms apart after a 300 ms pause.
    - Chips rise 8 px over 320 ms with no blur, and highlights fade over 500 ms.
    - Under Reduce Motion everything appears at once, with a 200 ms fade.

- a916736: `<affect-kit-rater>` takes `hide-submit`, for an app whose own screen has the button that moves on, and `chips-hint`, the line above the chips (an empty string hides it).

  The rater emits `reveal` when the words first show, and takes its paper and ink from `--affect-kit-paper` and `--affect-kit-ink` when an app sets them, so it sits on the app's own page (the face follows `--affect-kit-ink` too).

  A chip's ring gaps take `--affect-kit-paper` too, so the rings sit on the page.

  The chips hint is `::part(hint)`, so an app can set its case, size and color.

  With `hide-submit`, the hint's row folds away once a word is chosen, so the words sit up under the face.

  `--affect-kit-face-shadow` sets the shadow under the rater's face; `none` leaves the bare glyph.

### Patch Changes

- c69b451: The rater's position dot on the face pad shows only while dragging or with keyboard focus, not at rest, where it read as a stray mark beside the face.
- eabde2d: The rater's keyboard focus ring sits inside the face pad, so the card's rounded clip no longer cuts its top edge.
- dd5f79b: Pleasant faces no longer read as an "angry smile". Joy lifts both brow ends, the inner a touch higher, and arousal raises the whole brow rather than only its outer end, so the inner end sits below the outer (the anger cue) only where anger has weight. A test holds that across the pad.

## 0.4.2

### Patch Changes

- 328eebf: The published types now carry the element globals. `document.querySelector('affect-kit-rater')` is typed as `AffectKitRater` (and likewise for `result`, `compare` and `face`), and the rater's `change` and `commit` events have a typed `event.detail`. The element classes are declared once, in `index.d.ts`, and the other entries re-export them, so a project can import several entries with `skipLibCheck` off, and `AffectKitRater` from `affect-kit/rater` is the same class as the one from `affect-kit`.

## 0.4.1

### Patch Changes

- 508c6e4: `<affect-kit-rater>` chip redesign: outward concentric rings encode intensity.

  The chip-list now signals selection and level through a layered system:

  - **Selection**: binary color flip. Unselected chips are a muted V/A tint (or faint ink in mono); selected chips at _any_ level take the full V/A color (or solid ink in mono).
  - **Level (1 / 2 / 3)**: concentric rings that radiate outward from the chip's edge into the surrounding chip-list margin — 1 ring for level 1, 2 rings for level 2, 3 rings for level 3. The chip's interior size never changes when its level changes, so the chip-list never reflows on click.

  ### Implementation notes

  - The innermost ring is the chip's `border` (which always exists as a 2px transparent ring with `box-sizing: border-box` so chip dimensions stay constant; `border-color` flips to the ring color on selection).
  - Additional rings (for levels 2 and 3) are stacked outward `box-shadow`s separated by gap masks using a new `--_surface` CSS variable (defaults to `--_paper`; overridden in `color-mode="background"` to the V/A pad color so the gaps blend invisibly with the colored surface).
  - Mono ring color mixes `75% --_ink + 25% --_paper` — strong contrast against the surface the rings extend into, in both light and dark themes.
  - Color-mode ring color mixes `50% V/A + 50% --_ink` (light) or `45% V/A + 55% --_paper` (dark) so rings appear as a darker shade of the chip's V/A hue.
  - Hover lift is composed via a separate `--_chip-lift` CSS variable so it can layer with the ring stack without replacing it. Hover on selected chips also gets a stronger lift to keep the affordance visible.

  ### Outline ring on selected chips in color modes

  Selected chips in `color-mode="background"` (where the chip's V/A color matches the rater pad's V/A wash) and `color-mode="words"` also get a thin outline in the same hue family but darkened, reinforcing the chip's boundary against the colored surface.

  ### Chip-list spacing

  `gap` tightened to `14px 12px` so unselected chips sit close together; at level 3 the outward rings come within ~0.5px of touching adjacent selected chips' rings — conveys density without overlap.

  ### No public API changes

  All changes are visual on the existing `<affect-kit-rater>` element. No new attributes or properties.

## 0.4.0

### Minor Changes

- 20ec19b: New `layout` property on `<affect-kit-result>` and `<affect-kit-compare>` for consumers who want to force a stacked or side-by-side orientation regardless of available width.

  ```ts
  layout: "auto" | "stack" | "row"; // default 'auto'
  ```

  | value              | behavior                                                                                                                                                                                                |
  | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `'auto'` (default) | Container queries decide — stack at narrow widths, side-by-side when there's room. Existing behavior, no breaking change.                                                                               |
  | `'stack'`          | Always stacked, even when there's horizontal room. Use this when the consumer wants a deliberate vertical reading order.                                                                                |
  | `'row'`            | Side-by-side from a lower threshold than `'auto'` (240px on result, 320px on compare). Below the floor — where row would genuinely break — the component falls back to stacked rather than overflowing. |

  On `<affect-kit-result>` this controls face-vs-words orientation. On `<affect-kit-compare>` it controls the left-vs-right halves arrangement.

  ```html
  <!-- Always stacked, even on a wide page -->
  <affect-kit-result layout="stack" show-face show-labels></affect-kit-result>

  <!-- Insist on side-by-side comparison, accept stack only at extreme narrow -->
  <affect-kit-compare layout="row" show-face></affect-kit-compare>
  ```

  Playground gets a new `layout` segmented control on the result and compare cards.

### Patch Changes

- adba485: Word display: highlighter pills + count-driven scale on `<affect-kit-result>` and `<affect-kit-compare>`.

  ### Highlighter pills

  Each word in the result/compare display now sits in a soft tinted pill (rounded background tint), so sparse readouts feel deliberate rather than floating in space.

  | color-mode     | pill tone                                                         |
  | -------------- | ----------------------------------------------------------------- |
  | `null` (mono)  | `--_ink` at 11% alpha                                             |
  | `"words"`      | the word's own V/A color at 11% alpha                             |
  | `"background"` | `--_paper` at 55% alpha — a sticky-note highlight on the V/A wash |

  Pill padding has a px floor (`max(0.18em, 0.35rem)` / `max(0.55em, 0.75rem)`) so level-1 (small) pills don't crowd their text at small font sizes.

  ### Count-driven scale

  When fewer than 5 labels are present, the words container sets a `--_count-scale` CSS variable that multiplies the per-word font-size:

  | label count | scale           |
  | ----------- | --------------- |
  | 1           | 1.30×           |
  | 2           | 1.225×          |
  | 3           | 1.15×           |
  | 4           | 1.075×          |
  | 5+          | 1.0× (baseline) |

  A solo `'grateful'` reads as a deliberate statement rather than a tiny fragment.

  ### Implementation notes

  - Text opacity moved from the host element's `opacity` to a per-color `color-mix` alpha, so the pill background can keep its own (lower) alpha independent of text legibility.
  - Words container `gap` tightened from `0.4em 1.5em` to `0.4em 0.6em` to suit the new pill rhythm.
  - No public API changes — pure visual polish on the existing word display.

## 0.3.0

### Minor Changes

- 402c942: Dark mode + theme system. New `theme` prop on all four components.

  ### New: `theme` property

  ```ts
  theme: "light" | "dark" | "auto"; // default 'light'
  ```

  On `<affect-kit-rater>`, `<affect-kit-result>`, `<affect-kit-compare>`, and `<affect-kit-face>`. Orthogonal to `color-mode` — theme picks the page (paper + ink polarity); color-mode picks what gets painted on it.

  - `'light'` (default, no behavior change for existing consumers) — dark ink on white paper.
  - `'dark'` — white ink on dark paper. Mono chip backgrounds invert (chip "fills with ink" pattern works in both directions). In `color-mode="words"`, each label switches to a **lighter** V/A color variant so it stays legible on the dark surface.
  - `'auto'` — follows `prefers-color-scheme` via CSS media query. The explicit values always override OS preference.

  ```html
  <affect-kit-rater theme="dark"></affect-kit-rater>
  <affect-kit-compare
    theme="auto"
    show-face
    color-mode="words"
  ></affect-kit-compare>
  ```

  ### Implementation notes

  - Internal `--_ink` / `--_paper` CSS variables drive every text/surface color. Not exposed as public CSS knobs yet — consumers wanting per-color overrides should file a request.
  - Hardcoded `rgba(0,0,0,N)` colors swapped for `color-mix(in srgb, var(--_ink) N%, transparent)` — auto-inverts based on ink polarity.
  - Mono chip backgrounds use `color-mix(in srgb, var(--_ink) Xpct, var(--_paper))` so the chip "fills with ink" cleanly in both light and dark.
  - `<affect-kit-result>` words-mode now uses the **raw** brand color on light surfaces (no darkening). The darker/lighter chip-variant helpers are only applied where color sits _under_ text — background mode and rater selected chip-as-bg. Dark-theme words still get a lift via `lighterForChips` because raw cobalt/teal would be unreadable on dark paper; light-theme drops the muting so vivid colors come through.
  - New internal `lighterForChips()` helper in `core/color.ts` mirrors `darkerForChips()` for dark-theme words-mode.
  - At `color-mode={null}` (off), all three components drop their paper + card shadow so they composit transparently on the host surface. `color-mode="background"`/`"words"` keep the full card surface as before.

  ### Playground

  Each component card now has a `theme` segmented control (light / dark / auto) alongside the existing color-mode toggle. All six theme × color-mode combinations are interactive.

  ### Not breaking

  All defaults preserved. Existing `<affect-kit-rater>` (no theme attribute) still renders identical to v0.2.0.

## 0.2.0

### Minor Changes

- 63140f5: Data-shape cleanup + compare API tightening. Two themes, one release.

  ### `EmotionLabel.vad` is now optional

  The rater still emits with `vad` inline (Rating is a self-describing snapshot). For persistence, the coordinates are a deterministic function of `name` — store the minimal `{ name, level }` form and rehydrate on read. Existing v0.1 consumers see no behaviour change at runtime; only the type's optionality is new.

  ```ts
  interface EmotionLabel {
    name: EmotionName;
    level: number;
    vad?: { v: number; a: number; d: number }; // now optional
  }
  ```

  ### New: `EMOTION_LABELS`, `stripVad()`, `rehydrate()`

  ```ts
  import { EMOTION_LABELS, stripVad, rehydrate } from "affect-kit";

  // Canonical V/A/D lookup, JSON-serializable Record
  const { v, a, d } = EMOTION_LABELS["joy"];

  // Persistence flow
  db.ratings.insert(stripVad(rating)); // labels: { name, level }
  result.rating = rehydrate(rowFromDb); // labels: { name, level, vad }
  ```

  `computeComposite()` is now lookup-tolerant — it falls back to `EMOTION_LABELS` when a label is missing inline `vad`, so stripped Ratings work without rehydrating first.

  ### Breaking: `<affect-kit-compare>` no longer accepts `Rating[]`

  `beforeRating` and `afterRating` now require a single `Rating | null`. For time-series comparisons, average upstream:

  ```diff
  - cmp.beforeRating = lastWeekRatings;      // Rating[]
  + cmp.beforeRating = averageRatings(lastWeekRatings);
  ```

  Why: averaging inside the component re-ran on every render. With large arrays — especially React consumers passing `[...]` inline — that's a UI freeze. Pushing it out lets consumers memoize where they have the windowing context.

  ### New: `useAverageRatings()` React hook

  In `@affect-kit/react`, a memoized wrapper for the pattern above:

  ```tsx
  import { Compare, useAverageRatings } from "@affect-kit/react";

  function WeekComparison({ lastWeek, thisWeek }) {
    const before = useAverageRatings(lastWeek);
    const after = useAverageRatings(thisWeek);
    return <Compare beforeRating={before} afterRating={after} />;
  }
  ```

## 0.1.0

### Minor Changes

- 475d5fb: Initial public release.

  Four custom elements for dimensional emotion rating, built with Lit and grounded in the NRC VAD Lexicon:

  - `<affect-kit-rater>` — interactive V/A pad with emotion-label refinement; emits `commit` with a structured `Rating`.
  - `<affect-kit-result>` — renders a committed `Rating` as face + dominant label + optional color chip.
  - `<affect-kit-compare>` — two snapshots side-by-side, or two arrays of ratings averaged.
  - `<affect-kit-face>` — standalone face glyph driven by `v` and `a` props.

  Each component ships as its own entry point (`affect-kit/rater`, `/result`, `/compare`, `/face`) plus a bundled side-effect import (`affect-kit`). ESM-only, TypeScript-first, no framework required.

  The `@affect-kit/react` companion package ships in lockstep with typed React wrappers (`<Rater>`, `<Result>`, `<Compare>`, `<Face>`) — idiomatic `onChange` handlers, ref forwarding, and typed props via [`@lit/react`](https://www.npmjs.com/package/@lit/react).

  Site and docs: [affectkit.com](https://affectkit.com).
