<script lang="ts">
	import { strings } from '#lib/strings.ts';
	import { getStore } from '#lib/storage/context.ts';
	import { backupFileName, exportBackup, importBackup, parseBackup } from '#lib/storage/backup.ts';
	import HelpLink from '#lib/help/HelpLink.svelte';
	import { suggestAgain, suppressedPairs, type SuppressedPair } from 'affect-kit/text';
	import { DEFAULT_SETTINGS, type Settings } from '#lib/storage/types.ts';
	import { isKept } from '#lib/storage/persist.ts';
	import { HYBRID_AREAS } from '#lib/areas/areas.ts';
	import { jevAvailable } from '#lib/areas/jev-client.ts';

	const store = getStore();
	const s = strings.settings;
	const c = strings.settingsCheckin;

	// Settings › Check-in: the suggest switch and the "Not suggested" list, saved as they change.
	let settings = $state<Settings>(DEFAULT_SETTINGS);
	$effect(() => {
		store.settings().then((saved) => (settings = saved));
	});
	const notSuggested = $derived(suppressedPairs(settings.dismissals));
	async function save(next: Settings) {
		settings = next;
		await store.saveSettings($state.snapshot(next));
	}
	const setSuggest = (on: boolean) => save({ ...$state.snapshot(settings), suggest: on });
	const setJev = (on: boolean) => save({ ...$state.snapshot(settings), jev: on });
	const setUnchecked = (on: boolean) => save({ ...$state.snapshot(settings), jevUnchecked: on });
	const unsuppress = (pair: SuppressedPair) => save({ ...$state.snapshot(settings), dismissals: suggestAgain($state.snapshot(settings).dismissals, pair) });

	let status = $state('');
	let kept = $state<boolean | null>(null);
	$effect(() => {
		isKept().then((answer) => (kept = answer));
	});
	let confirmDelete = $state<HTMLDialogElement>();

	async function download() {
		const json = JSON.stringify(await exportBackup(store), null, '\t');
		const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
		const a = Object.assign(document.createElement('a'), { href: url, download: backupFileName() });
		a.click();
		URL.revokeObjectURL(url);
	}

	async function upload(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const parsed = parseBackup(await file.text());
		if (!parsed.ok) {
			status = s.importFailed[parsed.reason];
			return;
		}
		const result = await importBackup(store, parsed.backup);
		status = s.imported(result.added, result.updated);
	}

	async function deleteEverything() {
		await store.clear();
		status = s.deleted;
	}
</script>

<h1>{s.title}</h1>

<section aria-labelledby="checkin">
	<h2 id="checkin">{c.title}</h2>
	<label class="switch">
		<input type="checkbox" role="switch" checked={settings.suggest} onchange={(e) => setSuggest(e.currentTarget.checked)} />
		<span>{c.suggest}</span>
	</label>
	<p class="line">{c.suggestLine}</p>
	<!-- Only builds that read with the note model say so. -->
	{#if HYBRID_AREAS.length > 0}<p class="line">{c.modelLine}</p>{/if}

	<!-- Read with Jev (Labs): off by default; only where the app has a Turnstile key. -->
	{#if jevAvailable()}
		<label class="switch">
			<input type="checkbox" role="switch" checked={settings.jev === true} disabled={!settings.suggest} onchange={(e) => setJev(e.currentTarget.checked)} />
			<span>{c.jev}</span>
		</label>
		<p class="line">{c.jevLine}</p>
		<!-- Only under Read with Jev, and only while it's on. -->
		{#if settings.jev}
			<label class="switch">
				<input type="checkbox" role="switch" checked={settings.jevUnchecked === true} disabled={!settings.suggest} onchange={(e) => setUnchecked(e.currentTarget.checked)} />
				<span>{c.jevUnchecked}</span>
			</label>
			<p class="line">{c.jevUncheckedLine}</p>
		{/if}
	{/if}

	<h3>{c.notSuggested}</h3>
	<p class="line">{c.notSuggestedLine}</p>
	{#if notSuggested.length}
		<ul class="pairs">
			{#each notSuggested as pair (pair.kind + pair.name + pair.phrase)}
				<li>
					<span>{c.pairRow(pair.name, pair.phrase)}</span>
					<button type="button" onclick={() => unsuppress(pair)}>{c.suggestAgain}</button>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<section aria-labelledby="data">
	<h2 id="data">{s.dataTitle}</h2>
	<p>{settings.jev && settings.suggest ? s.dataLineJev : s.dataLine}</p>
	{#if kept !== null}
		<p class="kept">{#if kept}<span aria-hidden="true">✓ </span>{s.kept}{:else}{s.mayClear}{/if}</p>
	{/if}

	<div class="row">
		<button type="button" onclick={download}>{s.export}</button>
		<span>{s.exportLine}</span>
	</div>

	<div class="row">
		<label class="button">
			{s.import}
			<input type="file" accept="application/json,.json" onchange={upload} />
		</label>
		<span>{s.importLine}</span>
	</div>

	<div class="row">
		<button type="button" onclick={() => confirmDelete?.showModal()}>{s.delete}</button>
		<span>{s.deleteLine}</span>
	</div>

	<p role="status">{status}</p>
</section>

<footer>
	<HelpLink />
	<p class="credit">{s.credit.before}<a href={s.credit.href} rel="noopener noreferrer">{s.credit.link}</a>{s.credit.after}</p>
</footer>

<dialog bind:this={confirmDelete} aria-label={s.deleteConfirm}>
	<p>{s.deleteConfirm}</p>
	<div class="buttons">
		<button type="button" onclick={() => confirmDelete?.close()}>{s.deleteNo}</button>
		<button
			type="button"
			onclick={() => {
				confirmDelete?.close();
				deleteEverything();
			}}>{s.deleteYes}</button
		>
	</div>
</dialog>

<style>
	h2 {
		font-size: 1.375rem;
	}

	h3 {
		margin-block: 1.5rem 0.25rem;
		font-size: 1rem;
	}

	section {
		margin-block-end: var(--section);
	}

	.switch {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-block-size: 44px;
		cursor: pointer;

		& input {
			inline-size: 1.25rem;
			block-size: 1.25rem;
			accent-color: var(--ink);
		}
	}

	.line {
		margin-block: 0.25rem;
		font-size: 0.875rem;
		color: var(--ink-soft);
	}

	.pairs {
		margin: 0.5rem 0 0;
		padding: 0;
		list-style: none;

		& li {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
			border-block-end: 1px solid var(--line);
		}
	}

	.kept {
		font-size: 0.875rem;
		color: var(--ink-soft);
	}

	.row {
		display: grid;
		grid-template-columns: 11rem 1fr;
		gap: 1rem;
		align-items: center;
		margin-block: 0.75rem;

		@media (width < 30rem) {
			grid-template-columns: 1fr;
			gap: 0.25rem;
		}
	}

	.row span {
		color: var(--ink-soft);
		font-size: 0.9375rem;
	}

	button,
	.button {
		display: inline-grid;
		place-items: center;
		min-block-size: 44px;
		padding-inline: 1rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: none;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
	}

	.button input {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		opacity: 0;
	}

	.button:has(input:focus-visible) {
		outline: 2px solid var(--ink);
		outline-offset: 2px;
	}

	footer {
		margin-block-start: 2rem;
	}

	.credit {
		margin-block-start: 1.5rem;
		font-size: 0.875rem;
		color: var(--ink-soft);
	}

	dialog {
		border: 0;
		border-radius: 1rem;
		background: var(--surface);
		color: var(--ink);
	}

	dialog .buttons {
		display: flex;
		gap: 0.75rem;
		justify-content: end;
	}
</style>
