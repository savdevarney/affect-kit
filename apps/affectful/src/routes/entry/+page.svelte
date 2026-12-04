<!--
	One check-in, shown as it was saved (board HistEntry): its feelings, its areas with where each came
	from, and her note.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { getStore } from '#lib/storage/context.ts';
	import { strings } from '#lib/strings.ts';
	import { loadCheckIns } from '#lib/log/checkins.svelte.ts';
	import { dayOf } from '#lib/log/days.ts';
	import Entry from '#lib/log/Entry.svelte';
	import { areaLabel } from '#lib/areas/areas.ts';

	const checkIns = loadCheckIns();
	const id = $derived(page.url.searchParams.get('id'));
	const checkIn = $derived(checkIns.list.find((c) => c.id === id));
	const fmt = (at: number, timeZone: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(at);
	const e = strings.entry;
	const store = getStore();
	let confirmDelete = $state<HTMLDialogElement>();

	async function remove() {
		if (!checkIn) return;
		const day = dayOf(checkIn);
		await store.delete(checkIn.id);
		await goto(`/?day=${day}`, { replace: true });
	}
</script>

{#if checkIn}
	<div class="head">
		<a class="back" href="/?day={dayOf(checkIn)}">‹ {strings.log.title}</a>
		<a class="edit" href="/checkin?edit={encodeURIComponent(checkIn.id)}">{e.edit}</a>
	</div>
	<h1 class="date">{fmt(checkIn.at, checkIn.timeZone, { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
	<ol class="page"><Entry {checkIn} /></ol>
	{#if checkIn.found.some((f) => f.kind === 'area' && f.state !== 'removed')}
		<ul class="sources">
			{#each checkIn.found.filter((f) => f.kind === 'area' && f.state !== 'removed') as f (f.name)}
				<li><span class="name">{areaLabel(f.name)}</span> <span class="from">{'reader' in f && f.reader === 'jev' ? ('checked' in f && f.checked === false ? strings.checkin.source.noteJevUnchecked : strings.checkin.source.noteJev) : strings.checkin.source[f.source]}</span></li>
			{/each}
		</ul>
	{/if}
	<p class="saved">
		{#if checkIn.editedAt}<span class="small-caps">{e.edited}</span> ·{/if}
		{strings.log.savedAt(fmt(checkIn.updatedAt, checkIn.timeZone, { timeStyle: 'short' }))}
	</p>
	<button type="button" class="delete" onclick={() => confirmDelete?.showModal()}>{e.delete}</button>

	<dialog bind:this={confirmDelete} aria-label={e.deleteConfirm}>
		<p>{e.deleteConfirm}</p>
		<div class="buttons">
			<button type="button" onclick={() => confirmDelete?.close()}>{e.deleteNo}</button>
			<button
				type="button"
				class="filled"
				onclick={() => {
					confirmDelete?.close();
					remove();
				}}>{e.deleteYes}</button
			>
		</div>
	</dialog>
{:else if checkIns.loaded}
	<a class="back" href="/">‹ {strings.log.title}</a>
	<p>{strings.log.none}</p>
{/if}

<style>
	.back {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		color: var(--ink);
		text-decoration: none;
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.edit {
		display: inline-grid;
		place-items: center;
		min-block-size: 44px;
		padding-inline: 0.5rem;
		color: var(--ink);
		font-weight: 600;
	}

	.delete {
		min-block-size: 44px;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-soft);
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
	}

	dialog {
		border: 0;
		border-radius: 1rem;
		background: var(--surface);
		color: var(--ink);

		& .buttons {
			display: flex;
			justify-content: end;
			gap: 0.75rem;
		}

		& button {
			min-block-size: 44px;
			padding-inline: 1.25rem;
			border: 1.5px solid var(--ink);
			border-radius: 999px;
			background: none;
			color: var(--ink);
			font: inherit;
			cursor: pointer;

			&.filled {
				background: var(--ink);
				color: var(--surface);
			}
		}
	}

	.date {
		font-style: italic;
	}

	.page {
		margin: var(--section) 0 0;
		padding: 0;
		list-style: none;
	}

	.sources {
		margin: 0 0 0 calc(4.75rem + 28px);
		padding: 0;
		list-style: none;
		font-size: 0.875rem;

		& .from {
			color: var(--ink-3);
		}
	}

	.saved {
		margin-block: var(--section);
		font-size: 0.8125rem;
		color: var(--ink-3);
	}
</style>
