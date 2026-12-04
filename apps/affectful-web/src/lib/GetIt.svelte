<!--
	Getting it on your phone (board AffectfulSite). On a desktop: both phones' steps and a QR code that
	opens the app's address. On a phone: that phone's steps first, with "Open Affectful", and the other
	phone's steps a tap away. The platform is read in the browser after load; the prerendered page shows
	the desktop version, so it works without script.
-->
<script lang="ts">
	import { renderSVG } from 'uqr';
	import { APP_HOST, APP_URL, strings } from './strings.ts';

	const g = strings.get;
	// Drawn at build time: the page ships the QR code as SVG and no QR library.
	const qr = renderSVG(APP_URL, { whiteColor: 'transparent', blackColor: 'currentColor', border: 1 });

	type Platform = 'iphone' | 'android' | 'desktop';
	let platform = $state<Platform>('desktop');
	let showOther = $state(false);
	$effect(() => {
		const ua = navigator.userAgent;
		platform = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone' : /Android/.test(ua) ? 'android' : 'desktop';
	});

	type Step = readonly [string, string, string];
</script>

{#snippet steps(list: readonly Step[])}
	<ol class="steps">
		{#each list as [before, strong, after], i (i)}
			<li><span class="n">{i + 1}</span><span>{before}{#if strong}<strong>{strong}</strong>{/if}{after}</span></li>
		{/each}
	</ol>
{/snippet}

{#if platform === 'desktop'}
	<div class="desktop">
		<section class="phone-card" aria-labelledby="iphone">
			<h3 id="iphone">{g.iphone.title}</h3>
			{@render steps(g.iphone.steps)}
			<p class="keeps">{g.iphone.keeps}</p>
		</section>
		<section class="phone-card" aria-labelledby="android">
			<h3 id="android">{g.android.title}</h3>
			{@render steps(g.android.steps)}
		</section>
		<figure class="qr">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- generated at build time from a constant URL -->
			{@html qr}
			<figcaption>{g.scan}<br /><strong>{APP_HOST}</strong></figcaption>
		</figure>
	</div>
{:else}
	<section class="phone-card mine" aria-labelledby="mine">
		<h3 id="mine">{g.phoneTitle}</h3>
		{@render steps(platform === 'iphone' ? g.phoneIphone : g.phoneAndroid)}
		<a class="open" href={APP_URL}>{g.openApp}</a>
		<p class="other">
			{platform === 'iphone' ? g.otherAndroid : g.otherIphone}
			<button type="button" onclick={() => (showOther = !showOther)} aria-expanded={showOther}>{g.seeSteps}</button>
		</p>
		{#if showOther}
			{@render steps(platform === 'iphone' ? g.android.steps : g.iphone.steps)}
		{/if}
		{#if platform === 'iphone'}<p class="keeps">{g.iphone.keeps}</p>{/if}
	</section>
{/if}

<style>
	.desktop {
		display: grid;
		grid-template-columns: 1fr 1fr auto;
		gap: 1.5rem;
		align-items: start;

		@media (width < 56rem) {
			grid-template-columns: 1fr;
		}
	}

	.phone-card {
		padding: 1.5rem;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);

		& h3 {
			margin: 0 0 0.75rem;
			font-size: 1.375rem;
		}
	}

	.steps {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;

		& li {
			display: grid;
			grid-template-columns: 1.75rem 1fr;
			align-items: baseline;
		}
	}

	.n {
		display: inline-grid;
		place-items: center;
		inline-size: 1.5rem;
		block-size: 1.5rem;
		border-radius: 50%;
		background: var(--ink);
		color: var(--surface);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.keeps {
		margin-block: 1rem 0;
		font-size: 0.875rem;
		color: var(--ink-soft);
	}

	.qr {
		display: grid;
		justify-items: center;
		gap: 0.5rem;
		margin: 0;
		color: var(--ink);

		& :global(svg) {
			inline-size: 9rem;
			block-size: 9rem;
			padding: 0.5rem;
			border-radius: 8px;
			background: var(--card);
			box-shadow: inset 0 0 0 1px var(--line);
		}

		& figcaption {
			font-size: 0.8125rem;
			text-align: center;
			color: var(--ink-soft);
		}
	}

	.open {
		display: grid;
		place-items: center;
		min-block-size: 54px;
		margin-block-start: 1.25rem;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		font-weight: 600;
		text-decoration: none;
	}

	.other {
		margin-block: 1rem 0.5rem;
		font-size: 0.9375rem;
		color: var(--ink-soft);

		& button {
			min-block-size: 44px;
			border: 0;
			background: none;
			color: var(--ink);
			font: inherit;
			text-decoration: underline;
			cursor: pointer;
		}
	}
</style>
