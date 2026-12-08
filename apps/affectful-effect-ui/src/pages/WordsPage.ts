// Words (the Svelte routes/words, board Edges): feelings on the left, areas on the right, and a thin
// curve between two that were logged in the same check-in, in the feeling's colour, darker for more
// check-ins. The 8 most-named feelings by default, all on request; areas ordered so curves cross
// less. Tap either side to trace it and list its pairs. Logged together means only that. The table
// form lists every pair with its count.
//
// What's picked, the table and "show all" are held for the visit, as in Svelte.
import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
import { Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import { areaLabel, edgeLayout, edges, SPIKE_DB_NAME, strings, type Edge } from '../domain.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { ReadToday } from '../log/today.ts';
import { AppRoute } from '../routes.ts';
import './WordsPage.css';

const e = strings.views.edges;
// The 8 most-named feelings by default (too dense); every one on request.
const LIMIT = 8;
const ROW = 44;

const Side = Schema.Literals(['feeling', 'area']);
type Side = typeof Side.Type;
const Pick = Schema.Struct({ side: Side, name: Schema.String });

export const WordsPageMessage = UiSchema.TaggedEnum({
	GotToday: { today: Schema.String },
	ClickedName: { side: Side, name: Schema.String },
	ClickedTable: {},
	ClickedShowAll: {},
});

const dotColor = (name: string) => {
	const label = EMOTION_LABELS[name as keyof typeof EMOTION_LABELS];
	return label ? vaColor(label.v, label.a) : 'var(--dots)';
};
// A horizontal S-curve: flat at both ends, so it leaves and meets each label level.
const curve = (y1: number, y2: number) => `M 0 ${y1} C 50 ${y1}, 50 ${y2}, 100 ${y2}`;

export const WordsPageNoDeps = Html.component({
	name: 'WordsPage',
	model: Schema.Struct({ now: Schema.NullOr(Schema.String), pick: Schema.NullOr(Pick), table: Schema.Boolean, showAll: Schema.Boolean }),
	message: WordsPageMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ now: null, pick: null, table: false, showAll: false }).run(ReadToday.make().pipe(Command.map((today) => WordsPageMessage.GotToday({ today })))),
	update: {
		GotToday: ($, { today }) => $.evolve({ now: today }),
		// The same name again lets go of it.
		ClickedName: ($, { side, name }) => $.evolve({ pick: $.model.pick?.side === side && $.model.pick.name === name ? null : { side, name } }),
		ClickedTable: ($) => $.evolve({ table: !$.model.table }),
		ClickedShowAll: ($) => $.evolve({ showAll: !$.model.showAll, pick: null }),
	},
	head: () => [Head.title(e.title)],
	view: (h, { now, pick, table, showAll }) => {
		const result = h.queries.checkIns;
		const all = [...AsyncResult.getOrElse(result, () => [])];
		const data = now === null ? { feelings: [], areas: [], edges: [], checkInsWith: new Map<string, number>() } : edges(all, now);
		const layout = edgeLayout(data, showAll ? null : LIMIT);

		const height = Math.max(layout.feelings.length, layout.areas.length) * ROW;
		// Each column is centred in the figure's height.
		const yOf = (list: ReadonlyArray<string>, name: string) => (height - list.length * ROW) / 2 + list.indexOf(name) * ROW + ROW / 2;
		const max = Math.max(1, ...layout.edges.map((x) => x.n));
		const on = (x: Edge) => pick === null || (pick.side === 'feeling' ? x.feeling === pick.name : x.area === pick.name);
		// Tracing: what the chosen label joins to stays; the rest fades.
		const linked = new Set(pick === null ? [] : layout.edges.filter(on).flatMap((x) => [`feeling:${x.feeling}`, `area:${x.area}`]));
		const faded = (side: Side, name: string) => pick !== null && !(pick.side === side && pick.name === name) && !linked.has(`${side}:${name}`);
		const picked = (side: Side, name: string) => (pick?.side === side && pick.name === name ? 'true' : 'false');
		const pairHref = (x: Edge) => AppRoute.Pair.href({ search: { w: x.feeling, a: x.area } });

		const body =
			AsyncResult.isSuccess(result) && now !== null && data.edges.length === 0
				? h.p.class('empty').children(strings.views.growing)
				: table
					? h.table.children(
							h.thead.children(h.tr.children(h.th.attr('scope', 'col').children('Feeling'), h.th.attr('scope', 'col').children('Area'), h.th.attr('scope', 'col').children('Check-ins'))),
							h.tbody.children(
								data.edges.map((x) =>
									h.tr.key(x.feeling + x.area).children(h.td.children(x.feeling), h.td.children(areaLabel(x.area)), h.td.children(h.a.attr('href', pairHref(x)).children(String(x.n)))),
								),
							),
						)
					: [
							h.figure.attr('aria-label', e.title).style({ blockSize: `${height}px` }).children(
								h.svg
									.class('lines')
									.attrs({ 'aria-hidden': 'true', viewBox: `0 0 100 ${height}`, preserveAspectRatio: 'none' })
									.children(
										layout.edges.map((x) =>
											// Thin, in the feeling's colour; the count is carried mostly by opacity.
											h.path.key(x.feeling + x.area).attrs({
												d: curve(yOf(layout.feelings, x.feeling), yOf(layout.areas, x.area)),
												stroke: dotColor(x.feeling),
												'stroke-width': String(1 + (x.n / max) * 1.5 + (pick !== null && on(x) ? 0.5 : 0)),
												'stroke-opacity': String(pick !== null ? (on(x) ? 0.9 : 0.05) : 0.18 + (x.n / max) * 0.32),
												'vector-effect': 'non-scaling-stroke',
											}),
										),
									),
								h.div.class('col', 'left').children(
									layout.feelings.map((name) =>
										h.button
											.key(name)
											.class(faded('feeling', name) && 'faded')
											.attr('type', 'button')
											.attr('aria-pressed', picked('feeling', name))
											.on('click', WordsPageMessage.ClickedName({ side: 'feeling', name }))
											.children(name, h.span.class('dot').attr('aria-hidden', 'true').style({ background: dotColor(name) })),
									),
								),
								h.div.class('col', 'right').children(
									layout.areas.map((name) =>
										h.button
											.key(name)
											.class('tab', faded('area', name) && 'faded')
											.attr('type', 'button')
											.attr('aria-pressed', picked('area', name))
											.on('click', WordsPageMessage.ClickedName({ side: 'area', name }))
											.children(areaLabel(name)),
									),
								),
							),
							data.feelings.length > LIMIT &&
								h.button.class('more').attr('type', 'button').on('click', WordsPageMessage.ClickedShowAll()).children(showAll ? e.showFewer : e.showAll(data.feelings.length)),
							h.p.class('caption').children(e.pick),
						];

		return h.div.class('words-page').children(
			h.div.class('head').children(
				h.span.class('small-caps').children(strings.feeling.period),
				h.button
					.class('toggle')
					.attr('type', 'button')
					.attr('aria-pressed', table ? 'true' : 'false')
					.on('click', WordsPageMessage.ClickedTable())
					.children(table ? strings.views.chart : strings.views.table),
			),
			h.h1.children(e.title),
			h.p.class('caption').children(e.caption),
			body,
			pick !== null &&
				h.section.attr('aria-live', 'polite').children(
					h.h2.children(pick.side === 'feeling' ? e.loggedWith(pick.name) : e.withFeelings(areaLabel(pick.name))),
					h.ul.children(
						data.edges.filter(on).map((x) =>
							h.li
								.key(x.feeling + x.area)
								.children(h.a.attr('href', pairHref(x)).children(h.span.children(pick.side === 'feeling' ? areaLabel(x.area) : x.feeling), h.span.class('n').children(`${x.n} ›`))),
						),
					),
					h.p.class('caption').children(strings.area.together),
				),
		);
	},
});

export const WordsPage = WordsPageNoDeps.pipe(Component.provide(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))));
