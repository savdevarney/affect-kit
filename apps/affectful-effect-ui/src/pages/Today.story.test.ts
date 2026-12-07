import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Router } from 'effect/ui';
import { Story } from 'effect/ui/testing';

import { AppRoute } from '../routes.ts';
import { ReadToday, TodayMessage, TodayNoDeps as Today } from './Today.ts';

// The log's rules, with no DOM, no device and no clock: which day the page asks the URL for, and
// when the save's wash ends.
const route = (search: { day?: string; saved?: string } = {}) => AppRoute.Today({ params: {}, search });
const story = (search: { day?: string; saved?: string } = {}, now: string | null = '2026-12-06') =>
	Story.make(Today, { route: route(search), theme: 'light' }).pipe(Effect.map((s) => s.given({ now, fresh: search.saved !== undefined }, { checkIns: [] })));

describe('the day', () => {
	it.effect('the page asks the device for today before it draws a week', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(Today, { route: route(), theme: 'light' });
			s.expectExact(ReadToday);
			assert.isNull(s.model.now);
			s.resolve(ReadToday, TodayMessage.GotToday({ today: '2026-12-06' }));
			assert.strictEqual(s.model.now, '2026-12-06');
			s.keepPending('checkIns');
		}),
	);

	it.effect('another day goes in the URL, replacing the history entry', () =>
		Effect.gen(function* () {
			const s = yield* story();
			s.send(TodayMessage.ClickedDay({ day: '2026-12-03' })).expectExact(Router.PatchSearch);
			assert.deepInclude(s.pending[0]?.command.args, { patch: { day: '2026-12-03', saved: undefined }, history: 'replace' });
			s.resolve(Router.PatchSearch, 'navigated');
		}),
	);

	it.effect('today is the bare page, and picking a day clears the save’s mark', () =>
		Effect.gen(function* () {
			const s = yield* story({ day: '2026-12-03', saved: 'a' });
			s.send(TodayMessage.ClickedDay({ day: '2026-12-06' })).expectExact(Router.PatchSearch);
			assert.deepInclude(s.pending[0]?.command.args, { patch: { day: undefined, saved: undefined } });
			s.resolve(Router.PatchSearch, 'navigated');
		}),
	);
});

describe('just saved', () => {
	it.effect('the wash shows on arrival with ?saved=, and ends when it fades', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(Today, { route: route({ saved: 'a' }), theme: 'light' });
			assert.isTrue(s.model.fresh);
			s.resolve(ReadToday, TodayMessage.GotToday({ today: '2026-12-06' })).keepPending('checkIns').send(TodayMessage.FadedSaved());
			assert.isFalse(s.model.fresh);
		}),
	);

	it.effect('without ?saved= there is no wash', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(Today, { route: route(), theme: 'light' });
			assert.isFalse(s.model.fresh);
			s.resolve(ReadToday, TodayMessage.GotToday({ today: '2026-12-06' })).keepPending('checkIns');
		}),
	);
});
