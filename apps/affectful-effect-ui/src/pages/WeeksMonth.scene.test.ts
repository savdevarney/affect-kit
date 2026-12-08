import { describe, it } from '@effect/vitest';
import { createRating, type Rating } from 'affect-kit/core';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { strings, type CheckIn } from '../domain.ts';
import { ReadToday } from '../log/today.ts';
import { AppRoute } from '../routes.ts';
import { MonthNoDeps as Month, ScrollToTop } from './Month.ts';
import { WeeksNoDeps as Weeks } from './Weeks.ts';

// Weeks and Month as she sees them: which rows and days show, what each says aloud, and what stays
// hidden until there's a past to point at. Today is Wednesday 9 December 2026.
const w = strings.views.weeks;
const m = strings.views.month;
const TODAY = '2026-12-09';

const at = (day: string, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
const checkIn = (id: string, day: string, words: Array<[string, 1 | 2 | 3]>, areas: string[] = []): CheckIn => ({
	id,
	at: at(day),
	timeZone: 'UTC',
	rating: words.length ? createRating({ face: { v: 0.5, a: 0.5 }, labels: words.map(([name, level]) => ({ name, level })) as Rating['labels'] }) : null,
	note: '',
	found: areas.map((name) => ({ kind: 'area' as const, name, level: null, source: 'note' as const, state: 'kept' as const, spans: [], matchedPhrase: name, listVersion: null })),
	updatedAt: 0,
});

const weeks = (checkIns: ReadonlyArray<CheckIn>) =>
	HtmlScene.make(Weeks, {}).pipe(Effect.map((s) => s.resolve(ReadToday, TODAY).given((model) => model, { checkIns })));
const month = (checkIns: ReadonlyArray<CheckIn>) =>
	HtmlScene.make(Month, {}).pipe(Effect.map((s) => s.resolve(ReadToday, TODAY).given((model) => model, { checkIns })));

describe('weeks', () => {
	it.effect('a row per feeling, then per area, each a link, each day read aloud', () =>
		Effect.gen(function* () {
			const page = yield* weeks([checkIn('a', '2026-12-08', [['joy', 3]], ['sleep'])]);
			page
				.expect(Locator.text(w.thisWeek))
				.toExist()
				.expect(HtmlLocator.role('link', { name: 'joy' }))
				.toHaveAttribute('href', AppRoute.Feeling.href({ search: { w: 'joy' } }))
				.expect(HtmlLocator.role('link', { name: 'sleep' }))
				.toHaveAttribute('href', AppRoute.Area.href({ search: { a: 'sleep' } }))
				.expect(HtmlLocator.role('cell', { name: /^joy, Tue, Dec 8, strongly$/ }))
				.toExist()
				.expect(HtmlLocator.role('cell', { name: /^joy, Thu, Dec 10, still to come$/ }))
				.toExist()
				.expect(HtmlLocator.role('button', { name: 'sleep' }))
				.toHaveAttribute('aria-pressed', 'false')
				.expect(HtmlLocator.role('button', { name: strings.log.laterWeek }))
				.toBeAbsent();
		}),
	);

	it.effect('nothing to compare with until last week has a check-in', () =>
		Effect.gen(function* () {
			const page = yield* weeks([checkIn('a', '2026-12-08', [['joy', 1]])]);
			page.expect(Locator.text(w.compare)).toBeAbsent();
		}),
	);

	it.effect('with last week, comparing adds its row under each', () =>
		Effect.gen(function* () {
			const page = yield* weeks([checkIn('a', '2026-12-08', [['joy', 1]]), checkIn('b', '2026-12-01', [['joy', 2]])]);
			page
				.expect(HtmlLocator.role('cell', { name: /^joy, last week, / }))
				.toBeAbsent()
				.click(HtmlLocator.role('button', { name: w.compare }))
				.expect(HtmlLocator.role('cell', { name: /^joy, last week, Tue, Dec 1, clearly$/ }))
				.toExist()
				.expect(HtmlLocator.role('button', { name: w.hideCompare }))
				.toHaveAttribute('aria-expanded', 'true');
		}),
	);

	it.effect('a week with nothing logged says it fills in', () =>
		Effect.gen(function* () {
			const page = yield* weeks([]);
			page.expect(Locator.text(strings.views.growing)).toExist();
		}),
	);
});

describe('month', () => {
	it.effect('the calendar reads each day aloud, and the feelings named most link out', () =>
		Effect.gen(function* () {
			const page = yield* month([checkIn('a', '2026-12-08', [['joy', 2]]), checkIn('b', '2026-12-08', [])]);
			page
				.expect(HtmlLocator.role('grid', { name: 'December 2026' }))
				.toExist()
				.expect(HtmlLocator.role('gridcell', { name: `Tuesday, December 8, joy, ${m.noWords}` }))
				.toExist()
				.expect(HtmlLocator.role('gridcell', { name: `Monday, December 7, ${m.noCheckIn}` }))
				.toExist()
				.expect(HtmlLocator.role('gridcell', { name: 'Thursday, December 10, still to come' }))
				.toExist()
				.expect(HtmlLocator.role('link', { name: 'joy' }))
				.toHaveAttribute('href', AppRoute.Feeling.href({ search: { w: 'joy' } }))
				.expect(Locator.text(m.earlier))
				.toBeAbsent();
		}),
	);

	it.effect('with an earlier month, the past opens on request, and its months open', () =>
		Effect.gen(function* () {
			const page = yield* month([checkIn('a', '2026-11-20', [['joy', 2]])]);
			page
				.click(HtmlLocator.role('button', { name: m.earlier }))
				.click(HtmlLocator.role('button', { name: 'November 2026' }))
				.resolve(ScrollToTop, undefined)
				.expect(HtmlLocator.role('grid', { name: 'November 2026' }))
				.toExist()
				.expect(HtmlLocator.role('button', { name: m.backTo('December') }))
				.toExist();
		}),
	);

	it.effect('the whole year shows its twelve months', () =>
		Effect.gen(function* () {
			const page = yield* month([checkIn('a', '2026-11-20', [['joy', 2]])]);
			page
				.click(HtmlLocator.role('button', { name: '‹ 2026' }))
				.expect(HtmlLocator.role('button', { name: 'March 2026' }))
				.toExist()
				.expect(HtmlLocator.role('heading', { name: '2026' }))
				.toExist();
		}),
	);
});
