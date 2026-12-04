<!-- P2, one feeling over the last six weeks (board FeelingPage). Counts beside totals; nothing ranked. -->
<script lang="ts">
	import { page } from '$app/state';
	import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
	import { strings } from '#lib/strings.ts';
	import { loadCheckIns, today } from '#lib/log/checkins.svelte.ts';
	import { feelingStats, namesIn } from '#lib/log/stats.ts';
	import PageHead from '#lib/log/PageHead.svelte';
	import Strip from '#lib/log/Strip.svelte';
	import Counts from '#lib/log/Counts.svelte';
	import Phrases from '#lib/log/Phrases.svelte';
	import { areaLabel } from '#lib/areas/areas.ts';

	const f = strings.feeling;
	const checkIns = loadCheckIns();
	const now = today();

	const name = $derived(page.url.searchParams.get('w') ?? '');
	const stats = $derived(feelingStats(checkIns.list, name, now));
	const names = $derived(namesIn(checkIns.list, now));
	const label = $derived(EMOTION_LABELS[name as keyof typeof EMOTION_LABELS]);
	const color = $derived(label ? vaColor(label.v, label.a) : 'var(--ink)');
	const enc = encodeURIComponent;
</script>

<svelte:head><title>{name} · {strings.app.name}</title></svelte:head>

<PageHead label="Choose a feeling" options={names.feelings} current={name} href={(n) => `/feeling?w=${enc(n)}`} />

<h1>{name}</h1>
{#if checkIns.loaded}
	<p>{f.named(stats.n, stats.total, stats.days, stats.ofDays)}</p>
	{#if stats.n}<p class="small-caps">{f.levels(...stats.levels)}</p>{/if}

	<Strip cells={stats.strip} label="{name}, day by day" caption={f.stripCaption} {color} leveled />

	<Counts
		title={f.withAreas}
		note={f.countsNote}
		items={stats.areas}
		href={(area) => `/pair?w=${enc(name)}&a=${enc(area)}`}
		aria={(item) => `${areaLabel(item.name)}, ${strings.log.count(item.n)} with both`}
		show={areaLabel}
	/>
	<Phrases phrases={stats.phrases} />
	<Counts title={f.alongside} items={stats.others} href={(other) => `/feeling?w=${enc(other)}`} aria={(item) => `${item.name}, ${strings.log.count(item.n)}`} />
{/if}

<style>
	h1 {
		margin-block: 1rem 0.5rem;
	}

	p {
		margin-block: 0.25rem;
	}
</style>
