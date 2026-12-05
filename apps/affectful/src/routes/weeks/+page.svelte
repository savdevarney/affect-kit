<!--
	Weeks (board WeeksMonth): this week alone by default, with ‹ to step back a week at a time. A row
	per feeling in the lexicon's reading order, then per area below a rule; a dot where it was logged,
	sized by how strong at most. No counts here ("the numbers are too much"): they're on the
	feeling and area pages, a tap away. Under each day, a small dot for whether there was a check-in.
	"Compare with last week" adds last week's days under each row, lighter, and shows only when that
	week has a check-in: nothing points at an empty past. An ARIA table, so each cell is announced.
-->
<script lang="ts">
	import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
	import { strings } from '#lib/strings.ts';
	import { loadCheckIns, today } from '#lib/log/checkins.svelte.ts';
	import { addDays, weekStart, type Day } from '#lib/log/days.ts';
	import { areasOf, weeksTable, type WeekCell, type WeekRow } from '#lib/log/stats.ts';
	import { areaLabel } from '#lib/areas/areas.ts';

	const w = strings.views.weeks;
	const LEVELS = ['a little', 'clearly', 'strongly'];
	const ORDER = Object.keys(EMOTION_LABELS);
	const checkIns = loadCheckIns();
	const now = today();

	// The shown week's Monday. weeksTable also returns the week before it, for the comparison.
	let shown = $state<Day>(weekStart(now));
	let area = $state<string | null>(null);
	// Held for this visit only, not saved.
	let compare = $state(false);
	const t = $derived(weeksTable(checkIns.list, shown, now, ORDER, area));
	const filters = $derived([...new Set(checkIns.list.flatMap(areasOf))].sort());

	const fmt = (d: Day, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { ...o, timeZone: 'UTC' }).format(Date.parse(`${d}T12:00:00Z`));
	const rangeOf = (start: Day) => `${fmt(start, { month: 'short', day: 'numeric' })} – ${fmt(addDays(start, 6), { day: 'numeric' })}`;
	const thisWeek = $derived(shown === weekStart(now));
	const week = $derived(t.weeks[1]);
	const lastHasCheckIns = $derived(t.checkIns.days[0] > 0);
	const showCompare = $derived(compare && lastHasCheckIns);
	// Rows from the shown week, or from either week while comparing.
	const logged = (cells: WeekCell[]) => cells.some((c) => c.level && !c.future);
	const rows = $derived(t.rows.filter((row) => logged(row.weeks[1]) || (showCompare && logged(row.weeks[0]))));

	const color = (row: WeekRow) => {
		const label = EMOTION_LABELS[row.name as keyof typeof EMOTION_LABELS];
		return row.kind === 'feeling' && label ? vaColor(label.v, label.a) : 'var(--ink)';
	};
	const nameOf = (row: WeekRow) => (row.kind === 'area' ? areaLabel(row.name) : row.name);
	const cellLabel = (row: WeekRow, cell: WeekCell, last = false) =>
		`${nameOf(row)}, ${last ? `${w.lastWeek}, ` : ''}${fmt(cell.day, { weekday: 'short', day: 'numeric', month: 'short' })}, ${
			cell.future ? 'still to come' : !cell.level || cell.dim ? 'not logged' : row.kind === 'feeling' ? LEVELS[cell.level - 1] : 'logged'
		}`;
	const step = (days: number) => {
		shown = addDays(shown, days);
	};
</script>

<svelte:head><title>{w.title} · {strings.app.name}</title></svelte:head>

