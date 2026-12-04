<!--
	The help lines, in a sheet over whatever is on screen. Static, so it works offline (calls do too).
	Opening it is never logged. Closing returns to the note as it was.
-->
<script lang="ts">
	import { strings } from '#lib/strings.ts';
	import { browserHelpRegion, canCall, type HelpRegion } from '#lib/safety/help-region.ts';
	import HelpLines from './HelpLines.svelte';

	let { open = $bindable(false), overNote = false }: { open?: boolean; overNote?: boolean } = $props();

	let dialog: HTMLDialogElement;
	// Read when the sheet opens, kept nowhere else.
	let region = $state<HelpRegion>('unsure');
	let phone = $state(false);

	$effect(() => {
		if (open && !dialog.open) {
			region = browserHelpRegion();
			phone = canCall();
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	});

	const s = strings.help;
</script>

<dialog bind:this={dialog} onclose={() => (open = false)} aria-labelledby="help-headline">
	<h2 id="help-headline">{s.headline}</h2>
	<HelpLines {region} {phone} />
	<button type="button" class="back" onclick={() => (open = false)}>{overNote ? s.backToNote : s.back}</button>
</dialog>

<style>
	dialog {
		inline-size: min(100% - 2rem, 28rem);
		margin-block-end: 0;
		padding: 1.5rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
		border: 0;
		border-radius: 1rem 1rem 0 0;
		background: var(--surface);
		color: var(--ink);
	}

	dialog::backdrop {
		background: oklch(0% 0 0 / 35%);
	}

	h2 {
		margin-block-start: 0;
		font-size: 1.125rem;
		line-height: 1.35;
	}

	.back {
		display: inline-grid;
		place-items: center;
		inline-size: 100%;
		min-block-size: 44px;
		margin-block-start: 0.5rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: none;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
	}
</style>
