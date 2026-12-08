import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import { ReadToday } from '../log/today.ts';
import { MonthMessage, MonthNoDeps as Month, ScrollToTop } from './Month.ts';
import { WeeksMessage, WeeksNoDeps as Weeks } from './Weeks.ts';

// What Weeks and Month hold for a visit, with no DOM and no clock: the week or month shown and
// what's open. None of it goes in the URL, as in Svelte.

describe('weeks', () => {
	const story = Story.make(Weeks, {}).pipe(Effect.map((s) => s.resolve(ReadToday, '2026-12-09').given((m) => m, { checkIns: [] })));

	it.effect('opens on this week once the clock is read', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(Weeks, {});
			s.expectExact(ReadToday);
			assert.isNull(s.model.shown);
			s.resolve(ReadToday, '2026-12-09').keepPending('checkIns');
			assert.strictEqual(s.model.shown, '2026-12-07');
		}),
	);

	it.effect('steps a week at a time', () =>
		Effect.gen(function* () {
			const s = yield* story;
			s.send(WeeksMessage.ClickedStep({ days: -7 })).send(WeeksMessage.ClickedStep({ days: -7 }));
			assert.strictEqual(s.model.shown, '2026-11-23');
			s.send(WeeksMessage.ClickedStep({ days: 7 }));
			assert.strictEqual(s.model.shown, '2026-11-30');
		}),
	);

	it.effect('an area filter toggles, one at a time', () =>
		Effect.gen(function* () {
			const s = yield* story;
			s.send(WeeksMessage.ClickedFilter({ area: 'sleep' }));
			assert.strictEqual(s.model.area, 'sleep');
			s.send(WeeksMessage.ClickedFilter({ area: 'work' }));
			assert.strictEqual(s.model.area, 'work');
			s.send(WeeksMessage.ClickedFilter({ area: 'work' }));
			assert.isNull(s.model.area);
		}),
	);
});

describe('month', () => {
	const story = Story.make(Month, {}).pipe(Effect.map((s) => s.resolve(ReadToday, '2026-12-09').given((m) => m, { checkIns: [] })));

	it.effect('opens on this month once the clock is read', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(Month, {});
			assert.isNull(s.model.focus);
			s.resolve(ReadToday, '2026-12-09').keepPending('checkIns');
			assert.strictEqual(s.model.focus, '2026-12');
		}),
	);

	it.effect('opening a month from the year closes the year and goes back to the top', () =>
		Effect.gen(function* () {
			const s = yield* story;
			s.send(MonthMessage.ClickedWholeYear());
			assert.isTrue(s.model.wholeYear);
			s.send(MonthMessage.ClickedMonth({ month: '2026-03' })).expectExact(ScrollToTop);
			assert.strictEqual(s.model.focus, '2026-03');
			assert.isFalse(s.model.wholeYear);
			s.resolve(ScrollToTop, undefined);
		}),
	);

	it.effect('earlier months open and close', () =>
		Effect.gen(function* () {
			const s = yield* story;
			s.send(MonthMessage.ClickedEarlier());
			assert.isTrue(s.model.earlierOpen);
			s.send(MonthMessage.ClickedEarlier());
			assert.isFalse(s.model.earlierOpen);
		}),
	);
});
