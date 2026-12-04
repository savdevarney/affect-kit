<!--
	The help lines by region: the sheet's, and screen A's
	with its extra lines (`screenA`: Crisis Text Line in the US, "Outside the US / Canada?").
	Static, so they work offline; calls do too.
-->
<script lang="ts">
	import { strings, HELP_URLS } from '#lib/strings.ts';
	import type { HelpRegion } from '#lib/safety/help-region.ts';

	let { region, phone, screenA = false }: { region: HelpRegion; phone: boolean; screenA?: boolean } = $props();

	const s = strings.help;
	const line = $derived(region === 'ca' ? s.ca : s.us);
	const outside = $derived(region === 'ca' ? strings.crisis.outsideCa : s.outsideUs);
</script>

{#if region === 'elsewhere'}
	<p><a href={HELP_URLS.findHelpline} target="_blank" rel="noopener noreferrer">{s.findHelpline}</a></p>
	<p>{s.dangerElsewhere}</p>
{:else}
	<p>{line.lifeline}</p>
	{#if phone}
		<div class="buttons">
			<a class="button" href={HELP_URLS.call988}>{line.call}</a>
			<a class="button" href={HELP_URLS.text988}>{line.text}</a>
		</div>
	{:else if region === 'ca'}
		<p><strong>{s.ca.callOrText}</strong></p>
	{:else}
		<p><strong>{s.us.callOrText}</strong>, <a href={HELP_URLS.chat988} target="_blank" rel="noopener noreferrer">{s.us.chat}</a></p>
	{/if}
	{#if screenA && region !== 'ca'}
		<p>{strings.crisis.crisisTextLine}</p>
	{/if}
	<p>
		<a href={HELP_URLS.findHelpline} target="_blank" rel="noopener noreferrer">{region === 'unsure' || screenA ? outside : s.findHelpline}</a>
	</p>
	<p>{region === 'unsure' ? s.dangerUnsure : s.danger911}</p>
{/if}

<style>
	.buttons {
		display: flex;
		gap: 0.75rem;
	}

	.button {
		flex: 1;
		display: inline-grid;
		place-items: center;
		min-block-size: 48px;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		text-decoration: none;
	}

	a:not(.button) {
		color: var(--ink);
	}
</style>
