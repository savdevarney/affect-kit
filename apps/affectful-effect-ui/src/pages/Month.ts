// Month (the Svelte routes/month, board WeeksMonth): the current month in focus, as a calendar,
// Monday first. Each day holds the colours of the feeling words named, as slices in the order
// logged, never blended (colour means a feeling word across the app). A grey ring is a day with no
// check-in, days to come are blank, and today has an ink outline. Below it, the feelings named
// most this month, without numbers. Earlier months and the whole year open only on request, and
// only once there's a past with check-ins.
//
// The month in focus and what's open below it are held for this visit only, as in Svelte.
import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
import { Effect, Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import { monthGrid, monthsWithCheckIns, SPIKE_DB_NAME, strings, topFeelings, type CheckIn, type MonthDay } from '../domain.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { ReadToday } from '../log/today.ts';
import { AppRoute } from '../routes.ts';
import './Month.css';

const m = strings.views.month;

export const MonthMessage = UiSchema.TaggedEnum({
	GotToday: { today: Schema.String },
	ClickedMonth: { month: Schema.String },
	ClickedWholeYear: {},
	ClickedEarlier: {},
});

/** Opening a month from below the calendar brings the page back to its top, as Svelte's scrollTo did. */
export const ScrollToTop = Command.make('affectful/ScrollToTop', {}, () => Effect.sync(() => globalThis.scrollTo?.({ top: 0 })));

const monthName = (month: string, options: Intl.DateTimeFormatOptions = { month: 'long' }) =>
	new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(Date.parse(`${month}-15T12:00:00Z`));
// A known Monday-to-Sunday week, for the weekday letters in this locale.
const WEEKDAYS = ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25'].map((d) =>
	new Intl.DateTimeFormat(undefined, { weekday: 'narrow', timeZone: 'UTC' }).format(Date.parse(`${d}T12:00:00Z`)),
);
// Each feeling word its own slice, in its word's colour (as on the chips), in the order logged; a
// check-in with no words is a grey slice. A conic gradient of hard stops.
const wordColor = (name: string | null) => {
	const label = name === null ? undefined : EMOTION_LABELS[name as keyof typeof EMOTION_LABELS];
	return label ? vaColor(label.v, label.a) : 'var(--dots)';
};
const slices = (day: MonthDay) => {
	const step = 100 / day.words.length;
	return `conic-gradient(${day.words.map((word, i) => `${wordColor(word)} ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
};
const dayLabel = (day: MonthDay) =>
	`${new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${day.day}T12:00:00Z`))}, ${
		day.future ? 'still to come' : day.words.length ? day.words.map((w) => w ?? m.noWords).join(', ') : m.noCheckIn
	}`;
const yearOf = (focus: string) => Array.from({ length: 12 }, (_, i) => `${focus.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`);

export const MonthNoDeps = Html.component({
	name: 'Month',
	model: Schema.Struct({
		now: Schema.NullOr(Schema.String),
		// 'YYYY-MM'; null until the clock is read, then this month.
		focus: Schema.NullOr(Schema.String),
		earlierOpen: Schema.Boolean,
		wholeYear: Schema.Boolean,
	}),
	message: MonthMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ now: null, focus: null, earlierOpen: false, wholeYear: false }).run(ReadToday.make().pipe(Command.map((today) => MonthMessage.GotToday({ today })))),
	update: {
		GotToday: ($, { today }) => $.evolve({ now: today, focus: $.model.focus ?? today.slice(0, 7) }),
		ClickedMonth: ($, { month }) => $.evolve({ focus: month, wholeYear: false }).run(ScrollToTop.make().pipe(Command.asNoop)),
		ClickedWholeYear: ($) => $.evolve({ wholeYear: true }),
		ClickedEarlier: ($) => $.evolve({ earlierOpen: !$.model.earlierOpen }),
	},
	head: () => [Head.title(m.title)],
	view: (h, { now, focus, earlierOpen, wholeYear }) => {
		// Before the browser has read the clock (a prerender), there's no month to draw yet.
		if (now === null || focus === null) return h.div.class('month-page');

		const all: ReadonlyArray<CheckIn> = AsyncResult.getOrElse(h.queries.checkIns, () => []);
		const current = now.slice(0, 7);
		const earlier = monthsWithCheckIns([...all]).filter((month) => month < current);
		const open = (month: string) => MonthMessage.ClickedMonth({ month });
		const backTo = h.button.class('quiet').attr('type', 'button').on('click', open(current)).children(m.backTo(monthName(current)));
		const pips = (month: string, wide: boolean) =>
			h.span.class('mini', wide && 'wide').children(
				monthGrid([...all], month, now)
					.flat()
					.map((day, i) =>
						wide
							? h.span.key(String(i)).class('pip', day === null && 'none').style({ background: day !== null && day.words.length > 0 ? slices(day) : undefined })
							: h.span.key(String(i)).class('pip', day !== null && day.words.length > 0 && 'on', day === null && 'none'),
					),
			);

		if (wholeYear) {
			return h.div.class('month-page').children(
				h.h1.class('date').children(focus.slice(0, 4)),
				backTo,
				h.div.class('year').children(
					yearOf(focus).map((month) =>
						h.button
							.key(month)
							.class('small', month === current && 'current')
							.attr('type', 'button')
							.attr('aria-label', monthName(month, { month: 'long', year: 'numeric' }))
							.on('click', open(month))
							.children(h.span.class('name').children(monthName(month, { month: 'short' })), pips(month, false)),
					),
				),
			);
		}

		const top = topFeelings([...all], focus);
		return h.div.class('month-page').children(
			h.h1.class('date').children(monthName(focus)),
			earlier.length > 0
				? h.button.class('quiet', 'small-caps').attr('type', 'button').on('click', MonthMessage.ClickedWholeYear()).children(`‹ ${focus.slice(0, 4)}`)
				: h.span.class('quiet', 'small-caps').children(now.slice(0, 4)),
			h.div
				.class('calendar')
				.attr('role', 'grid')
				.attr('aria-label', monthName(focus, { month: 'long', year: 'numeric' }))
				.children(
					h.div.class('weekdays').attr('role', 'row').children(WEEKDAYS.map((letter, i) => h.span.key(String(i)).attr('role', 'columnheader').children(letter))),
					monthGrid([...all], focus, now).map((week, w) =>
						h.div
							.key(String(w))
							.attr('role', 'row')
							.children(
								week.map((day, i) =>
									day === null
										? h.span.key(String(i)).class('blank').attr('role', 'gridcell')
										: h.span
												.key(String(i))
												.class('day', day.day === now && 'today', day.future && 'future', !day.future && day.words.length === 0 && 'none')
												.attr('role', 'gridcell')
												.attr('aria-label', dayLabel(day))
												.style({ background: day.words.length > 0 ? slices(day) : undefined }),
								),
							),
					),
				),
			top.length > 0 && [
				h.h2.class('small-caps').children(m.namedMost),
				h.ul.class('top').children(top.map((name) => h.li.key(name).children(h.a.attr('href', AppRoute.Feeling.href({ search: { w: name } })).children(name)))),
			],
			h.p.class('caption').children(m.caption),
			focus !== current && backTo,
			// Nothing points at an empty past: these show only once an earlier month has a check-in.
			earlier.length > 0 && [
				h.button
					.class('more')
					.attr('type', 'button')
					.attr('aria-expanded', earlierOpen ? 'true' : 'false')
					.on('click', MonthMessage.ClickedEarlier())
					.children(earlierOpen ? m.hideEarlier : m.earlier),
				...(earlierOpen ? [
					h.div.class('earlier').children(
						earlier.map((month) =>
							h.button
								.key(month)
								.class('small')
								.attr('type', 'button')
								.attr('aria-label', monthName(month, { month: 'long', year: 'numeric' }))
								.on('click', open(month))
								.children(h.span.class('name').children(monthName(month, { month: 'short', year: 'numeric' })), pips(month, true)),
						),
					),
					h.button.class('more').attr('type', 'button').on('click', MonthMessage.ClickedWholeYear()).children(m.wholeYear),
				] : []),
			],
		);
	},
});

export const Month = MonthNoDeps.pipe(Component.provide(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))));
