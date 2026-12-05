// The system's light or dark, as a rune: like an Angular signal over a media query.
import { MediaQuery } from 'svelte/reactivity';
import type { ResolvedTheme } from 'affect-kit/core';

const dark = new MediaQuery('(prefers-color-scheme: dark)', false);

export const theme = {
	get current(): ResolvedTheme {
		return dark.current ? 'dark' : 'light';
	},
};
