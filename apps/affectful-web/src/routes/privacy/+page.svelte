<script lang="ts">
	import { strings } from '#lib/strings.ts';

	const p = strings.privacyPage;
</script>

<svelte:head><title>{p.title} · Affectful</title></svelte:head>

<article>
	<h1>{p.title}</h1>
	<p class="lede">{p.intro}</p>
	{#each p.sections as section (section.title)}
		<h2>{section.title}</h2>
		<p>{section.body}</p>
		{#if 'links' in section}
			<ul class="links">
				{#each section.links as link (link.href)}
					<li><a href={link.href} rel="noopener">{link.label}</a></li>
				{/each}
			</ul>
		{/if}
	{/each}
</article>

<style>
	article {
		max-inline-size: 40rem;
		padding-block: 2rem;
	}

	h1 {
		font-size: clamp(2rem, 4vw + 1rem, 3rem);
	}

	h2 {
		margin-block: 2rem 0.5rem;
		font-size: 1.375rem;
	}

	.links {
		margin-block: 0.5rem 0;
		padding-inline-start: 1.25rem;
	}

	.lede {
		font-size: 1.125rem;
		color: var(--ink-soft);
	}
</style>
