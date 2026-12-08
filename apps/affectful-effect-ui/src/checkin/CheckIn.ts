/**
 * The check-in (the Svelte routes/checkin/+page.svelte). The flow is the Svelte app's own pure
 * reducer (flow.ts), held in this Model: each message turns into one of its events, so every screen
 * draws from the same plain data, like a store with one action stream.
 *
 * What the Svelte page did with Promises, timers and a session counter is plain data here. Done
 * starts its reads as Commands; each answer comes back as a message tagged with the session that
 * asked, and update drops an answer from an ended session (Save, close or a newer Done end one), so
 * a saved entry never changes after the fact. Jev's race against JEV_WAIT_MS is two messages, and
 * whichever lands first wins. Areas that would arrive under a finger wait in the Model until it lifts.
 */
import { suppressedPairs } from 'affect-kit/text';
import { Effect, Layer, Schema, Stream } from 'effect';
import { Command, Component, Head, Subscription } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import {
	checkinReducer,
	createCheckin,
	dayOf,
	DEFAULT_SETTINGS,
	editCheckin,
	mayReadBack,
	noteFollowUp,
	SPIKE_DB_NAME,
	strings,
	type CheckinEvent,
	type CheckinState,
	type JevNoteRead,
} from '../domain.ts';
import { FollowUp } from '../help/FollowUp.ts';
import { KeepStorage } from '../KeepStorage.ts';
import { Theme } from '../model.ts';
import { AppNavigation } from '../navigation.ts';
import { AppSettings } from '../Settings.ts';
import { AskJev, checkInCommands, LoadEditing, ReadCheckInSettings, ReadNote, ReadStartTime, SaveCheckIn, SaveResult, WaitForJev, WarmReaders } from './commands.ts';
import { Jev } from './Jev.ts';
import { CheckInMessage, CheckInModel, CheckInRoute, jevOn, TOAST_FOR, unchecked } from './model.ts';
import { NoteModel } from './NoteModel.ts';
import { AreaPicker, RaterSheet, WhySheet } from './sheets.ts';
import { StepNote } from './StepNote.ts';
import { StepRate } from './StepRate.ts';
import './CheckIn.css';

/** One reducer event. An edit that offers undo bumps the toast, so its 5 s start over. */
const reduce = (m: CheckInModel, event: CheckinEvent): CheckInModel => {
	const flow = checkinReducer(m.flow, event);
	return { ...m, flow, toast: flow.undo !== null && flow.undo !== m.flow.undo ? m.toast + 1 : m.toast };
};

const addJevRead = (m: CheckInModel, read: JevNoteRead): CheckInModel =>
	reduce(m, { type: 'jevRead', read, suppressed: suppressedPairs(m.settings.dismissals), unchecked: unchecked(m.settings) });

/** A Jev answer joining the heard moment: now, or once the finger that's down lifts. */
const whenFingerUp = (m: CheckInModel, read: JevNoteRead): CheckInModel =>
	m.fingerDown ? { ...m, afterFinger: [...m.afterFinger, { session: m.session, read }] } : addJevRead(m, read);

/** Step 2 opening: warm the readers (only when the note is read for areas). */
const opensWriting = (before: CheckinState, after: CheckinState) => before.phase !== 'write' && after.phase === 'write';

