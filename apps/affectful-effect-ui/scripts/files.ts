// Which built files the service worker precaches, and the cache version. Pure, so it's tested
// against a list of paths rather than a real build.
import { createHash } from 'node:crypto';

/** Paths relative to dist/, with `/` separators. */
export function precacheUrls(files: ReadonlyArray<string>): Array<string> {
	return files
		.filter((file) => !NEVER.some((skip) => skip(file)))
		.map((file) => {
			// A prerendered page is served at its path, not its file name: weeks.html is /weeks.
			if (file === 'index.html') return '/';
			if (file.endsWith('.html')) return `/${file.slice(0, -'.html'.length)}`;
			return `/${file}`;
		})
		.sort();
}

const NEVER: ReadonlyArray<(file: string) => boolean> = [
	// Cloudflare reads these as config and never serves them, so precaching one fails the whole install.
	(file) => file === '_headers' || file === '_redirects',
	// The worker itself.
	(file) => file === 'service-worker.js',
	// The note model and its WASM runtime: fetched on first use into their own cache, never at install.
	(file) => file.startsWith('model/') || file.endsWith('.wasm'),
	// The 404 page is served for unknown paths, not requested by its name.
	(file) => file === '404.html',
];

/** A version that changes whenever any precached file's contents do. */
export function versionOf(contents: ReadonlyArray<readonly [url: string, bytes: Uint8Array]>): string {
	const hash = createHash('sha256');
	for (const [url, bytes] of [...contents].sort(([a], [b]) => a.localeCompare(b))) hash.update(url).update(bytes);
	return hash.digest('hex').slice(0, 16);
}
