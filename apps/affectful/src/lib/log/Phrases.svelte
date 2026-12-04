<!-- "In your words": the exact phrases her notes used, in her serif, with how many check-ins used them. -->
<script lang="ts">
	import { strings } from '#lib/strings.ts';
	import type { Phrase } from './stats.ts';

	let { phrases }: { phrases: Phrase[] } = $props();
</script>

{#if phrases.length}
	<section>
		<h2>{strings.feeling.inYourWords}</h2>
		<ul>
			{#each phrases as p (p.text)}
				<li><span class="their-words">“{p.text}”</span>{#if p.times > 1}<span class="small-caps">× {p.times}</span>{/if}</li>
			{/each}
		</ul>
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
		gap: 4px 20px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
	}
</style>
