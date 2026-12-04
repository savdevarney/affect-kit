<!--
	Step 1 (board SeqRate): affect-kit's own rater, with Affectful's bar around it. The rater's
	Done is hidden: Next moves on, once a word is chosen. "Just a note ›" leaves without a face.
-->
<script lang="ts">
	import 'affect-kit/rater';
	import type { Rating } from 'affect-kit/core';
	import { strings } from '#lib/strings.ts';
	import HelpLink from '#lib/help/HelpLink.svelte';
	import Bar from './Bar.svelte';

	let { onnext, onjustanote, onclose }: { onnext: (rating: Rating) => void; onjustanote: () => void; onclose: () => void } = $props();

	const s = strings.checkin;
	let rating = $state<Rating | null>(null);
	const ready = $derived((rating?.labels.length ?? 0) > 0);
	let barHeight = $state(0);
	// The rater's `reveal`: the words showed, by the face settling or "Choose words without the face".
	let revealed = $state(false);
</script>

<header class="top">
	<span class="step">{s.step(1)}</span>
	<button type="button" class="close" aria-label={s.close} onclick={onclose}>
		<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
	</button>
</header>

<h1>{s.step1.title}</h1>

<affect-kit-rater color-mode="words" theme="auto" hide-submit chips-hint={s.step1.wordsTitle} onchange={(e) => (rating = e.detail)} onreveal={() => (revealed = true)}></affect-kit-rater>

<!-- Before the words show, how to move the face; then, how to choose the words. -->
<p class="hint">{revealed ? s.step1.wordsHint : s.step1.hint}</p>
<div style:block-size="{barHeight + 16}px" aria-hidden="true"></div>

<Bar bind:height={barHeight}>
	<!-- Always one tap away, however far the words scroll. -->
	<HelpLink />
	<div class="actions">
		<button type="button" class="quiet" onclick={onjustanote}>{s.step1.justANote}</button>
		<button type="button" class="primary" disabled={!ready} onclick={() => rating && onnext(rating)}>{s.step1.next}</button>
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

	h1 {
		margin-block: 1.5rem 1rem;
	}

	affect-kit-rater {
		display: block;
	}

	.hint {
		margin-block: 0.5rem 0;
		font-size: 0.8125rem;
		color: var(--ink-soft);
	}

	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.quiet {
		min-block-size: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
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
