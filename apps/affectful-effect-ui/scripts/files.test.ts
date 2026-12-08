import { describe, expect, test } from 'vitest';

import { precacheUrls, versionOf } from './files.ts';

describe('the precache list', () => {
	test('pages by path, assets by file, and nothing Cloudflare will refuse', () => {
		expect(
			precacheUrls([
				'index.html',
				'weeks.html',
				'assets/index-abc.js',
				'icon.svg',
				'demo/affectful-demo.json',
				'_headers',
				'service-worker.js',
				'model/minilm-1.3/model.onnx',
				'assets/ort-wasm.wasm',
			]),
		).toEqual(['/', '/assets/index-abc.js', '/demo/affectful-demo.json', '/icon.svg', '/weeks']);
	});

	test('the version changes with any file, not with the order they were read in', () => {
		const a = new Uint8Array([1]);
		const b = new Uint8Array([2]);
		expect(versionOf([['/a', a], ['/b', b]])).toBe(versionOf([['/b', b], ['/a', a]]));
		expect(versionOf([['/a', a], ['/b', b]])).not.toBe(versionOf([['/a', a], ['/b', a]]));
	});
});
