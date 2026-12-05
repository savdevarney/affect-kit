<!-- A section of names with their counts, each linking on; alphabetical, never ranked. -->
<script lang="ts">
	import type { Counted } from './stats.ts';

	let {
		title,
		note,
		items,
		href,
		aria,
		show = (name: string) => name,
	}: { title: string; note?: string; items: Counted[]; href?: (name: string) => string; aria: (item: Counted) => string; show?: (name: string) => string } = $props();
</script>

{#if items.length}
	<section>
		<h2>{title}</h2>
		<ul>
			{#each items as item (item.name)}
				<li>
					{#if href}
						<a href={href(item.name)} aria-label={aria(item)}>{show(item.name)}<span class="n">{item.n}</span></a>
					{:else}
						<span aria-label={aria(item)}>{show(item.name)}<span class="n">{item.n}</span></span>
					{/if}
				</li>
			{/each}
		</ul>
		{#if note}<p class="note">{note}</p>{/if}
	</section>
{/if}

<style>
	section {
		margin-block-start: var(--section);
	}

	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.375rem;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	a,
	span:not(.n) {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-block-size: 40px;
		padding-inline: 12px;
		border-radius: 8px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--dots);
		color: var(--ink);
		text-decoration: none;
	}

	.n {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}

	.note {
		margin-block: 0.75rem 0;
		font-size: 0.8125rem;
		color: var(--ink-3);
	}
</style>
