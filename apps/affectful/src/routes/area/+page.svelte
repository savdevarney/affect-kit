<!-- P1, one area over the last six weeks (board AreaPage). Counts beside totals; nothing ranked. -->
<script lang="ts">
	import { page } from '$app/state';
	import { strings } from '#lib/strings.ts';
	import { loadCheckIns, today } from '#lib/log/checkins.svelte.ts';
	import { areaStats, namesIn } from '#lib/log/stats.ts';
	import PageHead from '#lib/log/PageHead.svelte';
	import Strip from '#lib/log/Strip.svelte';
	import Counts from '#lib/log/Counts.svelte';
	import Phrases from '#lib/log/Phrases.svelte';
	import Entry from '#lib/log/Entry.svelte';
	import { areaLabel } from '#lib/areas/areas.ts';

	const a = strings.area;
	const checkIns = loadCheckIns();
	const now = today();

	const name = $derived(page.url.searchParams.get('a') ?? '');
	const stats = $derived(areaStats(checkIns.list, name, now));
	const names = $derived(namesIn(checkIns.list, now));
	const enc = encodeURIComponent;
	let all = $state(false);
</script>

<svelte:head><title>{areaLabel(name)} · {strings.app.name}</title></svelte:head>

<PageHead label="Choose an area" options={names.areas} current={name} href={(n) => `/area?a=${enc(n)}`} show={areaLabel} />

<h1>{areaLabel(name)}</h1>
{#if checkIns.loaded}
	<p>{a.mentioned(stats.n, stats.total, stats.days, stats.ofDays)}</p>

	<Strip cells={stats.strip} label="{areaLabel(name)}, day by day" caption="{a.stripKey.mentioned} · {a.stripKey.without} · {a.stripKey.blank}" />

	<Counts
		title={a.withFeelings}
		note={a.together}
		items={stats.feelings}
		href={(feeling) => `/pair?w=${enc(feeling)}&a=${enc(name)}`}
		aria={(item) => `${item.name}, ${strings.log.count(item.n)} with both`}
	/>
	<Phrases phrases={stats.phrases} />

	{#if stats.latest.length}
		<section>
			<div class="latest-head">
				<h2>{a.latest}</h2>
				{#if stats.latest.length > 3 && !all}<button type="button" onclick={() => (all = true)}>{a.seeAll(stats.latest.length)}</button>{/if}
			</div>
			<ol class="page">
				{#each all ? stats.latest : stats.latest.slice(0, 3) as c (c.id)}<Entry checkIn={c} showDay />{/each}
			</ol>
		</section>
	{/if}
{/if}

<style>
	h1 {
		margin-block: 1rem 0.5rem;
	}

	p {
		margin-block: 0.25rem;
	}

	section {
		margin-block-start: var(--section);
	}

	.latest-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;

		& h2 {
			margin: 0 0 0.75rem;
			font-size: 1.375rem;
		}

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

	.page {
		margin: 0;
		padding: 0;
		list-style: none;
	}
</style>
