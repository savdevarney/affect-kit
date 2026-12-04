<script lang="ts">
	// Self-hosted fonts: Vite bundles the woff2 files, so no font CDN is ever asked.
	import '@fontsource-variable/fraunces/soft.css';
	import '@fontsource-variable/fraunces/soft-italic.css';
	import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
	import '../app.css';
	import { page } from '$app/state';
	import { strings } from '#lib/strings.ts';
	import { IndexedDbEntryStore } from '#lib/storage/store.ts';
	import { setStore } from '#lib/storage/context.ts';

	let { children } = $props();

	// The one store for this device. Pages get it with getStore().
	setStore(new IndexedDbEntryStore());

	// The four places in the log (board AppMap); the check-in starts from any of them.
	const tabs = [
		{ href: '/', label: strings.nav.log },
		{ href: '/weeks', label: strings.nav.weeks },
		{ href: '/month', label: strings.nav.month },
		{ href: '/words', label: strings.nav.words },
	];
	const inCheckin = $derived(page.url.pathname.startsWith('/checkin'));
	// Detail pages (a feeling, an area, a pair, an entry) belong to the Log tab.
	const tabOf = (path: string) => (['/weeks', '/month', '/words', '/settings'].includes(path) ? path : '/');
	// "+ Check in" floats over the four tabs, always one tap away; detail pages and Settings stay uncrowded.
	const onTab = $derived(tabs.some((tab) => tab.href === page.url.pathname));
</script>

<svelte:head>
	<title>{strings.app.name}</title>
	<meta name="description" content={strings.app.description} />
</svelte:head>

<!-- The check-in is a flow of its own, with its own close button. -->
{#if !inCheckin}
	<header class="top">
		<a class="wordmark" href="/">{strings.app.name.toLowerCase()}</a>
		<a href="/settings" aria-current={page.url.pathname === '/settings' ? 'page' : undefined}>{strings.nav.settings}</a>
	</header>
{/if}

<main class:with-tabs={!inCheckin}>
	{@render children()}
</main>

{#if onTab}
	<a class="checkin" href="/checkin">+ {strings.nav.checkIn}</a>
{/if}

{#if !inCheckin}
	<nav class="tabs" aria-label="Log">
		{#each tabs as tab (tab.href)}
			<a href={tab.href} aria-current={tabOf(page.url.pathname) === tab.href ? 'page' : undefined}>{tab.label}</a>
		{/each}
	</nav>
{/if}

<style>
	.top a.wordmark {
		margin-inline-end: auto;
		font-family: var(--serif);
		font-variation-settings: var(--soft);
		font-style: italic;
		font-size: 1.375rem;
		color: var(--ink);
	}

	.top {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		padding: 0.5rem var(--gutter);
		padding-block-start: calc(0.5rem + env(safe-area-inset-top));
		border-block-end: 1px solid var(--line);
	}

	.top a,
	.tabs a {
		display: inline-grid;
		place-items: center;
		min-block-size: 44px;
		color: var(--ink-soft);
		text-decoration: none;

		&[aria-current='page'] {
			color: var(--ink);
			font-weight: 600;
		}
	}

	.tabs {
		position: fixed;
		inset-inline: 0;
		inset-block-end: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		padding: 4px var(--gutter) calc(4px + env(safe-area-inset-bottom));
		border-block-start: 1px solid var(--line);
		background: var(--surface);
	}

	.checkin {
		position: fixed;
		inset-inline-end: max(16px, calc((100vw - 40rem) / 2));
		inset-block-end: calc(52px + 16px + env(safe-area-inset-bottom));
		z-index: 2;
		display: grid;
		place-items: center;
		min-block-size: 52px;
		padding-inline: 1.5rem;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		font-weight: 600;
		text-decoration: none;
		box-shadow: 0 6px 18px color-mix(in srgb, var(--ink) 22%, transparent);
	}

	main.with-tabs {
		/* Room for the tabs and the floating check-in, so the last entry clears both. */
		padding-block-end: calc(9rem + env(safe-area-inset-bottom));
	}

	main {
		max-inline-size: 40rem;
		margin-inline: auto;
		padding: 1.5rem var(--gutter) calc(2rem + env(safe-area-inset-bottom));
	}
</style>
