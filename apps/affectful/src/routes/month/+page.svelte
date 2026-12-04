<!--
	Month (board WeeksMonth): the current month in focus, as a calendar, Monday first. Each day holds
	the colours of the feeling words named, as slices in the order logged, never blended (colour
	means a feeling word across the app); a grey ring is a day
	with no check-in; days to come are blank; today has an ink outline. Below it, the feelings named
	most this month, without numbers ("the numbers are too much"). Earlier months and the whole
	year open only on request, and only once there's a past with check-ins.
-->
<script lang="ts">
	import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
	import { strings } from '#lib/strings.ts';
	import { loadCheckIns, today } from '#lib/log/checkins.svelte.ts';
	import { monthGrid, monthsWithCheckIns, topFeelings, type MonthDay } from '#lib/log/stats.ts';

	const m = strings.views.month;
	const checkIns = loadCheckIns();
	const now = today();
	const current = now.slice(0, 7);
	const year = now.slice(0, 4);

	// The month in focus, and what's open below it. Held for this visit only.
	let focus = $state(current);
	let earlierOpen = $state(false);
	let wholeYear = $state(false);

	const grid = $derived(monthGrid(checkIns.list, focus, now));
	const top = $derived(topFeelings(checkIns.list, focus));
	const withCheckIns = $derived(monthsWithCheckIns(checkIns.list));
	const earlier = $derived(withCheckIns.filter((month) => month < current));
	// TODO(month): "Compare years", once a second calendar year has check-ins (board WeeksMonth).

	const monthName = (month: string, o: Intl.DateTimeFormatOptions = { month: 'long' }) =>
		new Intl.DateTimeFormat(undefined, { ...o, timeZone: 'UTC' }).format(Date.parse(`${month}-15T12:00:00Z`));
	const WEEKDAYS = ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25'].map((d) =>
		new Intl.DateTimeFormat(undefined, { weekday: 'narrow', timeZone: 'UTC' }).format(Date.parse(`${d}T12:00:00Z`)),
	);
	// Each feeling word its own slice, in its word's colour (as on the chips), in the order logged; a
	// check-in with no words is a grey slice. A conic gradient of hard stops.
	const wordColor = (name: string | null) => {
		const label = name ? EMOTION_LABELS[name as keyof typeof EMOTION_LABELS] : undefined;
		return label ? vaColor(label.v, label.a) : 'var(--dots)';
	};
	const slices = (day: MonthDay) => {
		const colors = day.words.map(wordColor);
		const step = 100 / colors.length;
		return `conic-gradient(${colors.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
	};
	const dayLabel = (day: MonthDay) =>
		`${new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${day.day}T12:00:00Z`))}, ${
			day.future ? 'still to come' : day.words.length ? day.words.map((w) => w ?? m.noWords).join(', ') : m.noCheckIn
		}`;
	const open = (month: string) => {
		focus = month;
		wholeYear = false;
		scrollTo({ top: 0 });
	};
	const yearMonths = $derived(Array.from({ length: 12 }, (_, i) => `${focus.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`));
</script>

<svelte:head><title>{m.title} · {strings.app.name}</title></svelte:head>

{#if wholeYear}
	<h1 class="date">{focus.slice(0, 4)}</h1>
	<button type="button" class="quiet" onclick={() => open(current)}>{m.backTo(monthName(current))}</button>
	<div class="year">
		{#each yearMonths as month (month)}
			<button type="button" class="small" class:current={month === current} aria-label={monthName(month, { month: 'long', year: 'numeric' })} onclick={() => open(month)}>
				<span class="name">{monthName(month, { month: 'short' })}</span>
				<span class="mini">
					{#each monthGrid(checkIns.list, month, now).flat() as day, i (i)}
						<span class="pip" class:on={day && day.words.length > 0} class:none={!day}></span>
					{/each}
				</span>
			</button>
		{/each}
	</div>
{:else}
	<h1 class="date">{monthName(focus)}</h1>
	{#if earlier.length}
		<button type="button" class="quiet small-caps" onclick={() => (wholeYear = true)}>‹ {focus.slice(0, 4)}</button>
	{:else}
		<span class="quiet small-caps">{year}</span>
	{/if}

	<div class="calendar" role="grid" aria-label={monthName(focus, { month: 'long', year: 'numeric' })}>
		<div role="row" class="weekdays">
			{#each WEEKDAYS as letter, i (i)}<span role="columnheader">{letter}</span>{/each}
		</div>
		{#each grid as week, w (w)}
			<div role="row">
				{#each week as day, i (i)}
					{#if day}
						<span role="gridcell" class="day" class:today={day.day === now} class:future={day.future} class:none={!day.future && day.words.length === 0} aria-label={dayLabel(day)} style:background={day.words.length ? slices(day) : undefined}></span>
					{:else}
						<span role="gridcell" class="blank"></span>
					{/if}
				{/each}
			</div>
		{/each}
	</div>

	{#if top.length}
		<h2 class="small-caps">{m.namedMost}</h2>
		<ul class="top">
			{#each top as name (name)}
				<li><a href="/feeling?w={encodeURIComponent(name)}">{name}</a></li>
			{/each}
		</ul>
	{/if}

	<p class="caption">{m.caption}</p>

	{#if focus !== current}
		<button type="button" class="quiet" onclick={() => open(current)}>{m.backTo(monthName(current))}</button>
	{/if}

	<!-- Nothing points at an empty past: these show only once an earlier month has a check-in. -->
	{#if earlier.length}
		<button type="button" class="more" aria-expanded={earlierOpen} onclick={() => (earlierOpen = !earlierOpen)}>{earlierOpen ? m.hideEarlier : m.earlier}</button>
		{#if earlierOpen}
			<div class="earlier">
				{#each earlier as month (month)}
					<button type="button" class="small" aria-label={monthName(month, { month: 'long', year: 'numeric' })} onclick={() => open(month)}>
						<span class="name">{monthName(month, { month: 'short', year: 'numeric' })}</span>
						<span class="mini wide">
							{#each monthGrid(checkIns.list, month, now).flat() as day, i (i)}
								<span class="pip" class:none={!day} style:background={day && day.words.length ? slices(day) : undefined}></span>
							{/each}
						</span>
					</button>
				{/each}
			</div>
			<button type="button" class="more" onclick={() => (wholeYear = true)}>{m.wholeYear}</button>
		{/if}
	{/if}
{/if}

<style>
	h1 {
		margin-block: 1.5rem 0;
		font-style: italic;
	}

	.quiet {
		display: inline-block;
		min-block-size: 32px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-soft);
		font: inherit;
		font-size: 0.875rem;
		cursor: pointer;
	}

	.calendar {
		display: grid;
		gap: 8px;
		margin-block: var(--section) 0;
	}

	.calendar [role='row'] {
		display: grid;
		grid-template-columns: repeat(7, 40px);
		justify-content: space-between;
	}

	.weekdays span {
		text-align: center;
		font-size: 0.75rem;
		color: var(--ink-3);
	}

	/* A day: its check-ins' colours as slices; a grey ring with none; blank to come; today outlined. */
	.day {
		inline-size: 40px;
		block-size: 40px;
		border-radius: 50%;

		&.none {
			box-shadow: inset 0 0 0 1.5px var(--dots);
		}

		&.future {
			background: none;
		}

		&.today {
			outline: 2px solid var(--ink);
			outline-offset: 2px;
		}
	}

	.blank {
		inline-size: 40px;
	}

	h2 {
		margin-block: var(--section) 0.5rem;
		font-size: 0.75rem;
		color: var(--ink-3);
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;

		& a {
			display: inline-flex;
			align-items: center;
			min-block-size: 40px;
			padding-inline: 14px;
			border-radius: 999px;
			box-shadow: inset 0 0 0 1px var(--dots);
			color: var(--ink);
			text-decoration: none;
		}
	}

	.caption {
		margin-block: 1rem;
		font-size: 0.8125rem;
		color: var(--ink-3);
	}

	.more {
		display: block;
		min-block-size: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: inherit;
		font-size: 0.9375rem;
		cursor: pointer;
	}

	.earlier {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
		margin-block: 0.5rem;
	}

	/* A small month: its name, then its days as pips (15 px earlier months, 6 px in the whole year). */
	.small {
		display: grid;
		gap: 4px;
		padding: 4px;
		border: 0;
		border-radius: 8px;
		background: none;
		color: var(--ink-soft);
		font: inherit;
		text-align: start;
		cursor: pointer;

		&.current .name {
			color: var(--ink);
			font-weight: 700;
		}
	}

	.name {
		font-size: 0.75rem;
	}

	.mini {
		display: grid;
		grid-template-columns: repeat(7, 6px);
		gap: 2px;

		&.wide {
			grid-template-columns: repeat(7, 15px);
			gap: 3px;

			& .pip {
				inline-size: 15px;
				block-size: 15px;
			}
		}
	}

	.pip {
		inline-size: 6px;
		block-size: 6px;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1px var(--dots);

		&.on {
			background: var(--ink);
			box-shadow: none;
		}

		&.none {
			visibility: hidden;
		}
	}

	.year {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 16px 8px;
		margin-block-start: var(--section);
	}
</style>
