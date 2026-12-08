import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import { ReadToday } from '../log/today.ts';
import { AppRoute } from '../routes.ts';
import { AreaPageMessage, AreaPageNoDeps as AreaPage } from './AreaPage.ts';
import { WordsPageMessage, WordsPageNoDeps as WordsPage } from './WordsPage.ts';

// What the over-time pages hold for a visit, with no DOM and no clock.

describe('area', () => {
	it.effect('reads the day, then shows three latest until she asks for all', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(AreaPage, { route: AppRoute.Area({ params: {}, search: { a: 'sleep' } }), theme: 'light' });
			s.expectExact(ReadToday);
			s.resolve(ReadToday, '2026-12-09').keepPending('checkIns');
			assert.strictEqual(s.model.now, '2026-12-09');
			assert.isFalse(s.model.all);
			s.send(AreaPageMessage.ClickedSeeAll());
			assert.isTrue(s.model.all);
		}),
	);
});

describe('words', () => {
	const story = Story.make(WordsPage, {}).pipe(Effect.map((s) => s.resolve(ReadToday, '2026-12-09').given((m) => m, { checkIns: [] })));

	it.effect('a name is picked, then let go when tapped again; the other side picks instead', () =>
		Effect.gen(function* () {
			const s = yield* story;
			s.send(WordsPageMessage.ClickedName({ side: 'feeling', name: 'joy' }));
			assert.deepStrictEqual(s.model.pick, { side: 'feeling', name: 'joy' });
			s.send(WordsPageMessage.ClickedName({ side: 'area', name: 'joy' }));
			assert.deepStrictEqual(s.model.pick, { side: 'area', name: 'joy' });
			s.send(WordsPageMessage.ClickedName({ side: 'area', name: 'joy' }));
			assert.isNull(s.model.pick);
		}),
	);

	it.effect('showing all feelings lets go of the pick, since its curves move', () =>
		Effect.gen(function* () {
			const s = yield* story;
			s.send(WordsPageMessage.ClickedName({ side: 'feeling', name: 'joy' })).send(WordsPageMessage.ClickedShowAll());
			assert.isTrue(s.model.showAll);
			assert.isNull(s.model.pick);
			s.send(WordsPageMessage.ClickedTable());
			assert.isTrue(s.model.table);
		}),
	);
});
