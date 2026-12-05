<!-- The full list ("Add what's going on", a placeholder title): every area, picked by hand. -->
<script lang="ts">
	import { AREAS, areaLabel } from '#lib/areas/areas.ts';
	import { strings } from '#lib/strings.ts';
	import Sheet from '#lib/Sheet.svelte';

	let { open = $bindable(false), present, onadd }: { open?: boolean; present: readonly string[]; onadd: (name: string) => void } = $props();

	const s = strings.checkin;
	const choices = $derived(AREAS.filter((area) => !present.includes(area)));
</script>

<Sheet bind:open label={s.collection.addArea}>
	<h2>{s.collection.addArea}</h2>
	<ul>
		{#each choices as area (area)}
			<li>
				<button
					type="button"
					onclick={() => {
						onadd(area);
						open = false;
					}}
				>
					<span class="name">{areaLabel(area)}</span>
					<span class="covers">{(s.why.areaCovers as Record<string, string>)[area]}</span>
				</button>
			</li>
		{/each}
	</ul>
</Sheet>

<style>
	h2 {
		margin: 0 0 0.5rem;
		font-size: 1.375rem;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	button {
		display: grid;
		inline-size: 100%;
		min-block-size: 52px;
		padding: 0.5rem 0;
		border: 0;
		border-block-end: 1px solid var(--line);
		background: none;
		color: var(--ink);
		font: inherit;
		text-align: start;
		cursor: pointer;
	}

	.covers {
		font-size: 0.8125rem;
		color: var(--ink-soft);
	}
</style>
