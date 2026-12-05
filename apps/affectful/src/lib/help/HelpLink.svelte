<!--
	"Talk to someone ›": quiet, like a footnote (about 15px, soft ink at 4.5:1 or better, no icon,
	color or underline, a 44px target). `prominent` is the same link in full ink, for the save after
	help is raised. The words, place and target never change.
-->
<script lang="ts">
	import { strings } from '#lib/strings.ts';
	import HelpSheet from './HelpSheet.svelte';

	let { prominent = false, overNote = false }: { prominent?: boolean; overNote?: boolean } = $props();
	let open = $state(false);
</script>

<button type="button" class="help-link" class:prominent aria-label={strings.help.linkLabel} onclick={() => (open = true)}>
	{strings.help.link}
</button>
<HelpSheet bind:open {overNote} />

<style>
	.help-link {
		min-block-size: 44px;
		padding-inline: 0;
		background: none;
		border: 0;
		font: inherit;
		font-size: 0.9375rem;
		color: var(--ink-soft);
		cursor: pointer;
		text-align: start;
	}

	.prominent {
		color: var(--ink);
	}
</style>
