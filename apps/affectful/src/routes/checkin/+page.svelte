<!--
	The check-in. The state is one reducer (#lib/checkin/flow.ts) in a rune: an event in, a new state
	out, so every screen draws from the same plain data, like a store with one action stream.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { recordDismissals, suppressedPairs } from 'affect-kit/text';
	import { checkinReducer, collection, createCheckin, editCheckin, toCheckIn, type CheckinEvent } from '#lib/checkin/flow.ts';
	import type { CheckIn } from '#lib/storage/types.ts';
	import { dayOf } from '#lib/log/days.ts';
	import StepRate from '#lib/checkin/StepRate.svelte';
	import StepNote from '#lib/checkin/StepNote.svelte';
	import RaterSheet from '#lib/checkin/RaterSheet.svelte';
	import WhySheet from '#lib/checkin/WhySheet.svelte';
	import AreaPicker from '#lib/checkin/AreaPicker.svelte';
	import FollowUp from '#lib/help/FollowUp.svelte';
	import { noteFollowUp, type NoteFollowUp } from '#lib/safety/help-level.ts';
	import { askToKeep } from '#lib/storage/persist.ts';
	import { HEARD_TIMING } from 'affect-kit/text';
	import * as model from '#lib/areas/model-client.ts';
	import { JEV_LATE_MS, JEV_WAIT_MS, jevAvailable, jevRecentlyUnavailable, prepareJev, readWithJev, type JevNoteRead } from '#lib/areas/jev-client.ts';
	import { jevMayAdd } from '#lib/areas/areas.ts';
	import { mayReadBack } from '#lib/safety/help-level.ts';
	import { getStore } from '#lib/storage/context.ts';
	import { DEFAULT_SETTINGS, type Settings } from '#lib/storage/types.ts';
	import { strings } from '#lib/strings.ts';

	const store = getStore();

	let checkin = $state(createCheckin());
	const dispatch = (event: CheckinEvent) => (checkin = checkinReducer(checkin, event));

	// /checkin?edit=<id>: a saved check-in, opened on step 2 as saved.
	const editId = page.url.searchParams.get('edit');
	let editing = $state<CheckIn | null>(null);
	if (editId) {
		store.get(editId).then((saved) => {
			if (!saved) return;
			editing = saved;
			checkin = editCheckin(saved);
		});
	}

	let settings = $state<Settings>(DEFAULT_SETTINGS);
	$effect(() => {
		store.settings().then((saved) => (settings = saved));
	});

	let raterOpen = $state(false);
	let whyName = $state<string | null>(null);
	let pickerOpen = $state(false);
	let saveFailed = $state(false);
	let followUp = $state<Exclude<NoteFollowUp, 'none'> | null>(null);

	const whyEntry = $derived(checkin.heard.found.find((f) => f.kind === 'area' && f.name === whyName) ?? null);

	// The note model, warmed when step 2 opens, once there's a saved check-in (it's downloaded after
	// the first). Quiet: the lists read alone until it's ready, or if it never is.
	$effect(() => {
		if (checkin.phase !== 'write' || !settings.suggest) return;
		store.all().then((all) => {
			if (all.length > 0) model.warm();
		});
		if (jevOn()) prepareJev();
	});

	// Read with Jev (Labs). Each Done is a session; Save, close or a new Done ends it, and a late
	// answer from an ended session is dropped, so a saved entry never changes after the fact.
	const unchecked = () => settings.jev === true && settings.jevUnchecked === true;
	const jevOn = () => settings.suggest && settings.jev === true && jevAvailable() && jevMayAdd(unchecked());
	let jevSession = 0;
	let reading = $state(false);
	// A chip never arrives under a finger: Jev's areas wait for it to lift.
	let fingerDown = false;
	let afterFinger: Array<() => void> = [];
	const fingerUp = () => {
		fingerDown = false;
		afterFinger.splice(0).forEach((f) => f());
	};
	const whenFingerUp = (f: () => void) => (fingerDown ? afterFinger.push(f) : f());
	const addJev = (session: number, read: JevNoteRead) =>
		whenFingerUp(() => session === jevSession && dispatch({ type: 'jevRead', read, suppressed: suppressedPairs(settings.dismissals), unchecked: unchecked() }));

	// Done reads the note (and runs the crisis check); it saves at once unless the read added something.
	// The model gets the heard moment's budget; slower, and the lists answer alone.
	async function done() {
		const text = checkin.draft;
		const session = ++jevSession;
		// Jev only after the crisis check: readWithJev sends nothing for a note it raises at any level.
		const jev = jevOn() ? readWithJev(text, checkin.rating, JEV_LATE_MS) : null;
		const read = settings.suggest ? await model.read(text, HEARD_TIMING.budgetMs) : null;
		dispatch({ type: 'done', suggest: settings.suggest, suppressed: suppressedPairs(settings.dismissals), model: read, thresholds: model.modelThresholds() });
		if (!jev) {
			if (checkin.saveNow) void save();
			return;
		}
		if (!checkin.saveNow) {
			// The heard moment is up: Jev's areas join it when they come.
			void jev.then((r) => r && addJev(session, r));
			return;
		}
		// Nothing new from the hybrid: Done would save now. Wait for Jev a little, unless it's been down.
		if (jevRecentlyUnavailable() || !mayReadBack(text, checkin.rating)) {
			void save();
			return;
		}
		reading = true;
		const r = await Promise.race([jev, new Promise<null>((resolve) => setTimeout(() => resolve(null), JEV_WAIT_MS))]);
		reading = false;
		if (session !== jevSession) return;
		if (r) dispatch({ type: 'jevRead', read: r, suppressed: suppressedPairs(settings.dismissals), unchecked: unchecked() });
		if (checkin.saveNow) void save();
	}

	async function save() {
		jevSession++;
		// IndexedDB stores plain objects; $state holds reactive proxies, so save a snapshot.
		const edited = editing ? $state.snapshot(editing) : undefined;
		const { checkIn, dismissals } = toCheckIn($state.snapshot(checkin), {
			id: edited?.id ?? crypto.randomUUID(),
			now: Date.now(),
			timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
			edited,
		});
		try {
			await store.put(checkIn);
			if (dismissals.length > 0) {
				const plain = $state.snapshot(settings);
				await store.saveSettings({ ...plain, dismissals: recordDismissals(plain.dismissals, dismissals) });
			}
		} catch {
			saveFailed = true;
			return;
		}
		// Now there's something to keep: ask the browser to keep it (quietly; Settings shows the answer),
		// and fetch the note model in the background for next time.
		void askToKeep();
		if (settings.suggest) model.warm();
		// The check runs on the note as saved, and its answer goes nowhere but this screen.
		saved = checkIn;
		const next = noteFollowUp(checkIn.note);
		if (next === 'none') await land();
		else followUp = next;
	}

	// Every save lands on the log, on the check-in's day, where it inks in: seeing it as written is
	// the confirmation. Closing without saving goes back where it came from.
	let saved = $state<CheckIn | null>(null);
	const land = () => (saved ? goto(`/?day=${dayOf(saved)}&saved=${encodeURIComponent(saved.id)}`) : close());
	const close = () => (jevSession++, goto(editId ? `/entry?id=${encodeURIComponent(editId)}` : '/'));
</script>

<svelte:window onpointerdown={() => (fingerDown = true)} onpointerup={fingerUp} onpointercancel={fingerUp} />

<svelte:head><title>{strings.nav.checkIn} · {strings.app.name}</title></svelte:head>

<div class="screen">
	{#if followUp}
		<FollowUp {followUp} ondone={land} />
	{:else if checkin.phase === 'rate'}
		<StepRate onnext={(rating) => dispatch({ type: 'next', rating })} onjustanote={() => dispatch({ type: 'justANote' })} onclose={close} />
	{:else}
		<StepNote
			{checkin}
			{dispatch}
			onrate={() => (raterOpen = true)}
			onwhy={(name) => (whyName = name)}
			onaddarea={() => (pickerOpen = true)}
			ondone={done}
			onsave={save}
			onclose={close}
			editing={editing !== null}
			suggest={settings.suggest}
			{reading}
			jev={jevOn()}
		/>
		{#if saveFailed}<p class="failed" role="alert">{strings.checkin.saveFailed}</p>{/if}
	{/if}
</div>

<RaterSheet bind:open={raterOpen} rating={checkin.rating} onrated={(rating) => dispatch({ type: 'rated', rating })} />
<WhySheet
	bind:open={() => whyName !== null, (open) => !open && (whyName = null)}
	entry={whyEntry}
	ontakeoff={(name) => dispatch({ type: 'takeOff', name })}
/>
<AreaPicker bind:open={pickerOpen} present={collection(checkin).areas.map((a) => a.name)} onadd={(name) => dispatch({ type: 'addArea', name })} />

<style>
	.screen {
		display: flex;
		flex-direction: column;
		min-block-size: calc(100dvh - 3rem);
	}

	.failed {
		color: var(--ink);
		font-weight: 600;
	}
</style>
