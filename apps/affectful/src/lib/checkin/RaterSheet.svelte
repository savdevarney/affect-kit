<!--
	"Add how you feel ›" (board SeqNoteInvite): the same rater as step 1, in a sheet over the note.
	The note is kept underneath. "Back to your note" closes it with the words chosen, if any.
-->
<script lang="ts">
	import 'affect-kit/rater';
	import type { Rating } from 'affect-kit/core';
	import { strings } from '#lib/strings.ts';
	import Sheet from '#lib/Sheet.svelte';

	let { open = $bindable(false), rating, onrated }: { open?: boolean; rating: Rating | null; onrated: (rating: Rating) => void } = $props();

	let current = $state<Rating | null>(null);
	let rater = $state<HTMLElement & { setRating(r: Rating): void }>();

	// Opening it over a rating: the face where it was, its words chosen.
	$effect(() => {
		if (open && rater && rating) rater.setRating(rating);
	});

	function back() {
		if (current && current.labels.length > 0) onrated(current);
		open = false;
	}
</script>

<Sheet bind:open label={strings.checkin.step1.title}>
	<h2>{strings.checkin.step1.title}</h2>
	<p class="kept">{strings.checkin.step2.noteKept}</p>
	<affect-kit-rater bind:this={rater} color-mode="words" theme="auto" hide-submit chips-hint={strings.checkin.step1.wordsTitle} onchange={(e) => (current = e.detail)}></affect-kit-rater>
	<button type="button" class="back" onclick={back}>{strings.help.backToNote}</button>
</Sheet>

<style>
	h2 {
		margin: 0;
		font-size: 1.375rem;
	}

	.kept {
		margin-block: 0.25rem 0.5rem;
		font-size: 0.8125rem;
		color: var(--ink-soft);
	}

	affect-kit-rater {
		display: block;
	}

	.back {
		inline-size: 100%;
		min-block-size: 52px;
		margin-block-start: 0.75rem;
		border: 0;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
</style>
