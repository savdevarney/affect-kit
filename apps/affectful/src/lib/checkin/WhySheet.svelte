<!-- The ⓘ sheet on an area (board OneCollection): what the area covers, and why it's here. -->
<script lang="ts">
	import type { Found } from 'affect-kit/text';
	import { JEV_LIST_VERSION, JEV_UNCHECKED } from '#lib/areas/areas.ts';
	import type { CheckInFound } from '#lib/storage/types.ts';
	import { strings } from '#lib/strings.ts';
	import Sheet from '#lib/Sheet.svelte';
	import { areaLabel } from '#lib/areas/areas.ts';

	let { open = $bindable(false), entry, ontakeoff }: { open?: boolean; entry: Found | null; ontakeoff: (name: string) => void } = $props();

	const s = strings.checkin.why;
	// A kept unchecked Labs area: how often it was right on the test notes, out of 100, rounded down.
	const unchecked = $derived(entry && (entry as CheckInFound).checked === false ? Math.floor((JEV_UNCHECKED[entry.name]?.precision ?? 0) * 100) : null);
	const covers = $derived(entry ? (s.areaCovers as Record<string, string>)[entry.name] : undefined);
</script>

<Sheet bind:open label={entry ? areaLabel(entry.name) : ''}>
	{#if entry}
		<h2>{areaLabel(entry.name)}</h2>
		{#if covers}<p>{covers}</p>{/if}
		{#if entry.source === 'note'}
			<!-- Who read it: the person can always see what sent their note. -->
			<p class="from">{entry.listVersion === JEV_LIST_VERSION ? s.readByJev : s.readOnDevice}</p>
			<p>{s.kept}</p>
			{#if unchecked !== null}<p>{s.unchecked(unchecked)}</p>{/if}
		{:else}
			<p>{strings.checkin.source[entry.source]}</p>
		{/if}
		<div class="buttons">
			<button type="button" onclick={() => (open = false)}>{s.keep}</button>
			<button
				type="button"
				onclick={() => {
					ontakeoff(entry.name);
					open = false;
				}}>{s.takeOff}</button
			>
		</div>
	{/if}
</Sheet>

<style>
	h2 {
		margin: 0 0 0.5rem;
		font-size: 1.375rem;
	}

	.from {
		margin-block-end: 0;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.buttons {
		display: flex;
		gap: 0.75rem;
		margin-block-start: 1rem;

		& button {
			flex: 1;
			min-block-size: 48px;
			border: 1.5px solid var(--ink);
			border-radius: 999px;
			background: none;
			color: var(--ink);
			font: inherit;
			cursor: pointer;
		}
	}
</style>
