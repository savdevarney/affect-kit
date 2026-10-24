/**
 * dts-bundle-generator config.
 *
 * Bundles `dist/index.d.ts`: one flat .d.ts with every internal type inlined.
 * It is the one place the element classes and their globals are declared.
 * The other element entries (`rater`, `result`, `face`, `compare`) aren't
 * bundled here: `scripts/write-entry-types.mjs` writes each as a re-export
 * of index.d.ts, so every entry hands consumers the same classes.
 *
 * - `noCheck: true` skips re-running tsc semantics; we already typecheck
 *   in CI via `pnpm typecheck`.
 * - `inlineDeclareGlobals: true` keeps each element's `declare global` block:
 *   the `HTMLElementTagNameMap` entries (`affect-kit-rater` and the rest) and
 *   the rater's `change`/`commit` in `HTMLElementEventMap`. With it off,
 *   dts-bundle-generator drops those blocks and
 *   `querySelector('affect-kit-rater')` is a plain Element. Only turn it on
 *   for a bundle that declares the elements once: if two entries each
 *   inlined their own copy of the classes, a project importing both would
 *   get duplicate globals (TS2717).
 *
 * An entry with no elements in it (the headless `core`, `apple-health` and
 * `text`) is bundled here on its own, with `inlineDeclareGlobals: false`; the
 * script checks that it reaches no element.
 */
const entry = (file, { globals = false } = {}) => ({
  filePath: `./src/${file}.ts`,
  outFile: `./dist/${file}.d.ts`,
  noCheck: true,
  output: {
    inlineDeclareGlobals: globals,
    sortNodes: false,
    exportReferencedTypes: false,
    noBanner: true,
  },
});

module.exports = {
  compilationOptions: {
    preferredConfigPath: './tsconfig.dts.json',
  },
  entries: [entry('index', { globals: true }), entry('core'), entry('apple-health'), entry('text')],
};
