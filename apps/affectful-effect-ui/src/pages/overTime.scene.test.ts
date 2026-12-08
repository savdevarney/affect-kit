import { describe, it } from '@effect/vitest';
import { createRating, type Rating } from 'affect-kit/core';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { strings, type CheckIn } from '../domain.ts';
import { ReadToday } from '../log/today.ts';
import { AppRoute } from '../routes.ts';
import { AreaPageNoDeps as AreaPage } from './AreaPage.ts';
import { FeelingPageNoDeps as FeelingPage } from './FeelingPage.ts';
import { PairPageNoDeps as PairPage } from './PairPage.ts';
import { WordsPageNoDeps as WordsPage } from './WordsPage.ts';

// The over-time pages as she sees them: counts beside totals, the strip, what links where. Today is
// Wednesday 9 December 2026, and the device has these check-ins.
const TODAY = '2026-12-09';
const checkIn = (id: string, day: string, words: Array<[string, 1 | 2 | 3]>, areas: string[] = []): CheckIn => ({
	id,
	at: Date.parse(`${day}T12:00:00Z`),
	timeZone: 'UTC',
	rating: words.length ? createRating({ face: { v: 0.5, a: 0.5 }, labels: words.map(([name, level]) => ({ name, level })) as Rating['labels'] }) : null,
	note: `note ${id}`,
	found: areas.map((name) => ({ kind: 'area' as const, name, level: null, source: 'note' as const, state: 'kept' as const, spans: [], matchedPhrase: name, listVersion: null })),
	updatedAt: 0,
});
const LOG = [
	checkIn('a', '2026-12-08', [['joy', 3]], ['sleep']),
	checkIn('b', '2026-12-07', [['joy', 1], ['calm', 2]], ['sleep', 'work']),
	checkIn('c', '2026-12-03', [['calm', 1]], ['sleep']),
	checkIn('d', '2026-12-01', [], ['sleep']),
	checkIn('e', '2026-11-30', [], []),
];


describe('feeling', () => {
	it.effect('how often, how strongly, the areas with it and the feelings alongside', () =>
		Effect.gen(function* () {
			const page = (yield* HtmlScene.make(FeelingPage, { route: AppRoute.Feeling({ params: {}, search: { w: 'joy' } }) })).resolve(ReadToday, TODAY).given((m) => m, { checkIns: LOG });
			page
				.expect(HtmlLocator.role('heading', { name: 'joy', level: 1 }))
				.toExist()
				.expect(Locator.text(strings.feeling.named(2, 5, 2, 5)))
				.toExist()
				.expect(Locator.text(strings.feeling.levels(1, 0, 1)))
				.toExist()
				.expect(HtmlLocator.role('figure', { name: 'joy, day by day' }))
				.toExist()
				.expect(HtmlLocator.role('link', { name: `sleep, ${strings.log.count(2)} with both` }))
				.toHaveAttribute('href', AppRoute.Pair.href({ search: { w: 'joy', a: 'sleep' } }))
				.expect(HtmlLocator.role('link', { name: `calm, ${strings.log.count(1)}` }))
				.toHaveAttribute('href', AppRoute.Feeling.href({ search: { w: 'calm' } }))
				.expect(HtmlLocator.role('navigation', { name: 'Choose a feeling' }))
				.toExist();
		}),
	);
});

describe('area', () => {
	it.effect('the latest three, then all on request', () =>
		Effect.gen(function* () {
			const page = (yield* HtmlScene.make(AreaPage, { route: AppRoute.Area({ params: {}, search: { a: 'sleep' } }), theme: 'light' })).resolve(ReadToday, TODAY).given((m) => m, { checkIns: LOG });
			page
				.expect(Locator.text(strings.area.mentioned(4, 5, 4, 5)))
				.toExist()
				.expect(Locator.text('note d'))
				.toBeAbsent()
				.click(HtmlLocator.role('button', { name: strings.area.seeAll(4) }))
				.expect(Locator.text('note d'))
				.toExist()
				.expect(HtmlLocator.role('button', { name: strings.area.seeAll(4) }))
				.toBeAbsent();
		}),
	);
});

describe('pair', () => {
	it.effect('how many had both, beside the totals, and the check-ins themselves', () =>
		Effect.gen(function* () {
			const page = (yield* HtmlScene.make(PairPage, { route: AppRoute.Pair({ params: {}, search: { w: 'joy', a: 'sleep' } }), theme: 'light' })).resolve(ReadToday, TODAY).given((m) => m, { checkIns: LOG });
			page
				.expect(HtmlLocator.role('heading', { name: strings.pair.headline(2), level: 1 }))
				.toExist()
				.expect(Locator.text('note a'))
				.toExist()
				.expect(Locator.text('note c'))
				.toBeAbsent()
				.expect(HtmlLocator.role('link', { name: `‹ joy` }))
				.toHaveAttribute('href', AppRoute.Feeling.href({ search: { w: 'joy' } }));
		}),
	);
});

describe('words', () => {
	it.effect('tracing a feeling lists its pairs; the table lists every pair', () =>
		Effect.gen(function* () {
			const page = (yield* HtmlScene.make(WordsPage, {})).resolve(ReadToday, TODAY).given((m) => m, { checkIns: LOG });
			page
				.click(HtmlLocator.role('button', { name: 'joy' }))
				.expect(HtmlLocator.role('heading', { name: strings.views.edges.loggedWith('joy') }))
				.toExist()
				.expect(HtmlLocator.role('link', { name: /^sleep\s*2 ›$/ }))
				.toHaveAttribute('href', AppRoute.Pair.href({ search: { w: 'joy', a: 'sleep' } }))
				.click(HtmlLocator.role('button', { name: strings.views.table }))
				.expect(HtmlLocator.role('table'))
				.toExist()
				.expect(HtmlLocator.role('link', { name: '1' }))
				.toExist();
		}),
	);

	it.effect('nothing logged together yet says it fills in', () =>
		Effect.gen(function* () {
			const page = (yield* HtmlScene.make(WordsPage, {})).resolve(ReadToday, TODAY).given((m) => m, { checkIns: [] });
			page.expect(Locator.text(strings.views.growing)).toExist();
		}),
	);
});
