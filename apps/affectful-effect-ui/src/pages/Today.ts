// The log's home (the Svelte +page.svelte, board LogHome): a week of days to step through, then the
// chosen day as a page: its date in the serif's italic, its count, and each check-in hanging from
// the margin. A day's dot is a check-in's face color, or grey when it had no face.
//
// The chosen day and the just-saved id live in the URL (`?day=`, `?saved=`), as in Svelte, so the
// page takes its route as props and keeps no copy. The Model holds only what the URL can't: today's
// date, read from the clock once the page runs in the browser, and whether the save's wash still
// shows.
import { vaColor, type ResolvedTheme } from 'affect-kit/core';
import { Clock, Effect, Layer, Schema, Stream } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Router, Subscription, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import { addDays, byDay, dayIn, SPIKE_DB_NAME, strings, weekOf, type Day } from '../domain.ts';
import { InstallBanner } from '../install/InstallBanner.ts';
import { InstallPrompt } from '../install/InstallPrompt.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { Entry } from '../log/Entry.ts';
import { formatDay, weekLabel } from '../log/format.ts';
import { Theme } from '../model.ts';
import { AppRoute } from '../routes.ts';
import './Today.css';

const s = strings.log;
const TodayRoute = AppRoute.subset(['Today']);

/** How long a just-saved entry keeps its wash and its "Saved" (the Svelte Entry's 4 s). */
export const SAVED_WASH = '4 seconds';

export const TodayMessage = UiSchema.TaggedEnum({
	GotToday: { today: Schema.String },
	ClickedDay: { day: Schema.String },
	FadedSaved: {},
});

// Commands never run in a prerender, so the server renders the page before it knows the day.
export const ReadToday = Command.make('affectful/ReadToday', {}, () => Clock.currentTimeMillis.pipe(Effect.map((now) => TodayMessage.GotToday({ today: dayIn(now) }))));

const ChevronLeft = <M>(h: Html.H<M>) =>
	h.svg.attrs({ width: '20', height: '20', viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }).children(h.path.attr('d', 'M12.5 4.5 7 10l5.5 5.5'));
const ChevronRight = <M>(h: Html.H<M>) =>
	h.svg.attrs({ width: '20', height: '20', viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }).children(h.path.attr('d', 'm7.5 4.5 5.5 5.5-5.5 5.5'));

export const TodayNoDeps = Html.component({
	name: 'Today',
	props: Schema.Struct({ route: TodayRoute, theme: Theme }),
	model: Schema.Struct({ now: Schema.NullOr(Schema.String), fresh: Schema.Boolean }),
	message: TodayMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ now: null, fresh: $.props.route.search.saved !== undefined }).run(ReadToday.make()),
	update: {
		GotToday: ($, { today }) => $.evolve({ now: today }),
		// Today is the bare `/`; another day is `?day=`. Either way the save's mark is done with, and the
		// history entry is replaced, so stepping through days doesn't fill the back button.
		ClickedDay: ($, { day }) =>
			$.run(Router.patchSearch(AppRoute, $.props.route, { day: day === $.model.now ? undefined : day, saved: undefined }).pipe(Command.asNoop)),
		FadedSaved: ($) => $.evolve({ fresh: false }),
	},
	subscriptions: ({ model, props }) => [
		model.fresh &&
			Subscription.make('saved-wash', props.route.search.saved ?? '', () => Stream.fromEffect(Effect.sleep(SAVED_WASH).pipe(Effect.as(TodayMessage.FadedSaved())))),
	],
	view: (h, { now, fresh }) => {
		const theme: ResolvedTheme = h.props.theme;
		const { day: dayParam, saved } = h.props.route.search;
		const savedId = saved ?? null;
		const result = h.queries.checkIns;
		const loaded = AsyncResult.isSuccess(result);
		const all = AsyncResult.getOrElse(result, () => []);

		// Before the browser has read the clock (a prerender), there's no week to draw yet.
		if (now === null) return h.div.class('today').children(InstallBanner(h, { key: 'install', props: {} }));

		const day: Day = dayParam ?? now;
		const week = weekOf(day);
		const days = byDay(all);
		const entries = days.get(day) ?? [];
		const isToday = day === now;

		return h.div.class('today').children(
			InstallBanner(h, { key: 'install', props: {} }),
			h.div.class('week-head').children(
				h.button.class('week-step').attr('type', 'button').attr('aria-label', s.earlierWeek).on('click', TodayMessage.ClickedDay({ day: addDays(week[0]!, -7) })).children(ChevronLeft(h)),
				h.span.class('small-caps').children(weekLabel(week)),
				h.button
					.class('week-step')
					.attr('type', 'button')
					.attr('aria-label', s.laterWeek)
					.disabled(week[6]! >= now)
					.on('click', TodayMessage.ClickedDay({ day: addDays(week[0]!, 7) }))
					.children(ChevronRight(h)),
			),
			h.div
				.class('days')
				.attr('role', 'group')
				.attr('aria-label', 'Days this week')
				.children(
					week.map((d) => {
						const those = days.get(d) ?? [];
						return h.button
							.key(d)
							.attr('type', 'button')
							.attr('aria-pressed', d === day ? 'true' : 'false')
							.attr('aria-label', `${formatDay(d, { weekday: 'long', month: 'long', day: 'numeric' })}, ${those.length ? s.count(those.length) : s.none}`)
							.disabled(d > now)
							.on('click', TodayMessage.ClickedDay({ day: d }))
							.children(
								h.span.class('wd').children(formatDay(d, { weekday: 'narrow' })),
								h.span.class('dom').children(formatDay(d, { day: 'numeric' })),
								h.span
									.class('dots')
									.attr('aria-hidden', 'true')
									.children(those.slice(0, 4).map((c) => h.span.key(c.id).style({ background: c.rating?.face ? vaColor(c.rating.face.v, c.rating.face.a) : 'var(--dots)' }))),
							);
					}),
				),
			// Just saved: the live region says so once the list has loaded.
			h.p.class('visually-hidden').attr('aria-live', 'polite').children(savedId !== null && loaded ? strings.checkin.saved : ''),
			h.header.class('day-head').children(
				h.h1.class('date').children(isToday ? s.today : formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })),
				entries.length > 0 && h.span.class('small-caps').children(s.count(entries.length)),
			),
			AsyncResult.isFailure(result) && h.p.attr('role', 'alert').children('Couldn’t read this device’s check-ins.'),
			loaded && entries.length === 0
				? h.p.class('empty').children(all.length === 0 ? s.firstRun : s.none)
				: [
						h.ol.class('page').children(entries.map((c) => Entry(h, c, { theme, justSaved: c.id === savedId, fresh }))),
						entries.length > 0 && h.p.class('hint').children(s.chipHint),
					],
		);
	},
});

export const Today = TodayNoDeps.pipe(
	Component.provide(Layer.mergeAll(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME))), InstallPrompt.layerBrowser)),
);
