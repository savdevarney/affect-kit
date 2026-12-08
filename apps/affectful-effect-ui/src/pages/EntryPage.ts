// One check-in, shown as it was saved (the Svelte routes/entry, board HistEntry): its feelings, its
// areas with where each came from, her note, when it was saved, Edit, and Delete behind a confirm.
// The check-in comes from the same query as the log; the id is the URL's (`?id=`).
import type { ResolvedTheme } from 'affect-kit/core';
import { Effect, Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { AlertDialog } from 'effect/ui/kit';

import { CheckIns, CheckInsTag } from '../CheckIns.ts';
import { areaLabel, dayOf, SPIKE_DB_NAME, strings, type CheckIn, type CheckInFound } from '../domain.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { Entry } from '../log/Entry.ts';
import { Theme } from '../model.ts';
import { AppNavigation } from '../navigation.ts';
import { AppRoute } from '../routes.ts';
import '../ui/confirm.css';
import './EntryPage.css';

const e = strings.entry;
const EntryRoute = AppRoute.subset(['Entry']);

export const EntryPageMessage = UiSchema.TaggedEnum({
	ClickedDelete: {},
	RequestedCloseConfirm: {},
	ConfirmedDelete: {},
	FinishedDelete: { deleted: Schema.Boolean },
});

/** Deletes one check-in from the device. Every check-in query refetches. */
export class DeleteCheckIn extends Command.Service<DeleteCheckIn>()('affectful/DeleteCheckIn', {
	args: { id: Schema.String },
	success: Schema.Boolean,
	invalidates: () => [CheckInsTag],
}) {
	static readonly layer = this.toLayer(
		CheckIns.use((checkIns) =>
			Effect.succeed(({ id }: { id: string }) =>
				checkIns.delete(id).pipe(
					Effect.as(true),
					Effect.orElseSucceed(() => false),
				),
			),
		),
	);
}

const fmt = (at: number, timeZone: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { ...options, timeZone }).format(at);

/** Where an area came from, as its sheet in history says it: Jev's carry their reader. */
const sourceOf = (f: CheckInFound) =>
	f.reader === 'jev' ? (f.checked === false ? strings.checkin.source.noteJevUnchecked : strings.checkin.source.noteJev) : strings.checkin.source[f.source];

export const EntryPageNoDeps = Html.component({
	name: 'EntryPage',
	props: Schema.Struct({ route: EntryRoute, theme: Theme }),
	model: Schema.Struct({ confirming: Schema.Boolean, deleting: Schema.Boolean }),
	message: EntryPageMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: () => ({ confirming: false, deleting: false }),
	update: {
		ClickedDelete: ($) => $.evolve({ confirming: true }),
		RequestedCloseConfirm: ($) => $.evolve({ confirming: false }),
		ConfirmedDelete: ($) => {
			const id = $.props.route.search.id;
			if (id === undefined || $.model.deleting) return $.evolve({ confirming: false });
			return $.evolve({ confirming: false, deleting: true }).run(DeleteCheckIn.make({ id }).pipe(Command.map((deleted) => EntryPageMessage.FinishedDelete({ deleted }))));
		},
		// Deleted: back to its day, replacing this page in history, so Back doesn't land on a page
		// that's gone. The day is read before the list refetches without it.
		FinishedDelete: ($, { deleted }) => {
			const checkIn = findIn(AsyncResult.getOrElse($.queries.checkIns, () => []), $.props.route.search.id);
			if (!deleted || checkIn === undefined) return $.evolve({ deleting: false });
			return $.run(AppNavigation.Today.replace({ params: {}, search: { day: dayOf(checkIn) } }).pipe(Command.asNoop));
		},
	},
	head: () => [Head.title(strings.log.title)],
	view: (h, { confirming }) => {
		const theme: ResolvedTheme = h.props.theme;
		const result = h.queries.checkIns;
		const checkIn = findIn(AsyncResult.getOrElse(result, () => []), h.props.route.search.id);

		if (checkIn === undefined) {
			return h.div
				.class('entry-page')
				.children(
					AsyncResult.isSuccess(result) && [h.a.class('back').attr('href', AppRoute.Today.href()).children(`‹ ${strings.log.title}`), h.p.children(strings.log.none)],
				);
		}

		const areas = checkIn.found.filter((f) => f.kind === 'area' && f.state !== 'removed');
		return h.div.class('entry-page').children(
			h.div.class('head').children(
				h.a.class('back').attr('href', AppRoute.Today.href({ search: { day: dayOf(checkIn) } })).children(`‹ ${strings.log.title}`),
				h.a.class('edit').attr('href', AppRoute.CheckIn.href({ search: { edit: checkIn.id } })).children(e.edit),
			),
			h.h1.class('date').children(fmt(checkIn.at, checkIn.timeZone, { weekday: 'long', month: 'long', day: 'numeric' })),
			h.ol.class('page').children(Entry(h, checkIn, { theme })),
			areas.length > 0 &&
				h.ul.class('sources').children(areas.map((f) => h.li.key(f.name).children(h.span.class('name').children(areaLabel(f.name)), ' ', h.span.class('from').children(sourceOf(f))))),
			h.p
				.class('saved')
				.children(checkIn.editedAt !== undefined && [h.span.class('small-caps').children(e.edited), ' · '], strings.log.savedAt(fmt(checkIn.updatedAt, checkIn.timeZone, { timeStyle: 'short' }))),
			h.button.class('delete').attr('type', 'button').on('click', EntryPageMessage.ClickedDelete()).children(e.delete),
			// An alert dialog, as Svelte's modal <dialog> was: a press outside doesn't close it, Escape
			// does, and focus starts on Keep, the answer that loses nothing.
			AlertDialog(h, {
				props: { open: confirming },
				onEmit: { RequestedOpen: () => undefined, RequestedClose: () => EntryPageMessage.RequestedCloseConfirm(), Settled: () => undefined },
				view: (dialog) =>
					h.div.class('confirm-slot').children(
						dialog.portal(h.div)?.children(
							dialog.backdrop(h.div.class('confirm-backdrop')),
							dialog.viewport(h.div.class('confirm-viewport')).children(
								// Named by its question, as Svelte's <dialog aria-label> was; the kit's title part is a heading.
								dialog.popup(h.div.class('confirm')).attr('aria-label', e.deleteConfirm).children(
									dialog.description(h.p).children(e.deleteConfirm),
									h.div.class('buttons').children(
										dialog.initialFocus(dialog.close(h.button.attr('type', 'button'))).children(e.deleteNo),
										h.button.class('filled').attr('type', 'button').on('click', EntryPageMessage.ConfirmedDelete()).children(e.deleteYes),
									),
								),
							),
						),
					),
			}),
		);
	},
});

const findIn = (all: ReadonlyArray<CheckIn>, id: string | undefined) => (id === undefined ? undefined : all.find((c) => c.id === id));

export const EntryPage = EntryPageNoDeps.pipe(
	Component.provide(Layer.mergeAll(ListCheckIns.layer, DeleteCheckIn.layer).pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))),
);
