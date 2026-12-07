import { defineConfig } from 'vitest/config';

// No plugin: a client-only Effect UI app is plain TypeScript. (HtmlServerVite, for server rendering
// and prerendering, ships inside `effect` and isn't used here.)
export default defineConfig({
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'happy-dom',
		setupFiles: ['fake-indexeddb/auto'],
	},
});
