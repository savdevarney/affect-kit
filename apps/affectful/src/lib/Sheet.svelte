<!--
	A sheet from the bottom, on the platform's <dialog>: focus and Escape come free. A modal dialog
	doesn't close on a backdrop tap by itself, and phones have no Escape, so a tap on the backdrop
	closes it here, and there's always a visible ✕ (the full list had no way out).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { strings } from '#lib/strings.ts';

	let { open = $bindable(false), label, children }: { open?: boolean; label: string; children: Snippet } = $props();
	let dialog: HTMLDialogElement;

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});

	// Closing goes through `open`, so the effect above closes the dialog and the state can't drift (a
	// dialog closed directly doesn't always report its close event in time). Escape uses onclose.
	const close = () => (open = false);
	// A tap on the backdrop lands on the <dialog> itself; a tap on the sheet lands on its contents.
	const onbackdrop = (event: MouseEvent) => {
		if (event.target === dialog) close();
	};
</script>

<dialog bind:this={dialog} aria-label={label} onclose={() => (open = false)} onclick={onbackdrop}>
	{#if open}
		<div class="sheet">
			<button type="button" class="close" aria-label={strings.checkin.close} onclick={close}>
				<svg width="16" height="16" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" /></svg>
			</button>
			{@render children()}
		</div>
	{/if}
</dialog>

<style>
	dialog {
		inline-size: min(100%, 32rem);
		max-block-size: 92dvh;
		margin-block-end: 0;
		padding: 0;
		border: 0;
		border-radius: 1.25rem 1.25rem 0 0;
		background: var(--surface);
		color: var(--ink);
	}

	/* The padding lives inside, so a tap anywhere on the sheet is the sheet's, not the backdrop's. */
	.sheet {
		position: relative;
		padding: 1.25rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
	}

	.close {
		position: absolute;
		inset-block-start: 0.5rem;
		inset-inline-end: 0.5rem;
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-soft);
		cursor: pointer;
	}

	dialog::backdrop {
		background: oklch(0% 0 0 / 35%);
	}
</style>