<h1 class="date">{thisWeek ? w.thisWeek : rangeOf(shown)}</h1>
<div class="steps">
	<button type="button" class="step" aria-label={strings.log.earlierWeek} onclick={() => step(-7)}>‹ {rangeOf(addDays(shown, -7))}</button>
	{#if !thisWeek}
		<button type="button" class="step" aria-label={strings.log.laterWeek} onclick={() => step(7)}>{rangeOf(addDays(shown, 7))} ›</button>
	{/if}
</div>

{#if filters.length}
	<!-- Six or fewer wrap; more scroll sideways under a fade, so none looks cut off. -->
	<div class="filters" class:wrap={filters.length <= 6} role="group" aria-label="Show check-ins with">
		{#each filters as name (name)}
			<button type="button" aria-pressed={area === name} onclick={() => (area = area === name ? null : name)}>{areaLabel(name)}</button>
		{/each}
	</div>
{/if}

{#if checkIns.loaded && rows.length === 0}
	<p class="empty">{strings.views.growing}</p>
{:else}
	<div class="table" role="table" aria-label="{w.title}, {thisWeek ? w.thisWeek : rangeOf(shown)}">
		<div role="row" class="heads">
			<span role="columnheader"></span>
			{#each week as d, i (d)}
				{@const checked = t.checkIns.weeks[1][i]! > 0}
				<span role="columnheader" aria-label="{fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}, {d > now ? 'still to come' : checked ? w.checkedIn : w.noCheckIn}">
					<span class="letter" class:today={d === now}>{fmt(d, { weekday: 'narrow' })}</span>
					<span class="mark" class:checked class:future={d > now}></span>
				</span>
			{/each}
		</div>
		{#each rows as row, r (row.kind + row.name)}
			<div role="row" class:rule={row.kind === 'area' && rows[r - 1]?.kind === 'feeling'}>
				<span role="rowheader" class:tab={row.kind === 'area'}>
					<a href={row.kind === 'feeling' ? `/feeling?w=${encodeURIComponent(row.name)}` : `/area?a=${encodeURIComponent(row.name)}`}>{nameOf(row)}</a>
				</span>
				{#each row.weeks[1] as cell (cell.day)}
					<span role="cell" aria-label={cellLabel(row, cell)}>
						{#if cell.level && !cell.future}
							<span class="dot" class:square={row.kind === 'area'} class:dim={cell.dim} style:--size="{row.kind === 'feeling' ? 4 + cell.level * 3 : 9}px" style:background={color(row)}></span>
						{/if}
					</span>
				{/each}
			</div>
			{#if showCompare}
				<!-- Last week, under its row: the same marks, lighter. -->
				<div role="row" class="last">
					<span role="rowheader" class="small-caps">{r === 0 ? w.lastWeek : ''}</span>
					{#each row.weeks[0] as cell (cell.day)}
						<span role="cell" aria-label={cellLabel(row, cell, true)}>
							{#if cell.level}
								<span class="dot" class:square={row.kind === 'area'} class:dim={cell.dim} style:--size="{row.kind === 'feeling' ? 4 + cell.level * 3 : 9}px" style:background={color(row)}></span>
							{/if}
						</span>
					{/each}
				</div>
			{/if}
		{/each}
	</div>
	{#if lastHasCheckIns}
		<button type="button" class="compare" aria-expanded={showCompare} onclick={() => (compare = !compare)}>{showCompare ? w.hideCompare : w.compare}</button>
	{/if}
	<p class="caption">{w.caption}</p>
{/if}

<style>
	h1 {
		margin-block: 1.5rem 0;
		font-style: italic;
	}

	.steps {
		display: flex;
		justify-content: space-between;
		margin-block-end: 1rem;
	}

	.step {
		min-block-size: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-soft);
		font: inherit;
		font-size: 0.875rem;
		cursor: pointer;
	}

	.filters {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		padding-block: 4px;
		scrollbar-width: none;
		mask-image: linear-gradient(to right, black calc(100% - 32px), transparent);

		&.wrap {
			flex-wrap: wrap;
			overflow-x: visible;
			mask-image: none;
		}

		& button {
			flex: none;
			min-block-size: 36px;
			padding-inline: 12px;
			border: 0;
			border-radius: 8px;
			background: var(--card);
			box-shadow: inset 0 0 0 1px var(--dots);
			color: var(--ink);
			font: inherit;
			cursor: pointer;

			&[aria-pressed='true'] {
				background: var(--ink);
				box-shadow: none;
				color: var(--surface);
			}
		}
	}

	.empty {
		min-block-size: 10rem;
		padding: 1.5rem;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		color: var(--ink-soft);
	}

	/* A row label, then the week's seven days: fluid, so it fits a phone without scrolling. */
	.table {
		--label: 6.5rem;
		margin-block-start: var(--section);
	}

	[role='row'] {
		display: grid;
		grid-template-columns: var(--label) repeat(7, minmax(0, 1fr));
		align-items: center;
		min-block-size: 32px;
	}

	.heads [role='columnheader'] {
		display: grid;
		justify-items: center;
		gap: 4px;
		padding-block-end: 4px;
	}

	.letter {
		font-size: 0.75rem;
		color: var(--ink-3);

		&.today {
			font-weight: 700;
			color: var(--ink);
		}
	}

	/* Whether there was a check-in that day: ink if so, grey if not, nothing for days to come. */
	.mark {
		inline-size: 5px;
		block-size: 5px;
		border-radius: 50%;
		background: var(--dots);

		&.checked {
			background: var(--ink);
		}

		&.future {
			visibility: hidden;
		}
	}

	[role='rowheader'] {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	[role='rowheader'] a {
		color: var(--ink);
		text-decoration: none;
	}

	.tab a {
		padding: 1px 8px;
		border-radius: 6px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--dots);
	}

	[role='cell'] {
		display: grid;
		place-items: center;
		block-size: 28px;
	}

	.dot {
		inline-size: var(--size);
		block-size: var(--size);
		border-radius: 50%;

		&.square {
			border-radius: 2px;
		}

		&.dim {
			opacity: 0.18;
		}
	}

	/* Last week's line: the same marks at 45%. */
	.last {
		min-block-size: 24px;
		opacity: 0.45;

		& [role='rowheader'] {
			font-size: 0.6875rem;
			color: var(--ink-3);
		}

		& [role='cell'] {
			block-size: 20px;
		}
	}

	.rule {
		margin-block-start: 6px;
		padding-block-start: 6px;
		border-block-start: 1px solid var(--line);
	}

	.compare {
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

	.caption {
		font-size: 0.8125rem;
		color: var(--ink-3);
	}
</style>
