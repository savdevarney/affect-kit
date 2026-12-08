// One area over the last six weeks (the Svelte routes/area, board AreaPage): how often it came up
// beside the totals, a strip of the days, the feelings logged with it, the phrases her notes used,
// and its latest check-ins, three until she asks for all. Counts beside totals; nothing ranked.
// The area is the URL's (`?a=`); "see all" is held for the visit, as in Svelte.
import type { ResolvedTheme } from 'affect-kit/core';
import { Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import { areaLabel, areaStats, namesIn, SPIKE_DB_NAME, strings } from '../domain.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { Entry } from '../log/Entry.ts';
import { Counts, PageHead, Phrases, Strip } from '../log/overTime.ts';
import { ReadToday } from '../log/today.ts';
import { Theme } from '../model.ts';
import { AppRoute } from '../routes.ts';
import './overTimePages.css';

const a = strings.area;
const AreaRoute = AppRoute.subset(['Area']);

export const AreaPageMessage = UiSchema.TaggedEnum({ GotToday: { today: Schema.String }, ClickedSeeAll: {} });

export const AreaPageNoDeps = Html.component({
	name: 'AreaPage',
	props: Schema.Struct({ route: AreaRoute, theme: Theme }),
	model: Schema.Struct({ now: Schema.NullOr(Schema.String), all: Schema.Boolean }),
	message: AreaPageMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ now: null, all: false }).run(ReadToday.make().pipe(Command.map((today) => AreaPageMessage.GotToday({ today })))),
	update: {
		GotToday: ($, { today }) => $.evolve({ now: today }),
		ClickedSeeAll: ($) => $.evolve({ all: true }),
	},
	head: ({ props }) => [Head.title(areaLabel(props.route.search.a ?? ''))],
	view: (h, { now, all: seeAll }) => {
		const theme: ResolvedTheme = h.props.theme;
		const name = h.props.route.search.a ?? '';
		const result = h.queries.checkIns;
		const all = [...AsyncResult.getOrElse(result, () => [])];
		const ready = now !== null && AsyncResult.isSuccess(result);
		const names = now === null ? { feelings: [], areas: [] } : namesIn(all, now);
		const head = [
			...PageHead(h, { label: 'Choose an area', options: names.areas, current: name, href: (n) => AppRoute.Area.href({ search: { a: n } }), show: areaLabel }),
			h.h1.children(areaLabel(name)),
		];
		if (!ready) return h.div.class('over-time-page').children(head);

		const stats = areaStats(all, name, now);
		const latest = seeAll ? stats.latest : stats.latest.slice(0, 3);
		return h.div.class('over-time-page').children(
			head,
			h.p.children(a.mentioned(stats.n, stats.total, stats.days, stats.ofDays)),
			Strip(h, { cells: stats.strip, label: `${areaLabel(name)}, day by day`, caption: `${a.stripKey.mentioned} · ${a.stripKey.without} · ${a.stripKey.blank}` }),
			Counts(h, {
				title: a.withFeelings,
				note: a.together,
				items: stats.feelings,
				href: (feeling) => AppRoute.Pair.href({ search: { w: feeling, a: name } }),
				aria: (item) => `${item.name}, ${strings.log.count(item.n)} with both`,
			}),
			Phrases(h, stats.phrases),
			stats.latest.length > 0 &&
				h.section.class('latest').children(
					h.div.class('latest-head').children(
						h.h2.children(a.latest),
						stats.latest.length > 3 && !seeAll && h.button.attr('type', 'button').on('click', AreaPageMessage.ClickedSeeAll()).children(a.seeAll(stats.latest.length)),
					),
					h.ol.class('page').children(latest.map((c) => Entry(h, c, { theme, showDay: true }))),
				),
		);
	},
});

export const AreaPage = AreaPageNoDeps.pipe(Component.provide(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))));