export const CheckInNoDeps = Html.component({
	name: 'CheckIn',
	props: Schema.Struct({ route: CheckInRoute, theme: Theme }),
	model: CheckInModel,
	message: CheckInMessage,
}).make({
	init: ($) => {
		const editId = $.props.route.search.edit;
		const model: CheckInModel = {
			flow: createCheckin(0),
			editing: null,
			settings: DEFAULT_SETTINGS,
			jevAvailable: false,
			stepRating: null,
			revealed: false,
			sheet: 'none',
			whyName: null,
			sheetRating: null,
			session: 0,
			jev: null,
			reading: false,
			fingerDown: false,
			afterFinger: [],
			toast: 0,
			saving: false,
			saveFailed: false,
			followUp: null,
			saved: null,
		};
		const start = ReadStartTime.make().pipe(Command.map((at) => CheckInMessage.GotStartTime({ at })));
		const settings = ReadCheckInSettings.make({}).pipe(Command.map((loaded) => CheckInMessage.GotSettings(loaded)));
		return editId === undefined
			? $.set(model).run(start, settings)
			: $.set(model).run(start, settings, LoadEditing.make({ id: editId }).pipe(Command.map((checkIn) => CheckInMessage.GotEditing({ checkIn }))));
	},

	update: {
		// A new check-in is about the moment the page opened; an edit keeps the moment it was about.
		GotStartTime: ($, { at }) => ($.model.editing === null ? $.evolve({ flow: (flow) => ({ ...flow, startedAt: at }) }) : $.model),

		GotSettings: ($, { settings, jevAvailable }) => {
			const next = { ...$.model, settings, jevAvailable };
			// The Svelte effect reran when the settings arrived: warm now if step 2 is already open.
			return next.flow.phase === 'write' && settings.suggest ? $.set(next).run(WarmReaders.make({ jev: jevOn(next) }).pipe(Command.asNoop)) : $.set(next);
		},

		// A saved check-in, opened on step 2 as saved. Not on this device: a new check-in, as in Svelte.
		GotEditing: ($, { checkIn }) => (checkIn === null ? $.model : $.evolve({ editing: checkIn, flow: editCheckin(checkIn) })),

		ChangedStepRating: ($, { rating }) => $.evolve({ stepRating: rating }),
		RevealedWords: ($) => $.evolve({ revealed: true }),

		ClickedNext: ($) => {
			const rating = $.model.stepRating;
			if (rating === null || rating.labels.length === 0) return $.model;
			return writing($, reduce($.model, { type: 'next', rating }));
		},
		ClickedJustANote: ($) => writing($, reduce($.model, { type: 'justANote' })),

		// Closing without saving goes back where it came from, and ends the session.
		ClickedClose: ($) => {
			const id = $.model.editing?.id ?? $.props.route.search.edit;
			const go = id === undefined ? AppNavigation.Today.push({ params: {}, search: {} }) : AppNavigation.Entry.push({ params: {}, search: { id } });
			return $.evolve({ session: (n) => n + 1 }).run(go.pipe(Command.asNoop));
		},

		UpdatedNote: ($, { text }) => $.set(reduce($.model, { type: 'type', text })),
		ClickedQuote: ($) => writing($, reduce($.model, { type: 'edit' })),
		ClickedFeeling: ($, { name }) => $.set(reduce($.model, { type: 'stronger', name })),
		ClickedRemoveFeeling: ($, { name }) => $.set(reduce($.model, { type: 'removeFeeling', name })),
		ClickedTakeOff: ($, { name }) => $.set(reduce($.model, { type: 'takeOff', name })),
		ClickedOffer: ($, { name }) => $.set(reduce($.model, { type: 'keepOffer', name })),
		ClickedUndo: ($) => $.set(reduce($.model, { type: 'undo' })),
		FadedToast: ($) => $.set(reduce($.model, { type: 'dismissToast' })),

		ClickedRate: ($) => $.evolve({ sheet: 'rater', sheetRating: null }),
		ClickedArea: ($, { name }) => $.evolve({ sheet: 'why', whyName: name }),
		ClickedAddArea: ($) => $.evolve({ sheet: 'picker' }),

		ChangedSheetRating: ($, { rating }) => $.evolve({ sheetRating: rating }),
		// "Back to your note" applies the sheet's rating if it has words; closing it any other way doesn't.
		ClickedBackToNote: ($) => {
			const rating = $.model.sheetRating;
			const closed = { ...$.model, sheet: 'none' as const };
			return $.set(rating !== null && rating.labels.length > 0 ? reduce(closed, { type: 'rated', rating }) : closed);
		},
		RequestedCloseSheet: ($) => $.evolve({ sheet: 'none' }),
		ClickedKeepArea: ($) => $.evolve({ sheet: 'none' }),
		ClickedTakeOffInSheet: ($, { name }) => $.set(reduce({ ...$.model, sheet: 'none' }, { type: 'takeOff', name })),
		PickedArea: ($, { name }) => $.set(reduce({ ...$.model, sheet: 'none' }, { type: 'addArea', name })),

		// Done reads the note: the model within the heard moment's budget, and Jev at the same time when
		// it's on. Jev is asked only after the crisis check, inside the Jev service.
		ClickedDone: ($) => {
			const m = $.model;
			const session = m.session + 1;
			const text = m.flow.draft;
			const read = ReadNote.make({ text, suggest: m.settings.suggest }).pipe(Command.map((r) => CheckInMessage.GotNoteRead({ session, read: r })));
			if (!jevOn(m)) return $.set({ ...m, session, jev: null, reading: false }).run(read);
			const ask = AskJev.make({ text, rating: m.flow.rating }).pipe(Command.map((r) => CheckInMessage.GotJevRead({ session, read: r })));
			return $.set({ ...m, session, jev: { modelRead: false, answered: false, answer: null }, reading: false }).run(ask, read);
		},

		GotNoteRead: ($, { session, read }) => {
			if (session !== $.model.session) return $.model;
			const m = reduce($.model, {
				type: 'done',
				suggest: $.model.settings.suggest,
				suppressed: suppressedPairs($.model.settings.dismissals),
				model: read.model,
				thresholds: read.thresholds,
			});
			const jev = m.jev;
			// Jev off: save at once unless the read added something.
			if (jev === null) return m.flow.saveNow ? save($, m) : $.set(m);
			const marked = { ...m, jev: { ...jev, modelRead: true } };
			const done = { ...m, jev: null };
			if (!m.flow.saveNow) {
				// The heard moment is up: Jev's areas join it when they come.
				if (!jev.answered) return $.set(marked);
				return $.set(jev.answer === null ? done : whenFingerUp(done, jev.answer));
			}
			// Nothing new from the hybrid: Done would save now. Wait for Jev a little, unless it's been down.
			if (read.jevUnavailable || !mayReadBack(m.flow.draft, m.flow.rating)) return save($, done);
			// Jev already answered: the race is over before it started.
			if (jev.answered) {
				const joined = jev.answer === null ? done : addJevRead(done, jev.answer);
				return joined.flow.saveNow ? save($, joined) : $.set(joined);
			}
			return $.set({ ...marked, reading: true }).run(WaitForJev.make().pipe(Command.map(() => CheckInMessage.WaitedForJev({ session }))));
		},

		GotJevRead: ($, { session, read }) => {
			const m = $.model;
			if (session !== m.session || m.jev === null) return m;
			// Before the model's read: held for it.
			if (!m.jev.modelRead) return $.evolve({ jev: { ...m.jev, answered: true, answer: read } });
			// Done is waiting: the race is won.
			if (m.reading) {
				const joined = read === null ? { ...m, reading: false, jev: null } : addJevRead({ ...m, reading: false, jev: null }, read);
				return joined.flow.saveNow ? save($, joined) : $.set(joined);
			}
			// After the heard moment: its areas join, never under a finger.
			const done = { ...m, jev: null };
			return $.set(read === null ? done : whenFingerUp(done, read));
		},

		// Jev took too long: save without it. A later answer belongs to a session the save ended.
		WaitedForJev: ($, { session }) => {
			const m = $.model;
			if (session !== m.session || !m.reading) return m;
			const stopped = { ...m, reading: false, jev: null };
			return stopped.flow.saveNow ? save($, stopped) : $.set(stopped);
		},

		PressedPointer: ($) => $.evolve({ fingerDown: true }),
		LiftedPointer: ($) => {
			const held = $.model.afterFinger;
			const up: CheckInModel = { ...$.model, fingerDown: false, afterFinger: [] };
			return $.set(held.reduce<CheckInModel>((m, { session, read }) => (session === m.session ? addJevRead(m, read) : m), up));
		},

		ClickedSave: ($) => save($, $.model),

		// The check runs on the note as saved, and its answer goes nowhere but this screen.
		FinishedSave: ($, { result }) =>
			SaveResult.match(result, {
				Failed: () => $.evolve({ saving: false, saveFailed: true }),
				Saved: ({ checkIn }) => {
					const next = noteFollowUp(checkIn.note);
					const saved = { ...$.model, saving: false, saved: checkIn };
					return next === 'none' ? $.set(saved).run(land(checkIn)) : $.set({ ...saved, followUp: next });
				},
			}),

		FinishedFollowUp: ($) => ($.model.saved === null ? $.model : $.run(land($.model.saved))),
	},

	subscriptions: ({ model }) => [
		model.flow.undo !== null && Subscription.make('undo-toast', model.toast, () => Stream.fromEffect(Effect.sleep(TOAST_FOR).pipe(Effect.as(CheckInMessage.FadedToast())))),
		// A chip never arrives under a finger. Read only once step 2 can receive Jev's areas.
		model.flow.phase !== 'rate' && Subscription.make('finger', fingerEvents),
	],

	view: (h, model) => {
		const theme = h.props.theme;
		const s = strings.checkin;
		const rating = model.flow.rating;
		return h.div.class('checkin-screen').children(
			model.followUp !== null
				? FollowUp(h, { key: 'follow-up', props: { kind: model.followUp }, onEmit: { Done: () => CheckInMessage.FinishedFollowUp() } })
				: model.flow.phase === 'rate'
					? StepRate(h, model.stepRating, model.revealed)
					: StepNote(h, model, theme),
			model.followUp === null && model.flow.phase !== 'rate' && model.saveFailed && h.p.class('failed').attr('role', 'alert').children(s.saveFailed),
			RaterSheet(h, model.sheet === 'rater', rating),
			WhySheet(h, model.sheet === 'why', model.whyName === null ? null : (model.flow.heard.found.find((f) => f.kind === 'area' && f.name === model.whyName) ?? null)),
			AreaPicker(h, model.sheet === 'picker', model.flow),
		);
	},
	head: () => [Head.title(strings.nav.checkIn)],
});

