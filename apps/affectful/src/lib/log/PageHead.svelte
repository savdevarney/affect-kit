<!-- The over-time pages' head: back to the log, the window, and a picker of what else was logged. -->
<script lang="ts">
	import { strings } from '#lib/strings.ts';

	let {
		back = strings.feeling.back,
		backHref = '/',
		label,
		options,
		current,
		href,
		show = (name: string) => name,
	}: { back?: string; backHref?: string; label: string; options: string[]; current: string; href: (name: string) => string; show?: (name: string) => string } = $props();
</script>

<div class="head">
	<a class="back" href={backHref}>‹ {back}</a>
	<span class="small-caps">{strings.feeling.period}</span>
</div>

{#if options.length > 1}
	<nav class="picker" aria-label={label}>
		{#each options as name (name)}
			<a href={href(name)} aria-current={name === current ? 'page' : undefined}>{show(name)}</a>
		{/each}
	</nav>
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-block-size: 48px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		color: var(--ink);
		text-decoration: none;
	}

	.picker {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		padding-block: 4px;
		scrollbar-width: none;

		& a {
			flex: none;
			display: inline-flex;
			align-items: center;
			min-block-size: 36px;
			padding-inline: 12px;
			border-radius: 999px;
			box-shadow: inset 0 0 0 1px var(--dots);
			color: var(--ink-soft);
			font-size: 0.9375rem;
			text-decoration: none;

			&[aria-current='page'] {
				background: var(--ink);
				box-shadow: none;
				color: var(--surface);
			}
		}
	}
</style>
