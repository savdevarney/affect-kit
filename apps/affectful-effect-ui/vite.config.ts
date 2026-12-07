import { plugin as effectUiServer } from 'effect/ui/html/HtmlServerVite';
import { defineConfig } from 'vitest/config';

// HtmlServerVite renders pages on the server in `vite dev` and prerenders them to HTML in `vite build`
// (src/entry.server.ts lists the paths). It ships inside `effect`; there's no separate plugin.
export default defineConfig(({ mode }) => ({
	// The Svelte app's static files (icons, manifest, robots, _headers, the demo), shared until the
	// cutover moves this app into apps/affectful.
	publicDir: '../affectful/static',
	// The launch gate (areas.ts, SUGGEST_UNGRADED), as the Svelte app sets it: on in dev and tests; a
	// production build has it off unless VITE_SUGGEST_UNGRADED=true.
	define: {
		'import.meta.env.VITE_SUGGEST_UNGRADED': JSON.stringify(process.env.VITE_SUGGEST_UNGRADED ?? (mode === 'production' ? 'false' : 'true')),
	},
	plugins: [effectUiServer({ entry: '/src/entry.server.ts' })],
	test: {
		include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
		environment: 'happy-dom',
		setupFiles: ['fake-indexeddb/auto'],
	},
}));
