// A feeling and an area together (the Svelte routes/pair, board PairPage): how many check-ins had
// both, beside the totals, a strip of the days, and the check-ins themselves. Logged together means
// only that: the same check-in. Both come from the URL (`?w=&a=`).
import type { ResolvedTheme } from 'affect-kit/core';
import { Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import { areaLabel, feelingStats, pairStats, SPIKE_DB_NAME, strings } from '../domain.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { chipStyleOf } from '../log/chip.ts';
import { Entry } from '../log/Entry.ts';
import { PageHead, Strip } from '../log/overTime.ts';
import { ReadToday } from '../log/today.ts';
import { Theme } from '../model.ts';
import { AppRoute } from '../routes.ts';
import { feelingColor } from './FeelingPage.ts';
import './overTimePages.css';

const p = strings.pair;
const PairRoute = AppRoute.subset(['Pair']);

export const PairPageMessage = UiSchema.TaggedEnum({ GotToday: { today: Schema.String } });

export const PairPageNoDeps = Html.component({
	name: 'PairPage',
	props: Schema.Struct({ route: PairRoute, theme: Theme }),
	model: Schema.Struct({ now: Schema.NullOr(Schema.String) }),
	message: PairPageMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ now: null }).run(ReadToday.make().pipe(Command.map((today) => PairPageMessage.GotToday({ today })))),
	update: { GotToday: ($, { today }) => $.evolve({ now: today }) },
	head: ({ props }) => [Head.title(`${props.route.search.w ?? ''} ${p.and} ${areaLabel(props.route.search.a ?? '')}`)],
	view: (h, { now }) => {
		const theme: ResolvedTheme = h.props.theme;
		const feeling = h.props.route.search.w ?? '';
		const area = h.props.route.search.a ?? '';
		const result = h.queries.checkIns;
		const all = [...AsyncResult.getOrElse(result, () => [])];
		const ready = now !== null && AsyncResult.isSuccess(result);
		// The other areas this feeling was logged with, to step between pairs.
		const areas = now === null ? [] : feelingStats(all, feeling, now).areas.map((x) => x.name);
		const head = [
			...PageHead(h, {
				back: feeling,
				backHref: AppRoute.Feeling.href({ search: { w: feeling } }),
				label: 'Choose a pair',
				options: areas,
				current: area,
				href: (other) => AppRoute.Pair.href({ search: { w: feeling, a: other } }),
				show: areaLabel,
			}),
			h.p.class('pair').children(
				// A feeling always looks like a feeling: its own chip.
				h.a.class('chip').attr('href', AppRoute.Feeling.href({ search: { w: feeling } })).style(chipStyleOf(feeling, 1, theme)).children(feeling),
				' ',
				h.span.children(p.and),
				' ',
				h.a.class('tab').attr('href', AppRoute.Area.href({ search: { a: area } })).children(areaLabel(area)),
			),
		];
		if (!ready) return h.div.class('over-time-page').children(head);

		const stats = pairStats(all, feeling, area, now);
		return h.div.class('over-time-page').children(
			head,
			h.h1.children(p.headline(stats.n)),
			h.p.children(p.context(stats.total, stats.days, stats.ofDays)),
			Strip(h, { cells: stats.strip, label: `${feeling} and ${areaLabel(area)}, day by day`, caption: p.stripCaption, color: feelingColor(feeling) }),
			stats.checkIns.length > 0 &&
				h.section.class('latest').children(h.h2.children(p.list), h.ol.class('page').children(stats.checkIns.map((c) => Entry(h, c, { theme, showDay: true })))),
			h.p.class('footnote').children(p.footnote),
		);
	},
});

export const PairPage = PairPageNoDeps.pipe(Component.provide(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))));
