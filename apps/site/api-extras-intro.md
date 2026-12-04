The TypeScript behind two entries of `affect-kit` that hold no elements and touch no DOM, written from the source each time the docs build, so it can't drift.

- `affect-kit/apple-health`: what to write to Apple Health's State of Mind for a rating. See [Write a rating to Apple Health](/docs/how-to/write-a-rating-to-apple-health/).
- `affect-kit/text`: reading a note for what it mentions, on the device. See [Read a note on the device](/docs/how-to/read-a-note-on-the-device/).

Each is a module below. The rest of the headless core, `affect-kit/core`, is in the [`affect-kit` API](/docs/reference/api/readme/), which re-exports it.
