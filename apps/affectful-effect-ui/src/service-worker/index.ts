/// <reference lib="webworker" />
/**
 * Offline: the whole app is static, so the worker caches every built file, static asset and
 * prerendered page at install, and answers from the cache first. Entries live in IndexedDB, not
 * here, so nothing a person wrote ever passes through the cache.
 *
 * Ported unchanged from the Svelte app's worker. SvelteKit handed that one its file list and
 * version through `$app/manifest` and `$app/env`; here scripts/service-worker.ts writes both in
 * at build time, from the files the build actually wrote.
 *
 * Plain browser APIs, not Effect: a service worker is its own small program with its own event
 * loop, and `event.waitUntil` / `respondWith` take Promises.
 */
import { MODEL_VERSION } from '../../../affectful/src/lib/areas/model-version.ts';

declare const self: ServiceWorkerGlobalScope;
/** Every URL to precache, from the build, as JSON (a define can only carry a string safely). */
declare const APP_FILES_JSON: string;
const APP_FILES: ReadonlyArray<string> = JSON.parse(APP_FILES_JSON);
/** Changes whenever any built file does, so each build gets a fresh cache. */
declare const APP_VERSION: string;

const CACHE = `affectful-${APP_VERSION}`;
// The note model (/model/<version>/ and its WASM runtime): never precached, so installing stays
// light. Fetched once there's a saved check-in, then kept in its own cache, which an app update
// leaves alone (the model's version is in its path).
const MODEL_CACHE = 'affectful-model';

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(APP_FILES))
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
				// Offline and not cached: the home page will do. Every known path is cached, so this
				// is only for a mistyped or very old link.
				return (await cache.match('/')) ?? Response.error();
			}
		})(),
	);
});
