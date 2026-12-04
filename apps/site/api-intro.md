The TypeScript behind `affect-kit`, written from the source each time the docs build, so it can't drift: the `Rating` shape, the helpers that make and average ratings, the vocabulary, and the headless core.

Import all of it from `affect-kit`. Where there is no DOM (React Native, a server, a web worker), import the same names from `affect-kit/core`, which registers no elements. The two entries that aren't re-exported here, `affect-kit/apple-health` and `affect-kit/text`, are [documented apart](/docs/reference/api-extras/readme/).

The six elements have their own reference pages, written from their source: [rater](/docs/reference/elements/rater/), [result](/docs/reference/elements/result/), [compare](/docs/reference/elements/compare/), [face](/docs/reference/elements/face/), [pad](/docs/reference/elements/pad/) and [chip](/docs/reference/elements/chip/).
