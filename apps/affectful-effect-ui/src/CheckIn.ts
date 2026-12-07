/**
 * The check-in flow as one component: rate, write, save, and the safety check after. Props, Model and
 * messages are Schemas; init, update and view are pure. The two side effects (reading the clock,
 * saving) are Commands that update returns as data, and the saved list is a query.
 */
import { Layer } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Component } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from './CheckIns.ts';
import { GetStartTime, GetToday, SaveCheckIn } from './commands.ts';
import { byDay, noteFollowUp, SPIKE_DB_NAME } from './domain.ts';
import { ListCheckIns } from './ListCheckIns.ts';
import { CheckInMessage, CheckInModel, CheckInProps, Screen } from './model.ts';
import { canSave, hasWords, noteToKeep } from './rules.ts';
import { FollowUpView, HomeView, RateView, WriteView } from './view.ts';

export const CheckInFlowNoDeps = Html.component({
	name: 'CheckInFlow',
	props: CheckInProps,
	model: CheckInModel,
	message: CheckInMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ today: null, screen: Screen.Home(), startedAt: null, savedId: null }).run(GetToday.make()),

	// One pure handler per message. A screen's messages only count on that screen: a rater event
	// that lands after the step is gone changes nothing.
	update: {
		GotToday: ($, { today }) => $.evolve({ today }),

		ClickedStartCheckIn: ($) => $.evolve({ screen: Screen.Rate({ rating: null, wordsRevealed: false }), startedAt: null, savedId: null }).run(GetStartTime.make()),

		GotStartTime: ($, { at }) => $.evolve({ startedAt: at }),

		ClickedClose: ($) => $.evolve({ screen: Screen.Home() }),

		ChangedRating: ($, { rating }) =>
			$.evolve({ screen: (screen) => (Screen.guards.Rate(screen) ? Screen.Rate({ ...screen, rating }) : screen) }),

		RevealedWords: ($) => $.evolve({ screen: (screen) => (Screen.guards.Rate(screen) ? Screen.Rate({ ...screen, wordsRevealed: true }) : screen) }),

		ClickedNext: ($) =>
			$.evolve({
				screen: (screen) =>
					Screen.guards.Rate(screen) && hasWords(screen.rating) ? Screen.Write({ rating: screen.rating, note: '', saving: false, saveFailed: false }) : screen,
			}),

		ClickedJustANote: ($) =>
			$.evolve({ screen: (screen) => (Screen.guards.Rate(screen) ? Screen.Write({ rating: null, note: '', saving: false, saveFailed: false }) : screen) }),

		UpdatedNote: ($, { text }) => $.evolve({ screen: (screen) => (Screen.guards.Write(screen) ? Screen.Write({ ...screen, note: text }) : screen) }),

		ClickedSave: ($) => {
			const screen = $.model.screen;
			if (!Screen.guards.Write(screen) || screen.saving || !canSave(screen.rating, screen.note)) return $.model;
			return $.evolve({ screen: Screen.Write({ ...screen, saving: true, saveFailed: false }) }).run(
				SaveCheckIn.make({ rating: screen.rating, note: noteToKeep(screen.note), startedAt: $.model.startedAt }),
			);
		},

		// The note is saved as written; only then does the safety check run on it, and its answer
		// goes nowhere but the screen it raises (the Svelte app's rule). The list refetches itself:
		// SaveCheckIn invalidated it.
		SucceededSaveCheckIn: ($, { checkIn }) => {
			const next = noteFollowUp(checkIn.note);
			return $.evolve({ savedId: checkIn.id, screen: next === 'none' ? Screen.Home() : Screen.FollowUp({ kind: next }) });
		},

		FailedSaveCheckIn: ($) =>
			$.evolve({ screen: (screen) => (Screen.guards.Write(screen) ? Screen.Write({ ...screen, saving: false, saveFailed: true }) : screen) }),

		ClickedDone: ($) => $.evolve({ screen: Screen.Home() }),
	},

	view: (h, model) => {
		const theme = h.props.theme;
		return h.div.children(
			Screen.match(model.screen, {
				Home: () => {
					// Until the device's day and check-ins are known (and always, in a prerender), the
					// page shows its frame: the heading and the check-in button.
					const loaded = model.today !== null && AsyncResult.isSuccess(h.queries.checkIns);
					const all = AsyncResult.getOrElse(h.queries.checkIns, () => []);
					const today = model.today === null ? [] : (byDay(all).get(model.today) ?? []);
					return HomeView(h, today, all.length > 0, loaded, AsyncResult.isFailure(h.queries.checkIns), model.savedId, theme);
				},
				Rate: ({ rating, wordsRevealed }) => RateView(h, rating, wordsRevealed),
				Write: ({ rating, note, saving, saveFailed }) => WriteView(h, rating, note, saving, saveFailed, theme),
				FollowUp: ({ kind }) => FollowUpView(h, kind),
			}),
		);
	},
});

/** The app's own wiring: the device's IndexedDB, under the spike's database name. */
export const CheckInFlow = CheckInFlowNoDeps.pipe(
	Component.provide(Layer.mergeAll(SaveCheckIn.layer, ListCheckIns.layer).pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))),
);
