<!--
	The log (board LogHome, in brand v0's dated pages): a week of days to step through, then the
	chosen day as a page: its date in the serif's italic, its count, and each check-in hanging from the
	margin. A day's dot is a check-in's face color, or grey when it had no face.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { vaColor } from 'affect-kit/core';
	import { strings } from '#lib/strings.ts';
	import { addDays, byDay, weekOf, type Day } from '#lib/log/days.ts';
	import { loadCheckIns, today } from '#lib/log/checkins.svelte.ts';
	import Entry from '#lib/log/Entry.svelte';
	import InstallBanner from '#lib/InstallBanner.svelte';

	const s = strings.log;
	const checkIns = loadCheckIns();
	const now = today();

	const day = $derived<Day>(page.url.searchParams.get('day') ?? now);
	// Just saved (from the check-in): that entry inks in, and the live region says so.
	const savedId = $derived(page.url.searchParams.get('saved'));
	const week = $derived(weekOf(day));
	const days = $derived(byDay(checkIns.list));
	const entries = $derived(days.get(day) ?? []);
	const isToday = $derived(day === now);

	const at = (d: Day) => Date.parse(`${d}T12:00:00Z`);
	const fmt = (d: Day, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(at(d));
	const weekLabel = $derived(`${fmt(week[0]!, { month: 'short', day: 'numeric' })} – ${fmt(week[6]!, { month: 'short', day: 'numeric' })}`);

	const show = (d: Day) => goto(d === now ? '/' : `/?day=${d}`, { replace: true, reset: false });
</script>

<InstallBanner />

<div class="week-head">
	<button type="button" class="step" aria-label={s.earlierWeek} onclick={() => show(addDays(week[0]!, -7))}>
		<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg>
	</button>
	<span class="small-caps">{weekLabel}</span>
	<button type="button" class="step" aria-label={s.laterWeek} disabled={week[6]! >= now} onclick={() => show(addDays(week[0]!, 7))}>
		<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>
	</button>
</div>

<div class="days" role="group" aria-label="Days this week">
	{#each week as d (d)}
		{@const those = days.get(d) ?? []}
		<button
			type="button"
			aria-pressed={d === day}
			aria-label="{fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}, {those.length ? s.count(those.length) : s.none}"
			disabled={d > now}
			onclick={() => show(d)}
		>
			<span class="wd">{fmt(d, { weekday: 'narrow' })}</span>
			<span class="dom">{fmt(d, { day: 'numeric' })}</span>
			<span class="dots" aria-hidden="true">
				{#each those.slice(0, 4) as c (c.id)}
					<span style:background={c.rating?.face ? vaColor(c.rating.face.v, c.rating.face.a) : 'var(--dots)'}></span>
				{/each}
			</span>
		</button>
	{/each}
</div>

<p class="visually-hidden" aria-live="polite">{savedId && checkIns.loaded ? strings.checkin.saved : ''}</p>

<header class="day-head">
	<h1 class="date">{isToday ? s.today : fmt(day, { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
	{#if entries.length}<span class="small-caps">{s.count(entries.length)}</span>{/if}
</header>

{#if checkIns.loaded && entries.length === 0}
	<p class="empty">{checkIns.list.length === 0 ? s.firstRun : s.none}</p>
{:else}
	<ol class="page">
		{#each entries as c (c.id)}<Entry checkIn={c} justSaved={c.id === savedId} />{/each}
	</ol>
	{#if entries.length}<p class="hint">{s.chipHint}</p>{/if}
{/if}


<style>
	.visually-hidden {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.week-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-block-start: 0.5rem;
	}

	.step {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border: 0;
		background: none;
		color: var(--ink);
		cursor: pointer;

		&:disabled {
			color: var(--dots);
			cursor: default;
		}
	}

	.days {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 6px;
		margin-block-start: 0.5rem;

		& button {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 4px;
			min-block-size: 72px;
			padding-block: 8px;
			border: 0;
			border-radius: 12px;
			background: none;
			color: var(--ink);
			font: inherit;
			cursor: pointer;

			&[aria-pressed='true'] {
				background: var(--card);
				box-shadow: inset 0 0 0 1px var(--dots);
			}

			&:disabled {
				opacity: 0.35;
				cursor: default;
			}
		}
	}

	.wd {
		font-size: 0.75rem;
		color: var(--ink-3);
	}

	.dom {
		font-size: 1.0625rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.dots {
		display: flex;
		gap: 3px;
		block-size: 6px;

		& span {
			inline-size: 6px;
			block-size: 6px;
			border-radius: 50%;
		}
	}

	.day-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		margin-block-start: var(--section);
	}

	.date {
		margin: 0;
		font-style: italic;
	}

	.empty {
		min-block-size: 10rem;
		margin-block-start: 1rem;
		padding: 1.5rem;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		color: var(--ink-soft);
	}

	.page {
		margin: var(--section) 0 0;
		padding: 0;
		list-style: none;
	}

	.hint {
		font-size: 0.8125rem;
		color: var(--ink-3);
	}

</style>
