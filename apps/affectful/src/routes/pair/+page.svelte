<!--
	P3, a feeling and an area together (board PairPage): how many check-ins had both, beside the
	totals, and the check-ins themselves. Logged together means only that: the same check-in.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { strings } from '#lib/strings.ts';
	import { loadCheckIns, today } from '#lib/log/checkins.svelte.ts';
	import { feelingStats, pairStats } from '#lib/log/stats.ts';
	import PageHead from '#lib/log/PageHead.svelte';
	import Strip from '#lib/log/Strip.svelte';
	import Entry from '#lib/log/Entry.svelte';
	import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
	import { feelingChipCss } from '#lib/checkin/chip.ts';
	import { theme } from '#lib/theme.svelte.ts';
	import { areaLabel } from '#lib/areas/areas.ts';

	const p = strings.pair;
	const checkIns = loadCheckIns();
	const now = today();

	const feeling = $derived(page.url.searchParams.get('w') ?? '');
	const area = $derived(page.url.searchParams.get('a') ?? '');
	const stats = $derived(pairStats(checkIns.list, feeling, area, now));
	// The other areas this feeling was logged with, to step between pairs.
	const areas = $derived(feelingStats(checkIns.list, feeling, now).areas.map((x) => x.name));
	const enc = encodeURIComponent;
	const label = $derived(EMOTION_LABELS[feeling as keyof typeof EMOTION_LABELS]);
	const color = $derived(label ? vaColor(label.v, label.a) : 'var(--ink)');
</script>

<svelte:head><title>{feeling} {p.and} {areaLabel(area)} · {strings.app.name}</title></svelte:head>

<PageHead
	back={feeling}
	backHref="/feeling?w={enc(feeling)}"
	label="Choose a pair"
	options={areas}
	current={area}
	href={(a) => `/pair?w=${enc(feeling)}&a=${enc(a)}`}
	show={areaLabel}
/>

<p class="pair"><a class="chip" href="/feeling?w={enc(feeling)}" style={feelingChipCss(feeling, 1, theme.current)}>{feeling}</a> <span>{p.and}</span> <a class="tab" href="/area?a={enc(area)}">{areaLabel(area)}</a></p>
{#if checkIns.loaded}
	<h1>{p.headline(stats.n)}</h1>
	<p>{p.context(stats.total, stats.days, stats.ofDays)}</p>

	<Strip cells={stats.strip} label="{feeling} and {areaLabel(area)}, day by day" caption={p.stripCaption} {color} />

	{#if stats.checkIns.length}
		<section>
			<h2>{p.list}</h2>
			<ol class="page">
				{#each stats.checkIns as c (c.id)}<Entry checkIn={c} showDay />{/each}
			</ol>
		</section>
	{/if}
	<p class="footnote">{p.footnote}</p>
{/if}

<style>
	.pair {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-block: 1rem 0;

		& a {
			color: var(--ink);
		}

		& span {
			color: var(--ink-3);
		}

		/* A feeling always looks like a feeling: its own chip. */
		& .chip {
			display: inline-flex;
			align-items: center;
			min-block-size: 36px;
			padding-inline: 14px;
			border-radius: 999px;
			text-decoration: none;
		}

		& .tab {
			padding: 2px 10px;
			border-radius: 8px;
			background: var(--card);
			box-shadow: inset 0 0 0 1px var(--dots);
			text-decoration: none;
		}
	}

	h1 {
		margin-block: 0.5rem;
	}

	section {
		margin-block-start: var(--section);

		& h2 {
			margin: 0 0 0.75rem;
			font-size: 1.375rem;
		}
	}

	.page {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.footnote {
		margin-block: var(--section);
		font-size: 0.8125rem;
		color: var(--ink-3);
	}
</style>
