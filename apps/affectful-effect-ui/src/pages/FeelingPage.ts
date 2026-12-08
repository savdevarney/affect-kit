// One feeling over the last six weeks (the Svelte routes/feeling, board FeelingPage): how often it
// was named beside the totals, how strongly, a strip of the days, the areas logged with it, the
// phrases her notes used, and the feelings named alongside. Counts beside totals; nothing ranked.
// The feeling is the URL's (`?w=`).
import { EMOTION_LABELS, vaColor } from 'affect-kit/core';
import { Layer, Schema } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { CheckIns } from '../CheckIns.ts';
import { areaLabel, feelingStats, namesIn, SPIKE_DB_NAME, strings } from '../domain.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { Counts, PageHead, Phrases, Strip } from '../log/overTime.ts';
import { ReadToday } from '../log/today.ts';
import { AppRoute } from '../routes.ts';
import './overTimePages.css';

const f = strings.feeling;
const FeelingRoute = AppRoute.subset(['Feeling']);

export const FeelingPageMessage = UiSchema.TaggedEnum({ GotToday: { today: Schema.String } });

export const feelingColor = (name: string) => {
	const label = EMOTION_LABELS[name as keyof typeof EMOTION_LABELS];
	return label ? vaColor(label.v, label.a) : 'var(--ink)';
};

export const FeelingPageNoDeps = Html.component({
	name: 'FeelingPage',
	props: Schema.Struct({ route: FeelingRoute }),
	model: Schema.Struct({ now: Schema.NullOr(Schema.String) }),
	message: FeelingPageMessage,
	queries: { checkIns: { query: ListCheckIns, args: () => ({}) } },
}).make({
	init: ($) => $.set({ now: null }).run(ReadToday.make().pipe(Command.map((today) => FeelingPageMessage.GotToday({ today })))),
	update: { GotToday: ($, { today }) => $.evolve({ now: today }) },
	head: ({ props }) => [Head.title(props.route.search.w ?? '')],
	view: (h, { now }) => {
		const name = h.props.route.search.w ?? '';
		const result = h.queries.checkIns;
		const all = [...AsyncResult.getOrElse(result, () => [])];
		const ready = now !== null && AsyncResult.isSuccess(result);
		const names = now === null ? { feelings: [], areas: [] } : namesIn(all, now);
		const head = [
			...PageHead(h, { label: 'Choose a feeling', options: names.feelings, current: name, href: (n) => AppRoute.Feeling.href({ search: { w: n } }) }),
			h.h1.children(name),
		];
		if (!ready) return h.div.class('over-time-page').children(head);

		const stats = feelingStats(all, name, now);
		return h.div.class('over-time-page').children(
			head,
			h.p.children(f.named(stats.n, stats.total, stats.days, stats.ofDays)),
			stats.n > 0 && h.p.class('small-caps').children(f.levels(...stats.levels)),
			Strip(h, { cells: stats.strip, label: `${name}, day by day`, caption: f.stripCaption, color: feelingColor(name), leveled: true }),
			Counts(h, {
				title: f.withAreas,
				note: f.countsNote,
				items: stats.areas,
				href: (area) => AppRoute.Pair.href({ search: { w: name, a: area } }),
				aria: (item) => `${areaLabel(item.name)}, ${strings.log.count(item.n)} with both`,
				show: areaLabel,
			}),
			Phrases(h, stats.phrases),
			Counts(h, { title: f.alongside, items: stats.others, href: (other) => AppRoute.Feeling.href({ search: { w: other } }), aria: (item) => `${item.name}, ${strings.log.count(item.n)}` }),
		);
	},
});

export const FeelingPage = FeelingPageNoDeps.pipe(Component.provide(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))));
