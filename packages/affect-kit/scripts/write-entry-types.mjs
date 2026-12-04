// Writes the .d.ts for each element entry (`affect-kit/rater` and the rest)
// as a re-export of dist/index.d.ts.
//
// dts-bundle-generator bundles index.d.ts, the one file that declares the
// element classes and their globals (see dts-bundle.config.cjs). If each
// entry were bundled too, each would declare its own copy, and a project
// importing two entries would get duplicate globals (TS2717). Re-exporting
// means every entry hands out the same classes and the globals are declared
// once.
//
// What each entry exports is read from its source with the TypeScript
// checker, so these files can't drift from src/<entry>.ts. Every entry in
// package.json#exports that dts-bundle.config.cjs doesn't bundle is written
// here, and each of its exports must also be exported by src/index.ts.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SHARED = 'index';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const config = require(join(root, 'dts-bundle.config.cjs'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const fail = (message) => {
  console.error(`write-entry-types: ${message}`);
  process.exit(1);
};
const entryName = (file) => basename(file, '.d.ts');
const srcFile = (name) => join(root, 'src', `${name}.ts`);

const bundled = config.entries.map((e) => entryName(e.outFile));
const typed = Object.values(pkg.exports)
  .filter((target) => typeof target === 'object' && target.types)
  .map((target) => entryName(target.types));
const reexported = typed.filter((name) => !bundled.includes(name));

if (!bundled.includes(SHARED)) fail(`dts-bundle.config.cjs must bundle ${SHARED}.`);
if (!existsSync(join(root, 'dist', `${SHARED}.d.ts`))) {
  fail(`dist/${SHARED}.d.ts is missing; run dts-bundle-generator first.`);
}

const parsed = ts.getParsedCommandLineOfConfigFile(join(root, 'tsconfig.dts.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (d) => fail(ts.flattenDiagnosticMessageText(d.messageText, '\n')),
});
const program = ts.createProgram({ rootNames: typed.map(srcFile), options: parsed.options });
const checker = program.getTypeChecker();

const resolve = (symbol) =>
  symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;

const exportsOf = (name) => {
  const source = program.getSourceFile(srcFile(name));
  if (!source) fail(`src/${name}.ts not found.`);
  return checker.getExportsOfModule(checker.getSymbolAtLocation(source));
};

// An entry bundled on its own mustn't reach the elements: its .d.ts would
// declare a second copy of their classes.
for (const name of bundled.filter((n) => n !== SHARED)) {
  const own = ts.createProgram({ rootNames: [srcFile(name)], options: parsed.options });
  const element = own.getSourceFiles().find((f) => f.fileName.includes('/src/components/'));
  if (element) {
    fail(
      `src/${name}.ts reaches ${relative(root, element.fileName)}, so it can't be bundled ` +
        `on its own. Take it out of dts-bundle.config.cjs and this script will write it ` +
        `as a re-export of ${SHARED}.d.ts.`,
    );
  }
}

const shared = new Map(exportsOf(SHARED).map((s) => [s.name, resolve(s)]));

for (const name of reexported) {
  const values = [];
  const types = [];
  for (const symbol of exportsOf(name)) {
    const target = resolve(symbol);
    if (shared.get(symbol.name) !== target) {
      fail(
        `src/${name}.ts exports ${symbol.name}, which src/${SHARED}.ts doesn't. Export it ` +
          `from src/${SHARED}.ts too, or, if ${name} has no elements in it, bundle it on ` +
          `its own in dts-bundle.config.cjs.`,
      );
    }
    const typeOnly = symbol.declarations?.some((d) => ts.isTypeOnlyImportOrExportDeclaration(d));
    (target.flags & ts.SymbolFlags.Value && !typeOnly ? values : types).push(symbol.name);
  }

  const from = `'./${SHARED}.js'`;
  const lines = [
    `// affect-kit/${name}. The element classes and their globals are declared`,
    `// once, in ${SHARED}.d.ts, so every entry hands out the same classes.`,
  ];
  if (values.length) lines.push(`export { ${values.join(', ')} } from ${from};`);
  if (types.length) lines.push(`export type { ${types.join(', ')} } from ${from};`);
  if (!values.length && !types.length) lines.push(`export {} from ${from};`);

  writeFileSync(join(root, 'dist', `${name}.d.ts`), `${lines.join('\n')}\n`);
  console.log(`Writing src/${name}.ts -> dist/${name}.d.ts (re-exports ${SHARED}.d.ts)`);
}
