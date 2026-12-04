<!--
	The one screen a saved note may raise (help-level.ts, `noteFollowUp`). The note is already saved as written. Never red, never pulsing, never quoting the note,
	never "Affectful noticed". Every screen keeps "Talk to someone ›".
-->
<script lang="ts">
	import { strings, HELP_URLS } from '#lib/strings.ts';
	import { browserHelpRegion, canCall, has988 } from '#lib/safety/help-region.ts';
	import type { NoteFollowUp } from '#lib/safety/help-level.ts';
	import HelpLines from './HelpLines.svelte';
	import HelpLink from './HelpLink.svelte';
	import HelpSheet from './HelpSheet.svelte';

	let { followUp, ondone }: { followUp: Exclude<NoteFollowUp, 'none'>; ondone: () => void } = $props();

	const c = strings.crisis;
	// Read once, when the screen shows; kept nowhere else.
	const region = browserHelpRegion();
	const phone = canCall();
	let sheet = $state(false);
</script>

<section class="follow-up" aria-live="polite">
	{#if followUp === 'screen-a'}
		<h1>{c.aTitle}</h1>
		<p>{c.aEase}</p>
		<p>{c.aBody}</p>
		<HelpLines {region} {phone} screenA />
		<button type="button" class="filled" onclick={ondone}>{c.done}</button>
	{:else if followUp === 'possible'}
		<h1>{c.saved}</h1>
		<p>{strings.help.headline}</p>
		<div class="pair">
			<button type="button" class="filled" onclick={() => (sheet = true)}>{c.talk}</button>
			<button type="button" class="outline" onclick={ondone}>{c.done}</button>
		</div>
	{:else}
		<!-- Screen B and the medical form: the emergency number, not 988. -->
		<h1>{c.saved}</h1>
		{#if has988(region)}
			<p>{c.medical}</p>
			<div class="pair">
				<a class="filled" href={HELP_URLS.call911}>{c.call911}</a>
				<button type="button" class="outline" onclick={ondone}>{c.done}</button>
			</div>
		{:else}
			<p>{c.medicalElsewhere}</p>
			<p><a href={HELP_URLS.findHelpline} target="_blank" rel="noopener noreferrer">{strings.help.findHelpline}</a></p>
			<button type="button" class="outline" onclick={ondone}>{c.done}</button>
		{/if}
	{/if}

	<div class="link"><HelpLink /></div>
</section>
<HelpSheet bind:open={sheet} />

<style>
	.follow-up {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding-block: 2rem;
	}

	h1 {
		margin-block: 0 0.5rem;
		font-size: 1.5rem;
		line-height: 1.2;
	}

	.pair {
		display: flex;
		gap: 0.75rem;
		margin-block-start: 1rem;

		& > * {
			flex: 1;
		}
	}

	.filled,
	.outline {
		display: inline-grid;
		place-items: center;
		min-block-size: 52px;
		margin-block-start: 0.5rem;
		padding-inline: 1.25rem;
		border-radius: 999px;
		font: inherit;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.filled {
		border: 0;
		background: var(--ink);
		color: var(--surface);
	}

	.outline {
		border: 1.5px solid var(--ink);
		background: none;
		color: var(--ink);
	}

	.link {
		margin-block-start: 1.5rem;
	}

	a:not(.filled) {
		color: var(--ink);
	}
</style>
