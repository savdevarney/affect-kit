// See https://svelte.dev/docs/kit/types#app.d.ts
import type { Rating } from 'affect-kit/core';
import type { HTMLAttributes } from 'svelte/elements';

declare global {
	namespace App {}
}

/**
 * affect-kit's web components, typed for Svelte templates. Like Angular's CUSTOM_ELEMENTS_SCHEMA,
 * but typed: each element lists the attributes Affectful sets.
 */
declare module 'svelte/elements' {
	export interface SvelteHTMLElements {
		'affect-kit-rater': Omit<HTMLAttributes<HTMLElement>, 'onchange'> & {
			'color-mode'?: 'background' | 'words';
			theme?: 'light' | 'dark' | 'auto';
			'hide-submit'?: boolean;
			'chips-hint'?: string;
			onchange?: (event: CustomEvent<Rating>) => void;
			/** Once, when the words first show. */
			onreveal?: (event: CustomEvent<void>) => void;
		};
		'affect-kit-face': HTMLAttributes<HTMLElement> & {
			v?: number;
			a?: number;
			animated?: boolean | 'false';
			theme?: 'light' | 'dark' | 'auto';
		};
	}
}

export {};
