<!--
	The edges (board Edges): feelings on the left, areas on the right, and a thin curve between two
	that were logged in the same check-in, in the feeling's colour, darker for more check-ins
	("curved and thin"). The 8 most-named feelings by default, all on request; areas ordered so curves
	cross less. Tap either side to trace it and list its pairs. Logged together means only that. The
	table form lists every pair with its count.
-->
<script lang="ts">
	import { strings } from '#lib/strings.ts';
	import { loadCheckIns, today } from '#lib/log/checkins.svelte.ts';
	import { edgeLayout, edges } from '#lib/log/stats.ts';
	import { areaLabel } from '#lib/areas/areas.ts';
	import { EMOTION_LABELS, vaColor } from 'affect-kit/core';

	const e = strings.views.edges;
	const checkIns = loadCheckIns();
	const now = today();

	const data = $derived(edges(checkIns.list, now));
	let pick = $state<{ side: 'feeling' | 'area'; name: string } | null>(null);
	let table = $state(false);
	// The 8 most-named feelings by default (too dense); every one on request.
	const LIMIT = 8;
	let showAll = $state(false);
	const layout = $derived(edgeLayout(data, showAll ? null : LIMIT));

	const ROW = 44;
	const height = $derived(Math.max(layout.feelings.length, layout.areas.length) * ROW);
	const yOf = (list: string[], name: string) => {
		// Each column is centred in the figure's height.
		const offset = (height - list.length * ROW) / 2;
		return offset + list.indexOf(name) * ROW + ROW / 2;
	};
	const max = $derived(Math.max(1, ...layout.edges.map((x) => x.n)));
	const on = (x: { feeling: string; area: string }) => !pick || (pick.side === 'feeling' ? x.feeling === pick.name : x.area === pick.name);
	const rows = $derived(pick ? data.edges.filter(on) : []);
	// Tracing: what the chosen label joins to stays; the rest fades.
	const linked = $derived(new Set(pick ? layout.edges.filter(on).flatMap((x) => [`feeling:${x.feeling}`, `area:${x.area}`]) : []));
	const faded = (side: 'feeling' | 'area', name: string) => pick !== null && !(pick.side === side && pick.name === name) && !linked.has(`${side}:${name}`);
	// A horizontal S-curve: flat at both ends, so it leaves and meets each label level.
	const curve = (y1: number, y2: number) => `M 0 ${y1} C 50 ${y1}, 50 ${y2}, 100 ${y2}`;
	const weight = (n: number) => n / max;
	const enc = encodeURIComponent;
	const dot = (name: string) => {
		const label = EMOTION_LABELS[name as keyof typeof EMOTION_LABELS];
		return label ? vaColor(label.v, label.a) : 'var(--dots)';
	};
	const choose = (side: 'feeling' | 'area', name: string) => (pick = pick?.side === side && pick.name === name ? null : { side, name });
</script>

<svelte:head><title>{e.title} · {strings.app.name}</title></svelte:head>

<div class="head">
	<span class="small-caps">{strings.feeling.period}</span>
	<button type="button" class="toggle" aria-pressed={table} onclick={() => (table = !table)}>{table ? strings.views.chart : strings.views.table}</button>
</div>
<h1>{e.title}</h1>
<p class="caption">{e.caption}</p>

