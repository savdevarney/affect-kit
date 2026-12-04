<!--
	Six weeks as a 6 × 7 grid, Monday first: a dot where it was, sized by how strong (feelings), a grey
	dot for a check-in without it, and nothing where there was no check-in. A table view gives the same
	days as text.
-->
<script lang="ts">
	import type { StripCell } from './stats.ts';
	import { strings } from '#lib/strings.ts';

	let {
		cells,
		label,
		caption,
		color = 'var(--ink)',
		leveled = false,
	}: { cells: StripCell[]; label: string; caption: string; color?: string; /** Dots sized by level: a feeling's strip. */ leveled?: boolean } = $props();

	const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
	const dayLabel = (day: string) => new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${day}T12:00:00Z`));
	const t = strings.views.strip;
	const LEVELS = ['a little', 'clearly', 'strongly'];
	const say = (cell: StripCell) =>
		cell.state === 'blank' ? t.blank : cell.state === 'without' ? t.without : leveled ? t.level(LEVELS[cell.level - 1] ?? '') : t.with;
	const title = (cell: StripCell) => `${dayLabel(cell.day)}: ${say(cell)}`;
</script>

<figure aria-label={label}>
	<div class="grid" aria-hidden="true">
		{#each WEEKDAYS as d, i (i)}<span class="head">{d}</span>{/each}
		{#each cells as cell (cell.day)}
			<span class="cell" title={title(cell)}>
				{#if cell.state === 'with'}
					<span class="dot" style:--size="{leveled ? 6 + cell.level * 4 : 12}px" style:background={color}></span>
				{:else if cell.state === 'without'}
					<span class="dot grey"></span>
				{/if}
			</span>
		{/each}
	</div>
	<figcaption>{caption}</figcaption>
</figure>
	<details>
	<summary>{strings.views.table}</summary>
	<table>
		<tbody>
			{#each cells.filter((c) => c.state !== 'blank') as cell (cell.day)}
				<tr><th scope="row">{dayLabel(cell.day)}</th><td>{say(cell)}</td></tr>
			{/each}
		</tbody>
	</table>
</details>

<style>
	figure {
		margin: var(--section) 0 0;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 6px;
	}

	.head {
		font-size: 0.75rem;
		text-align: center;
		color: var(--ink-3);
	}

	.cell {
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: 6px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
	}

	.dot {
		inline-size: var(--size, 8px);
		block-size: var(--size, 8px);
		border-radius: 50%;

		&.grey {
			background: var(--dots);
		}
	}

	details {
		margin-block-start: 0.25rem;
	}

	figcaption,
	summary {
		margin-block-start: 0.5rem;
		font-size: 0.8125rem;
		color: var(--ink-3);
	}

	summary {
		min-block-size: 44px;
		display: flex;
		align-items: center;
		cursor: pointer;
	}

	table {
		font-size: 0.875rem;
		border-collapse: collapse;

		& th {
			padding-inline-end: 1rem;
			font-weight: 400;
			text-align: start;
			color: var(--ink-soft);
		}
	}
</style>