// The update helpers below take the handler's `$`: a Step that can set the Model and run Commands.
type Step = Component.Step<CheckInModel, CheckInMessage, never>;

// Step 2 opened: the Svelte effect warmed the readers whenever the phase became 'write'.
function writing($: Step & { readonly model: CheckInModel }, next: CheckInModel) {
	return opensWriting($.model.flow, next.flow) && next.settings.suggest ? $.set(next).run(WarmReaders.make({ jev: jevOn(next) }).pipe(Command.asNoop)) : $.set(next);
}

/** Save ends the session: no late answer changes what's saved. A save already running isn't repeated. */
function save($: Step, m: CheckInModel) {
	if (m.saving) return $.set(m);
	const next = { ...m, session: m.session + 1, saving: true, saveFailed: false, jev: null, reading: false };
	return $.set(next).run(SaveCheckIn.make({ flow: m.flow, editing: m.editing, settings: m.settings }).pipe(Command.map((result) => CheckInMessage.FinishedSave({ result }))));
}

/** Every save lands on the log, on the check-in's day, where it inks in. */
const land = (checkIn: { id: string; at: number; timeZone: string }) =>
	AppNavigation.Today.push({ params: {}, search: { day: dayOf(checkIn), saved: checkIn.id } }).pipe(Command.asNoop);

/** The window's presses, read only in the browser (the prerender builds this, never runs it). */
const fingerEvents = Stream.suspend(() =>
	Stream.merge(
		Stream.fromEventListener<PointerEvent>(window, 'pointerdown').pipe(Stream.as(CheckInMessage.PressedPointer())),
		Stream.merge(Stream.fromEventListener<PointerEvent>(window, 'pointerup'), Stream.fromEventListener<PointerEvent>(window, 'pointercancel')).pipe(
			Stream.as(CheckInMessage.LiftedPointer()),
		),
	),
);

/** The device: the spike's IndexedDB, the note model's worker, Jev over the network, the browser. */
export const CheckInDevice = Layer.mergeAll(
	CheckIns.layerIndexedDb(SPIKE_DB_NAME),
	AppSettings.layerIndexedDb(SPIKE_DB_NAME),
	NoteModel.layerWorker,
	Jev.layerNetwork,
	KeepStorage.layerBrowser,
);

export const CheckIn = CheckInNoDeps.pipe(Component.provide(checkInCommands.pipe(Layer.provide(CheckInDevice))));
