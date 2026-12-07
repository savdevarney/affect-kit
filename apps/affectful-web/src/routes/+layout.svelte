<script lang="ts">
	// Self-hosted fonts, as in the app: Vite bundles the woff2 files, so no font service is asked.
	import '@fontsource-variable/fraunces/soft.css';
	import '@fontsource-variable/fraunces/soft-italic.css';
	import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
	import '../app.css';
	import { page } from '$app/state';
	import { strings, FIND_HELPLINE } from '#lib/strings.ts';

	let { children } = $props();
	const f = strings.footer;
</script>

<svelte:head>
	<title>{strings.title}</title>
	<meta name="description" content={strings.description} />
	<!-- One address for search engines: www.affectful.com serves the same pages. -->
	<link rel="canonical" href={`https://affectful.com${page.url.pathname}`} />
	<!-- The share preview: the rater, a week and the words view, from demo data. -->
	<meta property="og:title" content={strings.title} />
	<meta property="og:description" content={strings.description} />
	<meta property="og:url" content="https://affectful.com/" />
	<meta property="og:image" content="https://affectful.com/og.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="750" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<header class="top">
	<a class="wordmark" href="/">{strings.name}</a>
	<nav aria-label="Site">
		<a href="/#how">{strings.nav.how}</a>
		<a href="/#privacy">{strings.nav.privacy}</a>
		<a class="get" href="/#get">{strings.nav.get}</a>
	</nav>
</header>

<main>{@render children()}</main>

<footer class="foot">
	<a class="wordmark" href="/">{strings.name}</a>
	<p>{f.notMedical} <a href={FIND_HELPLINE} rel="noopener noreferrer">{f.findHelpline}</a>.</p>
	<p class="links"><a href="/privacy">{f.privacy}</a> · {f.madeBy}</p>
	<p>{f.credit.before}<a href={f.credit.href} rel="noopener noreferrer">{f.credit.link}</a>{f.credit.after}</p>
</footer>

<style>
	.top {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		max-inline-size: 72rem;
		margin-inline: auto;
		padding: 1rem var(--gutter);
	}

	.wordmark {
		margin-inline-end: auto;
		font-family: var(--serif);
		font-variation-settings: var(--soft);
		font-style: italic;
		font-size: 1.5rem;
		color: var(--ink);
		text-decoration: none;
	}

	nav {
		display: flex;
		align-items: center;
		gap: 1.25rem;

		& a {
			color: var(--ink-soft);
			text-decoration: none;
		}

		& .get {
			padding: 0.5rem 1rem;
			border-radius: 999px;
			background: var(--ink);
			color: var(--surface);
			font-weight: 600;
		}

		/* On a phone the page itself leads with getting it, so the nav keeps only the wordmark. */
		@media (width < 48rem) {
			display: none;
		}
	}

	main {
		max-inline-size: 72rem;
		margin-inline: auto;
		padding: 0 var(--gutter);
	}

	.foot {
		max-inline-size: 72rem;
		margin: 4rem auto 0;
		padding: 2rem var(--gutter) calc(2rem + env(safe-area-inset-bottom));
		border-block-start: 1px solid var(--line);
		color: var(--ink-soft);
		font-size: 0.9375rem;

		& p {
			margin-block: 0.5rem;
		}

		& a {
			color: var(--ink);
		}
	}
</style>
