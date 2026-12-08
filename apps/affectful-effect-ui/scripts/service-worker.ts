// Builds dist/service-worker.js after `vite build`, with the list of files to precache and a version
// written in. This is what SvelteKit's `$app/manifest` and `$app/env` did for the Svelte app.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

import { precacheUrls, versionOf } from './files.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');

const files = readdirSync(dist, { recursive: true, withFileTypes: true })
	.filter((entry) => entry.isFile())
	.map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'));
const urls = precacheUrls(files);
const urlToFile = new Map(files.map((file) => [precacheUrls([file])[0], file]));
const version = versionOf(urls.map((url) => [url, readFileSync(join(dist, urlToFile.get(url)!))] as const));

await build({
	configFile: false,
	root,
	logLevel: 'warn',
	publicDir: false,
	define: { APP_FILES_JSON: JSON.stringify(JSON.stringify(urls)), APP_VERSION: JSON.stringify(version) },
	build: {
		outDir: dist,
		emptyOutDir: false,
		copyPublicDir: false,
		// A classic script, as SvelteKit builds it, so every browser that runs the app can install it.
		lib: { entry: join(root, 'src/service-worker/index.ts'), formats: ['iife'], name: 'affectfulServiceWorker', fileName: () => 'service-worker.js' },
	},
});
console.log(`service-worker.js: ${urls.length} files, version ${version}`);
