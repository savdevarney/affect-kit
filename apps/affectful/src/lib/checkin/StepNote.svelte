<!--
	Step 2 on one screen (board SeqOneScreen), and "Just a note" (SeqNoteInvite, SeqTextOnly).
	Writing: the field, and the bar with "Talk to someone ›". After Done: the note as a quote, its
	phrases lighting in reading order (HeardReveal, affect-kit/text's heardSchedule), and one
	collection of what was logged.
-->
<script lang="ts">
	import 'affect-kit/face';
	import { heardSchedule } from 'affect-kit/text';
	import { describeFace, vaColor } from 'affect-kit/core';
	import { strings } from '#lib/strings.ts';
	import { theme } from '#lib/theme.svelte.ts';
	import HelpLink from '#lib/help/HelpLink.svelte';
	import { canSave, collection, type CheckinEvent, type CheckinState } from './flow.ts';
	import { feelingChipCss } from './chip.ts';
	import { quoteSegments } from './quote.ts';
	import { linkProminent } from '#lib/safety/help-level.ts';
	import { MediaQuery } from 'svelte/reactivity';
	import { areaLabel } from '#lib/areas/areas.ts';
	import Bar from './Bar.svelte';

	let {
		checkin,
		dispatch,
		onrate,
		onwhy,
		onaddarea,
		ondone,
		onsave,
		onclose,
		editing = false,
		suggest = true,
		reading = false,
		jev = false,
	}: {
		checkin: CheckinState;
		dispatch: (event: CheckinEvent) => void;
		/** Open the rater over the note: "Add how you feel ›", or the face to change it. */
		onrate: () => void;
		onwhy: (area: string) => void;
		onaddarea: () => void;
		/** Done under the note: the page adds the suggest setting and the suppressed pairs. */
		ondone: () => void;
		onsave: () => void;
		/** A saved check-in, opened to edit: Save says "Save changes". */
		editing?: boolean;
		/** Whether the note is read for areas: with nothing to read for, the button just saves. */
		suggest?: boolean;
		/** Done is waiting for Jev (Read with Jev): "Reading…" where the chips go. */
		reading?: boolean;
		/** Read with Jev is on: the "isn't sent anywhere" line is hidden, since it wouldn't be true. */
		jev?: boolean;
		onclose: () => void;
	} = $props();

	const s = strings.checkin;
	const reduced = new MediaQuery('(prefers-reduced-motion: reduce)', false);
	let barHeight = $state(0);

	const heard = $derived(checkin.phase === 'heard');
	const noteOnly = $derived(checkin.path === 'note');
	const { feelings, areas } = $derived(collection(checkin));
	const segments = $derived(quoteSegments(checkin.heard.text, checkin.heard.found));

	// The heard moment: when each phrase lights, from the moment the quote settles.
	let litAt = $state<Record<string, number>>({});
	let clock = $state(0);
	$effect(() => {
		if (!heard) return;
		const schedule = heardSchedule(checkin.heard, { reducedMotion: reduced.current });
		litAt = Object.fromEntries(schedule.map((entry) => [`${entry.kind}:${entry.name}`, entry.atMs]));
		const start = performance.now();
		let frame = requestAnimationFrame(function tick(now) {
			clock = now - start;
			if (clock < Math.max(0, ...schedule.map((e) => e.atMs)) + 600) frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const lit = (kind: string, name: string) => (litAt[`${kind}:${name}`] ?? 0) <= clock;

	const toast = $derived.by(() => {
		const m = checkin.undo?.message;
		if (!m) return null;
		if (m.kind === 'removedLastWord') return s.undo.removedLastWord;
		return m.kind === 'removed' ? s.undo.removed(m.name) : s.undo.tookOff(areaLabel(m.name));
	});
	$effect(() => {
		if (!checkin.undo) return;
		const timer = setTimeout(() => dispatch({ type: 'dismissToast' }), 5000);
		return () => clearTimeout(timer);
	});

	const levelWord = (level: number) => (['a little', 'clearly', 'strongly'] as const)[level - 1] ?? '';
	const prompt = $derived(checkin.rating ? s.step2.promptWithFeeling : s.step2.promptNoFeeling);
</script>

<header class="top">
	<span class="step">{editing ? strings.entry.edit : noteOnly ? s.step2.noteOnlyTitle : s.step(2)}</span>
	<button type="button" class="close" aria-label={s.close} onclick={onclose}>
		<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
	</button>
</header>

<div class="prompt">
	{#if checkin.rating?.face}
		<button type="button" class="face" style:--tint={vaColor(checkin.rating.face.v, checkin.rating.face.a)} aria-label={`${describeFace(checkin.rating.face.v, checkin.rating.face.a)}. ${s.step2.changeFace}`} onclick={onrate}>
			<affect-kit-face v={checkin.rating.face.v} a={checkin.rating.face.a} animated="false" theme="auto"></affect-kit-face>
		</button>
	{/if}
	<label for="note" class="prompt-text">{prompt}</label>
</div>

{#if noteOnly && !checkin.rating}
	<button type="button" class="link" onclick={onrate}>{s.step2.addHowYouFeel}</button>
{/if}

{#if !heard}
	<textarea
		id="note"
		rows="5"
		value={checkin.draft}
		oninput={(e) => dispatch({ type: 'type', text: e.currentTarget.value })}
	></textarea>
{:else}
	<button type="button" class="quote" aria-label={`${s.step2.fieldLabel}. ${s.step2.tapToEdit}`} onclick={() => dispatch({ type: 'edit' })}>
		{#each segments as segment, i (i)}
			{#if segment.found}
				{@const on = lit(segment.found.kind, segment.found.name)}
				<span class="phrase" class:on>{segment.text}</span>
			{:else}
				{segment.text}
			{/if}
		{/each}
		<span class="tap">{s.step2.tapToEdit}</span>
	</button>
{/if}

{#if feelings.length > 0 || heard}
	<section class="collection" aria-label={s.collection.label}>
		{#if feelings.length > 0}
			<div class="chips feelings">
				{#each feelings as feeling (feeling.name)}
					<span class="chip feeling" style={feelingChipCss(feeling.name, feeling.level, theme.current)}>
						<button type="button" aria-label={s.collection.tapForStronger(feeling.name, levelWord(feeling.level))} onclick={() => dispatch({ type: 'stronger', name: feeling.name })}>{feeling.name}</button>
						<button type="button" class="x" aria-label={s.collection.remove(feeling.name)} onclick={() => dispatch({ type: 'removeFeeling', name: feeling.name })}>
							<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l6 6M10 4l-6 6" /></svg>
						</button>
					</span>
				{/each}
			</div>
		{/if}
		{#if heard && reading}
			<p class="reading" role="status">{s.step2.reading}</p>
		{/if}
		{#if heard && !reading}
			<div class="chips areas">
				{#each areas as area (area.name)}
					{#if area.state === 'offered'}
						<!-- An unchecked Labs suggestion: offered, dashed and off, kept only if tapped. -->
						<button type="button" class="chip area offered" aria-label={s.collection.offered(areaLabel(area.name))} onclick={() => dispatch({ type: 'keepOffer', name: area.name })}>
							{areaLabel(area.name)}
						</button>
					{:else}
					<span class="chip area" class:on={lit('area', area.name)}>
						<button type="button" class="why" aria-label={areaLabel(area.name)} onclick={() => onwhy(area.name)}>
							{#if area.source === 'note'}
								<svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="7.5" cy="7.5" r="6" /><path d="M7.5 6.6v4M7.5 4.4v.1" stroke-linecap="round" /></svg>
							{/if}
							{areaLabel(area.name)}
						</button>
						<button type="button" class="x" aria-label={s.collection.takeOff(areaLabel(area.name))} onclick={() => dispatch({ type: 'takeOff', name: area.name })}>
							<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l6 6M10 4l-6 6" /></svg>
						</button>
					</span>
					{/if}
				{/each}
				<button type="button" class="add" aria-label={s.collection.addArea} onclick={onaddarea}>
					<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
				</button>
			</div>
		{/if}
	</section>
{/if}

<div style:block-size="{barHeight + 16}px" aria-hidden="true"></div>

<Bar bind:height={barHeight}>
	{#if toast}
		<div class="toast" role="status">
			<span>{toast}</span>
			<button type="button" onclick={() => dispatch({ type: 'undo' })}>{s.undo.undo}</button>
		</div>
	{/if}
	<!-- With Read with Jev on, no line: Settings and the privacy page say the note is sent; this
	     line must never say "isn't sent" while it is. -->
	{#if heard && !jev}
		<p class="foot">{s.step2.privacy}</p>
	{/if}
	<div class="row">
		<HelpLink prominent={linkProminent(checkin.rating)} overNote={!heard} />
		<div class="actions">
			<!-- Done reads the note, then saves unless it found something new (board S10). With no note, or
			     suggestions off, there's nothing to read for, so the button just says Save. -->
			{#if !heard && suggest && checkin.draft.trim() !== ''}
				<button type="button" class="primary" onclick={ondone}>{s.step2.done}</button>
			{:else}
				<button type="button" class="primary" disabled={!canSave(checkin)} onclick={heard ? onsave : ondone}>{editing ? strings.entry.save : s.step2.save}</button>
			{/if}
		</div>
	</div>
</Bar>

<style>
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		block-size: 48px;
	}

	.step {
		font-size: 0.8125rem;
		color: var(--ink-soft);
	}

	.close {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		margin-inline-end: -10px;
		border: 0;
		background: none;
		color: var(--ink);
		cursor: pointer;
	}

	.prompt {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-block-start: 1.5rem;
	}

	/* A step's prompt is a heading in the serif, large, with room above it. */
	.prompt-text {
		font-family: var(--serif);
		font-variation-settings: var(--soft);
		font-size: clamp(1.75rem, 5vw + 0.5rem, 2.5rem);
		font-weight: 400;
		line-height: 1.1;
	}

	.face {
		flex: none;
		inline-size: 44px;
		block-size: 44px;
		padding: 0;
		border: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		border-radius: 50%;
		/* The step 2 anchor: a soft disc of the face's own color, no outline (FaceDisc). */
		background: color-mix(in srgb, var(--tint) 32%, var(--card));
		cursor: pointer;

		& affect-kit-face {
			display: block;
			inline-size: 108%;
			block-size: 108%;
			flex: none;
		}
	}

	.link {
		align-self: start;
		min-block-size: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
	}

	/* Her words, in the serif, on a page. */
	textarea,
	.quote {
		margin-block-start: var(--section);
		padding: 16px 18px;
		border-radius: 12px;
		background: var(--card);
		color: var(--ink);
		font-family: var(--serif);
		font-variation-settings: var(--soft);
		font-weight: 300;
		font-size: clamp(1.125rem, 1vw + 1rem, 1.3125rem);
		line-height: 1.55;
		text-align: start;
	}

	/* The writing field is a plain page with a hairline. */
	textarea {
		min-block-size: 160px;
		border: 1px solid var(--line);
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		resize: vertical;
		outline: none;

		&:focus-visible {
			border-color: var(--ink);
		}
	}

	.quote {
		border: 1px solid var(--line);
		cursor: pointer;
	}

	.phrase {
		border-radius: 4px;
		text-decoration: underline dotted transparent 2px;
		text-underline-offset: 5px;
		transition:
			text-decoration-color 500ms ease,
			background-color 500ms ease;

		&.on {
			text-decoration-color: var(--underline);
		}
	}

	.tap {
		display: block;
		margin-block-start: 6px;
		font-family: var(--sans);
		font-weight: 400;
		font-size: 0.8125rem;
		color: var(--ink-3);
	}

	.collection {
		display: flex;
		flex-direction: column;
		gap: 22px;
		margin-block-start: var(--section);
	}

	.reading {
		margin: 0.75rem 0 0;
		color: var(--ink-soft);
		font-size: 0.9375rem;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 16px 12px;
		padding: 8px;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		block-size: 40px;
		padding-inline: 8px 4px;
		border-radius: 999px;
		font-size: 0.9375rem;

		& button {
			block-size: 36px;
			padding: 0 4px;
			border: 0;
			background: none;
			color: inherit;
			font: inherit;
			cursor: pointer;
		}

		& .x {
			display: inline-grid;
			place-items: center;
			inline-size: 30px;
		}
	}

	/* Areas are paper tabs, set apart from the round feeling chips. */
	.area {
		border-radius: 8px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--dots);
		color: var(--ink);
		opacity: 0;
		translate: 0 8px;
		transition:
			opacity 320ms cubic-bezier(0.16, 1, 0.3, 1),
			translate 320ms cubic-bezier(0.16, 1, 0.3, 1);

		&.on {
			opacity: 1;
			translate: 0 0;
		}

		& .why {
			display: inline-flex;
			align-items: center;
			gap: 4px;
		}

		/* Offered (an unchecked Labs suggestion): dashed and off until tapped. It arrives after the
		   heard moment, so it fades in on its own (the same chip-in as the rest). */
		&.offered {
			min-block-size: 32px;
			padding-inline: 10px;
			border: 1px dashed var(--ink-3);
			background: transparent;
			box-shadow: none;
			color: var(--ink-soft);
			font: inherit;
			cursor: pointer;
			opacity: 1;
			translate: 0 0;

			@starting-style {
				opacity: 0;
				translate: 0 8px;
			}
		}
	}

	.add {
		display: inline-grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
		border: 1.5px dashed var(--dots);
		border-radius: 8px;
		background: none;
		color: var(--ink-soft);
		cursor: pointer;
	}

	.toast {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-block-end: 10px;
		padding: 0.5rem 0.5rem 0.5rem 1rem;
		border-radius: 14px;
		background: var(--ink);
		color: var(--surface);
		font-size: 0.9375rem;

		& button {
			min-block-size: 44px;
			padding-inline: 0.75rem;
			border: 0;
			background: none;
			color: inherit;
			font: inherit;
			font-weight: 600;
			cursor: pointer;
		}
	}

	.foot {
		margin: 0 0 10px;
		font-size: 0.8125rem;
		color: var(--ink-3);
		text-align: center;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-inline-start: auto;
	}


	.primary {
		min-block-size: 56px;
		padding-inline: 2rem;
		border: 0;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		font: inherit;
		font-weight: 600;
		cursor: pointer;

		&:disabled {
			opacity: 0.35;
			cursor: default;
		}
	}
</style>
