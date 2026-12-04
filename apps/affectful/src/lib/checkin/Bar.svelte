<!--
	The check-in's bar: fixed to the foot of the screen, full-bleed and opaque, with a hairline on
	top. It reports its height so the screen can pad its own foot (`height` + 16 px) and the last
	chips always clear it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let { height = $bindable(0), children }: { height?: number; children: Snippet } = $props();
</script>

<footer class="bar" bind:clientHeight={height}>
	<div class="inner">{@render children()}</div>
</footer>

<style>
	.bar {
		position: fixed;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: 1;
		border-block-start: 1px solid var(--line);
		background: var(--surface);
	}

	.inner {
		max-inline-size: 40rem;
		margin-inline: auto;
		padding: 0.5rem var(--gutter) calc(0.75rem + env(safe-area-inset-bottom));
	}
</style>
