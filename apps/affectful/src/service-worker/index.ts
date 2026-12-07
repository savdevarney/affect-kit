/**
 * Offline: the whole app is static, so the worker caches every built file, static asset and
 * prerendered page at install, and answers from the cache first. Entries live in IndexedDB, not
 * here, so nothing a person wrote ever passes through the cache.
 *
 * SvelteKit 3: `$app/manifest` lists the files (it replaces `$service-worker`'s build/files/prerendered),
 * `$app/env` gives the version, and `$app/service-worker` gives `self` typed as the worker's scope.
 */
import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { self } from '$app/service-worker';
import { MODEL_VERSION } from '#lib/areas/model-version.ts';

const CACHE = `affectful-${version}`;
// The note model (/model/<version>/ and its WASM runtime): never precached, so installing stays
// light. Fetched once there's a saved check-in, then kept in its own cache, which an app update
// leaves alone (the model's version is in its path).
const MODEL_CACHE = 'affectful-model';
// Paths in the manifest are relative to the base path, with no leading slash.
const toUrl = (path: string) => `/${path.replace(/^\//, '')}`;
// Vite also emits onnxruntime's WASM under _app/ (the worker's bundle names it); the worker loads
// the /model/ort/ copy instead, so that one is never precached either.
// `_headers` and `_redirects` are Cloudflare config: they sit in static/ so they get deployed, but
// Cloudflare never serves them (they 404). One failed response rejects the whole `cache.addAll`,
// so listing them would stop the worker from installing.
const CONFIG_FILES = new Set(['/_headers', '/_redirects']);
const APP = [...immutable, ...assets, ...prerendered]
	.map(({ path }) => toUrl(path))
	.filter((url) => !url.startsWith('/model/') && !url.endsWith('.wasm') && !CONFIG_FILES.has(url));

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(APP))
			.then(() => self.skipWaiting()),
	);
});

// A new model version lives at a new path; the old one's files (about 23 MB) go once this app no
// longer reads them. The WASM runtime under /model/ort/ is shared and stays.
async function dropOldModels() {
	const cache = await caches.open(MODEL_CACHE);
	const keep = (path: string) => path.startsWith(`/model/${MODEL_VERSION}/`) || path.startsWith('/model/ort/');
	for (const request of await cache.keys()) if (!keep(new URL(request.url).pathname)) await cache.delete(request);
}

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== MODEL_CACHE).map((key) => caches.delete(key))))
			.then(dropOldModels)
			.then(() => self.clients.claim()),
	);
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;

	if (url.pathname.startsWith('/model/')) {
		event.respondWith(
			(async () => {
				const cache = await caches.open(MODEL_CACHE);
				const hit = await cache.match(url.pathname);
				if (hit) return hit;
				const res = await fetch(request);
				if (res.ok) await cache.put(url.pathname, res.clone());
				return res;
			})(),
		);
		return;
	}

	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);
			// A page is cached under its prerendered path ("/settings"), with or without a trailing slash.
			const hit = (await cache.match(url.pathname)) ?? (await cache.match(url.pathname.replace(/\/$/, '') || '/'));
			if (hit) return hit;
			try {
				return await fetch(request);
			} catch {
				// Offline and not cached: any page's shell will do, since every page renders in the browser.
				return (await cache.match('/')) ?? Response.error();
			}
		})(),
	);
});