{#if checkIns.loaded && data.edges.length === 0}
	<p class="empty">{strings.views.growing}</p>
{:else if table}
	<table>
		<thead><tr><th scope="col">Feeling</th><th scope="col">Area</th><th scope="col">Check-ins</th></tr></thead>
		<tbody>
			{#each data.edges as x (x.feeling + x.area)}
				<tr><td>{x.feeling}</td><td>{areaLabel(x.area)}</td><td><a href="/pair?w={enc(x.feeling)}&a={enc(x.area)}">{x.n}</a></td></tr>
			{/each}
		</tbody>
	</table>
{:else}
	<figure aria-label={e.title} style:block-size="{height}px">
		<svg class="lines" aria-hidden="true" viewBox="0 0 100 {height}" preserveAspectRatio="none">
			{#each layout.edges as x (x.feeling + x.area)}
				<!-- Thin, in the feeling's colour; the count is carried mostly by opacity. -->
				<path
					d={curve(yOf(layout.feelings, x.feeling), yOf(layout.areas, x.area))}
					stroke={dot(x.feeling)}
					stroke-width={1 + weight(x.n) * 1.5 + (pick && on(x) ? 0.5 : 0)}
					stroke-opacity={pick ? (on(x) ? 0.9 : 0.05) : 0.18 + weight(x.n) * 0.32}
					vector-effect="non-scaling-stroke"
				/>
			{/each}
		</svg>
		<div class="col left">
			{#each layout.feelings as name (name)}
				<button type="button" class:faded={faded('feeling', name)} aria-pressed={pick?.side === 'feeling' && pick.name === name} onclick={() => choose('feeling', name)}>{name}<span class="dot" aria-hidden="true" style:background={dot(name)}></span></button>
			{/each}
		</div>
		<div class="col right">
			{#each layout.areas as name (name)}
				<button type="button" class="tab" class:faded={faded('area', name)} aria-pressed={pick?.side === 'area' && pick.name === name} onclick={() => choose('area', name)}>{areaLabel(name)}</button>
			{/each}
		</div>
	</figure>
	{#if data.feelings.length > LIMIT}
		<button type="button" class="more" onclick={() => ((showAll = !showAll), (pick = null))}>{showAll ? e.showFewer : e.showAll(data.feelings.length)}</button>
	{/if}
	<p class="caption">{e.pick}</p>
{/if}

{#if pick}
	<section aria-live="polite">
		<h2>{pick.side === 'feeling' ? e.loggedWith(pick.name) : e.withFeelings(areaLabel(pick.name))}</h2>
		<ul>
			{#each rows as x (x.feeling + x.area)}
				<li>
					<a href="/pair?w={enc(x.feeling)}&a={enc(x.area)}">
						<span>{pick.side === 'feeling' ? areaLabel(x.area) : x.feeling}</span><span class="n">{x.n} ›</span>
					</a>
				</li>
			{/each}
		</ul>
		<p class="caption">{strings.area.together}</p>
	</section>
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-block-size: 48px;
	}

	.toggle {
		min-block-size: 44px;
		padding-inline: 1rem;
		border: 1.5px solid var(--ink);
		border-radius: 999px;
		background: none;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
	}

	h1 {
		margin-block: 0.5rem;
	}

	.caption {
		font-size: 0.875rem;
		color: var(--ink-soft);
	}

	.empty {
		min-block-size: 10rem;
		padding: 1.5rem;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		color: var(--ink-soft);
	}

	figure {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr auto;
		margin: var(--section) 0 0;
	}

	.lines {
		grid-column: 2;
		grid-row: 1;
		inline-size: 100%;
		block-size: 100%;
		fill: none;

		& path {
			transition:
				stroke-opacity 200ms ease,
				stroke-width 200ms ease;
		}
	}

	.faded {
		opacity: 0.4;
	}

	.col button {
		transition: opacity 200ms ease;
	}

	@media (prefers-reduced-motion: reduce) {
		.lines path,
		.col button {
			transition: none;
		}
	}

	.more {
		min-block-size: 44px;
		margin-block-start: 0.5rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: inherit;
		font-size: 0.9375rem;
		cursor: pointer;
	}

	.col {
		grid-row: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;

		&.left {
			grid-column: 1;
			align-items: end;
		}

		&.right {
			grid-column: 3;
			align-items: start;
		}

		& button {
			block-size: 44px;
			padding-inline: 10px;
			border: 0;
			background: none;
			color: var(--ink);
			font: inherit;
			cursor: pointer;

			&[aria-pressed='true'] {
				font-weight: 700;
				text-decoration: underline;
			}
		}

		& .dot {
			display: inline-block;
			inline-size: 10px;
			block-size: 10px;
			margin-inline-start: 6px;
			border-radius: 50%;
			vertical-align: middle;
		}

		& .tab {
			block-size: 34px;
			margin-block: 5px;
			border-radius: 8px;
			background: var(--card);
			box-shadow: inset 0 0 0 1px var(--dots);
		}
	}

	section {
		margin-block-start: var(--section);

		& h2 {
			margin: 0 0 0.5rem;
			font-size: 1.375rem;
		}
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;

		& a {
			display: flex;
			justify-content: space-between;
			min-block-size: 48px;
			align-items: center;
			border-block-end: 1px solid var(--line);
			color: var(--ink);
			text-decoration: none;
		}
	}

	.n {
		font-weight: 600;
		color: var(--ink-soft);
	}

	table {
		inline-size: 100%;
		margin-block-start: var(--section);
		border-collapse: collapse;

		& th,
		& td {
			padding: 10px 4px;
			border-block-end: 1px solid var(--line);
			text-align: start;
		}

		& th {
			font-size: 0.8125rem;
			color: var(--ink-3);
			font-weight: 600;
		}

		& a {
			color: var(--ink);
		}
	}
</style>
