<!--
	One check-in on a dated page. In the margin, its time, then its face (only if it has one: no mark
	without a face), then "Saved" while fresh. In the body, its feelings as chips and its areas as tabs,
	each linking to its page over time, her note in her words, and Edit. The whole entry opens it: the
	time's link stretches over it, and the chips, tabs and Edit sit above. No ✕ here: deleting
	stays on the entry page, behind its confirm, so a stray tap in a scrolling list can't.
-->
<script lang="ts">
	import type { CheckIn } from '#lib/storage/types.ts';
	import { strings } from '#lib/strings.ts';
	import { theme } from '#lib/theme.svelte.ts';
	import { feelingChipCss } from '#lib/checkin/chip.ts';
	import { areasOf } from './stats.ts';
	import FaceDisc from './FaceDisc.svelte';
	import { areaLabel } from '#lib/areas/areas.ts';

	import { EMOTION_LABELS, vaColor } from 'affect-kit/core';

	let { checkIn, showDay = false, justSaved = false }: { checkIn: CheckIn; showDay?: boolean; /** Just saved: it inks in, marked "Saved" for a moment. */ justSaved?: boolean } = $props();

	// The landing after a save: the label and the wash fade after 4 s.
	let fresh = $state(false);
	$effect(() => {
		if (!justSaved) return;
		fresh = true;
		const timer = setTimeout(() => (fresh = false), 4000);
		return () => clearTimeout(timer);
	});
	// The Saved wash: the first feeling word's own color, or ink with no words.
	const wash = $derived.by(() => {
		const first = checkIn.rating?.labels[0];
		const label = first ? EMOTION_LABELS[first.name as keyof typeof EMOTION_LABELS] : undefined;
		return label ? vaColor(label.v, label.a) : 'var(--ink)';
	});

	const time = $derived(
		// timeStyle can't be combined with month and day, so a dated time names its parts.
		new Intl.DateTimeFormat(
			undefined,
			showDay ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: checkIn.timeZone } : { timeStyle: 'short', timeZone: checkIn.timeZone },
		).format(checkIn.at),
	);
	const areas = $derived(areasOf(checkIn));
</script>

<li class="entry" class:just-saved={justSaved} class:fresh style:--wash={wash}>
	<span class="margin">
		<a class="small-caps when" href="/entry?id={checkIn.id}" aria-label={strings.log.open(time)}>{time}</a>
		{#if checkIn.rating?.face}
			<FaceDisc face={checkIn.rating.face} size={32} decorative />
		{/if}
		{#if justSaved}<span class="small-caps saved" aria-hidden="true">{strings.checkin.saved.replace('.', '')}</span>{/if}
	</span>
	<div class="body">
		{#if checkIn.rating?.labels.length}
			<ul class="chips">
				{#each checkIn.rating.labels as label (label.name)}
					<li><a href="/feeling?w={encodeURIComponent(label.name)}" style={feelingChipCss(label.name, label.level, theme.current)}>{label.name}</a></li>
				{/each}
			</ul>
		{/if}
		{#if areas.length}
			<ul class="tabs">
				{#each areas as area (area)}
					<li><a href="/area?a={encodeURIComponent(area)}">{areaLabel(area)}</a></li>
				{/each}
			</ul>
		{/if}
		{#if checkIn.note}
			<p class="their-words note">{checkIn.note}</p>
		{/if}
		<a class="small-caps edit" href="/checkin?edit={encodeURIComponent(checkIn.id)}" aria-label={strings.log.editAt(time)}>{strings.log.edit}</a>
	</div>
</li>

<style>
	.entry {
		position: relative;
		display: grid;
		grid-template-columns: 4.75rem 1fr;
		gap: 0 12px;
		border-radius: 8px;
	}

	/* The whole entry is the time's link (a stretched link): its ::after covers the entry, so a tap on
	   the note opens it too, and a screen reader hears the link once, by its name. */
	.when::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}

	/* Pressed: the entry reads as one thing. */
	.entry:has(.when:active) {
		background: var(--line);
	}

	.when:focus-visible {
		outline: none;

		&::after {
			outline: 2px solid var(--ink);
			outline-offset: 2px;
		}
	}

	/* The chips, tabs and Edit open their own pages, above the stretched link. */
	.chips a,
	.tabs a,
	.edit {
		position: relative;
		z-index: 1;
	}

	.edit {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		align-self: end;
		min-inline-size: 44px;
		min-block-size: 32px;
		margin-block-start: -6px;
		color: var(--ink-soft);
		text-decoration: none;
	}

	.margin {
		display: flex;
		flex-direction: column;
		align-items: end;
		gap: 6px;
		padding-block-start: 4px;
	}

	.when {
		text-align: end;
		color: var(--ink-soft);
		text-decoration: none;
	}

	.saved {
		color: var(--ink);
		transition: opacity 600ms ease;
	}

	/* Just saved: it inks in (RATER_TIMING.inkIn), under a wash of its face's color that fades. */
	.just-saved {
		border-radius: 8px;
		background: color-mix(in srgb, var(--wash) 0%, transparent);
		transition: background-color 1200ms ease;
		animation: ink-in 150ms ease-out both;
	}

	.just-saved.fresh {
		background: color-mix(in srgb, var(--wash) 14%, transparent);
	}

	.just-saved:not(.fresh) .saved {
		opacity: 0;
	}

	@keyframes ink-in {
		from {
			opacity: 0;
		}
	}

	/* Each entry hangs from the margin's rule; the next starts below a hairline. */
	.body {
		display: flex;
		flex-direction: column;
		align-items: start;
		gap: 10px;
		min-inline-size: 0;
		padding: 0 0 24px 16px;
		border-inline-start: 1px solid var(--dots);
	}

	:global(.entry + .entry) .body {
		padding-block-start: 16px;
		border-block-start: 1px solid var(--line);
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		margin: 0;
		padding: 4px;
		list-style: none;
	}

	.chips {
		gap: 14px 10px;

		& a {
			display: inline-flex;
			align-items: center;
			min-block-size: 32px;
			padding-inline: 12px;
			border-radius: 999px;
			font-size: 0.875rem;
			text-decoration: none;
		}
	}

	.tabs {
		gap: 8px;
		padding: 0;

		& a {
			display: inline-flex;
			align-items: center;
			min-block-size: 32px;
			padding-inline: 10px;
			border-radius: 8px;
			background: var(--card);
			box-shadow: inset 0 0 0 1px var(--dots);
			color: var(--ink);
			font-size: 0.875rem;
			text-decoration: none;
		}
	}

	.note {
		margin: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
