import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
	// The launch gate (#lib/areas/areas.ts, SUGGEST_UNGRADED): on in dev and tests; a production build
	// has it off unless VITE_SUGGEST_UNGRADED=true. The deployed app never sets it.
	define: {
		'import.meta.env.VITE_SUGGEST_UNGRADED': JSON.stringify(process.env.VITE_SUGGEST_UNGRADED ?? (mode === 'production' ? 'false' : 'true')),
	},
	plugins: [
		// SvelteKit 3 takes the Svelte config here; there's no svelte.config.js.
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true),
			},
			// Static files only: every page is prerendered as an empty shell (+layout.ts), and the app
			// reads the person's entries from IndexedDB in the browser. Nothing runs on a server.
			adapter: adapter({ fallback: '404.html' }),
			csp: {
				mode: 'hash',
				directives: {
					// No fetches, fonts or images from anywhere else; the app's own /api/read (Read with Jev,
					// off by default) is 'self'. The one outside link, the help lines, is a plain <a>.
					'default-src': ['self'],
					// The note model runs as WebAssembly (onnxruntime-web), which needs wasm-unsafe-eval.
					// Turnstile, for Read with Jev: loaded only once that switch is on (#lib/areas/jev-client.ts).
					'script-src': ['self', 'wasm-unsafe-eval', 'https://challenges.cloudflare.com'],
					'frame-src': ['https://challenges.cloudflare.com'],
					'worker-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:'],
					'connect-src': ['self'],
					'frame-ancestors': ['none'],
					'form-action': ['self'],
					'base-uri': ['self'],
					'object-src': ['none'],
				},
			},
		}),
	],
	test: {
		projects: [
			// Pure TypeScript: the safety check, the store, export and import.
			{ extends: true, test: { name: 'unit', include: ['src/**/*.test.ts'], exclude: ['src/**/*.dom.test.ts', 'src/**/*.eval.test.ts'], setupFiles: ['fake-indexeddb/auto'] } },
			// The grade of the note readers on eval/: its own job (`pnpm eval`), so a reader below the bar
			// shows red without holding up a deploy.
			{ extends: true, test: { name: 'eval', include: ['src/**/*.eval.test.ts', 'eval/**/*.eval.test.ts'] } },
		],
	},
}));
