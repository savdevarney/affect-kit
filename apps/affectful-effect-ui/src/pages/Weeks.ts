// Weeks (the Svelte routes/weeks, board WeeksMonth): this week by default, with ‹ to step back a
// week at a time. A row per feeling in the lexicon's reading order, then per area below a rule; a
// dot where it was logged, sized by how strong at most. No counts here: they're on the feeling and
// area pages, a tap away. Under each day, a small mark for whether there was a check-in.
// "Compare with last week" adds last week's days under each row, lighter, and shows only when that
// week has a check-in: nothing points at an empty past. An ARIA table, so each cell is announced.
//
// The week shown, the area filter and the comparison are held for this visit only, as in Svelte, so
// they live in the Model, not the URL.
import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
import { Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import { addDays, areaLabel, areasOf, SPIKE_DB_NAME, strings, weeksTable, weekStart, type Day, type WeekCell, type WeekRow } from '../domain.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { formatDay } from '../log/format.ts';
import { ReadToday } from '../log/today.ts';
import { AppRoute } from '../routes.ts';
import './Weeks.css';

const w = strings.views.weeks;
const LEVELS = ['a little', 'clearly', 'strongly'];
const ORDER = Object.keys(EMOTION_LABELS);

export const WeeksMessage = UiSchema.TaggedEnum({
	GotToday: { today: Schema.String },
	ClickedStep: { days: Schema.Number },
	ClickedFilter: { area: Schema.String },
	ClickedCompare: {},
});

const rangeOf = (start: Day) => `${formatDay(start, { month: 'short', day: 'numeric' })} – ${formatDay(addDays(start, 6), { day: 'numeric' })}`;
const nameOf = (row: WeekRow) => (row.kind === 'area' ? areaLabel(row.name) : row.name);
const colorOf = (row: WeekRow) => {
	const label = EMOTION_LABELS[row.name as keyof typeof EMOTION_LABELS];
	return row.kind === 'feeling' && label ? vaColor(label.v, label.a) : 'var(--ink)';
};
const cellLabel = (row: WeekRow, cell: WeekCell, last = false) =>
	`${nameOf(row)}, ${last ? `${w.lastWeek}, ` : ''}${formatDay(cell.day, { weekday: 'short', day: 'numeric', month: 'short' })}, ${
		cell.future ? 'still to come' : !cell.level || cell.dim ? 'not logged' : row.kind === 'feeling' ? LEVELS[cell.level - 1] : 'logged'
	}`;
const logged = (cells: ReadonlyArray<WeekCell>) => cells.some((c) => c.level && !c.future);

export const WeeksNoDeps = Html.component({
	name: 'Weeks',
	model: Schema.Struct({
		now: Schema.NullOr(Schema.String),
		// The shown week's Monday; null until the clock is read, then this week.
		shown: Schema.NullOr(Schema.String),
		area: Schema.NullOr(Schema.String),
		compare: Schema.Boolean,
	}),
	message: WeeksMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ now: null, shown: null, area: null, compare: false }).run(ReadToday.make().pipe(Command.map((today) => WeeksMessage.GotToday({ today })))),
	update: {
		GotToday: ($, { today }) => $.evolve({ now: today, shown: $.model.shown ?? weekStart(today) }),
		ClickedStep: ($, { days }) => ($.model.shown === null ? $ : $.evolve({ shown: addDays($.model.shown, days) })),
		ClickedFilter: ($, { area }) => $.evolve({ area: $.model.area === area ? null : area }),
		ClickedCompare: ($) => $.evolve({ compare: !$.model.compare }),
	},
	head: () => [Head.title(w.title)],
	view: (h, { now, shown, area, compare }) => {
		// Before the browser has read the clock (a prerender), there's no week to draw yet.
		if (now === null || shown === null) return h.div.class('weeks-page');

		const result = h.queries.checkIns;
		const all = AsyncResult.getOrElse(result, () => []);
		// weeksTable also returns the week before the shown one, for the comparison.
		const t = weeksTable(all, shown, now, ORDER, area);
		const filters = [...new Set(all.flatMap(areasOf))].sort();
		const thisWeek = shown === weekStart(now);
		const week = t.weeks[1];
		const lastHasCheckIns = t.checkIns.days[0] > 0;
		const showCompare = compare && lastHasCheckIns;
		// Rows from the shown week, or from either week while comparing.
		const rows = t.rows.filter((row) => logged(row.weeks[1]) || (showCompare && logged(row.weeks[0])));
		const title = thisWeek ? w.thisWeek : rangeOf(shown);

		const dot = (row: WeekRow, cell: WeekCell) =>
			h.span
				.class('dot', row.kind === 'area' && 'square', cell.dim && 'dim')
				.style({ '--size': `${row.kind === 'feeling' ? 4 + cell.level * 3 : 9}px`, background: colorOf(row) });

		return h.div.class('weeks-page').children(
			h.h1.class('date').children(title),
			h.div.class('steps').children(
				h.button
					.class('step')
					.attr('type', 'button')
					.attr('aria-label', strings.log.earlierWeek)
					.on('click', WeeksMessage.ClickedStep({ days: -7 }))
					.children(`‹ ${rangeOf(addDays(shown, -7))}`),
				!thisWeek &&
					h.button
						.class('step')
						.attr('type', 'button')
						.attr('aria-label', strings.log.laterWeek)
						.on('click', WeeksMessage.ClickedStep({ days: 7 }))
						.children(`${rangeOf(addDays(shown, 7))} ›`),
			),
			// Six or fewer wrap; more scroll sideways under a fade, so none looks cut off.
			filters.length > 0 &&
				h.div
					.class('filters', filters.length <= 6 && 'wrap')
					.attr('role', 'group')
					.attr('aria-label', 'Show check-ins with')
					.children(
						filters.map((name) =>
							h.button
								.key(name)
								.attr('type', 'button')
								.attr('aria-pressed', area === name ? 'true' : 'false')
								.on('click', WeeksMessage.ClickedFilter({ area: name }))
								.children(areaLabel(name)),
						),
					),
			AsyncResult.isSuccess(result) && rows.length === 0
				? h.p.class('empty').children(strings.views.growing)
				: [
						h.div
							.class('table')
							.attr('role', 'table')
							.attr('aria-label', `${w.title}, ${title}`)
							.children(
								h.div.class('heads').attr('role', 'row').children(
									h.span.attr('role', 'columnheader'),
									week.map((d, i) => {
										const checked = t.checkIns.weeks[1][i]! > 0;
										return h.span
											.key(d)
											.attr('role', 'columnheader')
											.attr('aria-label', `${formatDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${d > now ? 'still to come' : checked ? w.checkedIn : w.noCheckIn}`)
											.children(
												h.span.class('letter', d === now && 'today').children(formatDay(d, { weekday: 'narrow' })),
												h.span.class('mark', checked && 'checked', d > now && 'future'),
											);
									}),
								),
								rows.flatMap((row, r) => [
									h.div
										.key(row.kind + row.name)
										.class(row.kind === 'area' && rows[r - 1]?.kind === 'feeling' && 'rule')
										.attr('role', 'row')
										.children(
											h.span
												.class(row.kind === 'area' && 'tab')
												.attr('role', 'rowheader')
												.children(
													h.a
														.attr('href', row.kind === 'feeling' ? AppRoute.Feeling.href({ search: { w: row.name } }) : AppRoute.Area.href({ search: { a: row.name } }))
														.children(nameOf(row)),
												),
											row.weeks[1].map((cell) => h.span.key(cell.day).attr('role', 'cell').attr('aria-label', cellLabel(row, cell)).children(cell.level > 0 && !cell.future && dot(row, cell))),
										),
									// Last week, under its row: the same marks, lighter.
									showCompare &&
										h.div
											.key(`last:${row.kind}${row.name}`)
											.class('last')
											.attr('role', 'row')
											.children(
												h.span.class('small-caps').attr('role', 'rowheader').children(r === 0 ? w.lastWeek : ''),
												row.weeks[0].map((cell) => h.span.key(cell.day).attr('role', 'cell').attr('aria-label', cellLabel(row, cell, true)).children(cell.level > 0 && dot(row, cell))),
											),
								]),
							),
						lastHasCheckIns &&
							h.button
								.class('compare')
								.attr('type', 'button')
								.attr('aria-expanded', showCompare ? 'true' : 'false')
								.on('click', WeeksMessage.ClickedCompare())
								.children(showCompare ? w.hideCompare : w.compare),
						h.p.class('caption').children(w.caption),
					],
		);
	},
});

export const Weeks = WeeksNoDeps.pipe(Component.provide(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))));
