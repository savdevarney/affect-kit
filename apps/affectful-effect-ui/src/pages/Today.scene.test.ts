import { describe, it } from '@effect/vitest';
import { createRating } from 'affect-kit/core';
import { Effect } from 'effect';
import { Component } from 'effect/ui';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { strings, type CheckIn } from '../domain.ts';
import { InstallPrompt } from '../install/InstallPrompt.ts';
import { AppRoute } from '../routes.ts';
import { ReadToday, TodayMessage, TodayNoDeps } from './Today.ts';

// The page as a person sees it: the week, the chosen day's entries hanging from the margin, and the
// links each entry carries. Commands are resolved by hand; the device's check-ins are given.
const s = strings.log;
const Today = TodayNoDeps.pipe(Component.provide(InstallPrompt.layerMemory({ state: { show: false, platform: 'iphone' } })));
const route = (search: { day?: string; saved?: string } = {}) => AppRoute.Today({ params: {}, search });

const joy = createRating({ face: { v: 0.8, a: 0.4 }, labels: [{ name: 'joy', level: 2 }] });
const morning: CheckIn = {
	id: 'm',
	at: Date.parse('2026-12-06T09:00:00Z'),
	timeZone: 'UTC',
	rating: joy,
	note: 'walked the dog',
	found: [{ kind: 'area', name: 'sleep', level: null, source: 'note', state: 'kept', spans: [], matchedPhrase: 'slept', listVersion: null }],
	updatedAt: 0,
};
const thursday: CheckIn = { id: 't', at: Date.parse('2026-12-03T20:00:00Z'), timeZone: 'UTC', rating: null, note: 'late train', found: [], updatedAt: 0 };

const scene = (search: { day?: string; saved?: string } = {}, checkIns: ReadonlyArray<CheckIn> = [morning, thursday]) =>
	HtmlScene.make(Today, { route: route(search), theme: 'light' }).pipe(
		Effect.map((scene) => scene.resolve(ReadToday, TodayMessage.GotToday({ today: '2026-12-06' })).given((model) => model, { checkIns })),
	);

describe('the log', () => {
	it.effect('today’s entries, with their feelings, areas, note and links', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.expect(Locator.text(s.today))
				.toExist()
				.expect(Locator.text(s.count(1)))
				.toExist()
				.expect(Locator.text('walked the dog'))
				.toExist()
				.expect(Locator.text('late train'))
				.toBeAbsent()
				.expect(HtmlLocator.role('link', { name: 'joy' }))
				.toHaveAttribute('href', AppRoute.Feeling.href({ search: { w: 'joy' } }))
				.expect(HtmlLocator.role('link', { name: 'sleep' }))
				.toHaveAttribute('href', AppRoute.Area.href({ search: { a: 'sleep' } }))
				.expect(HtmlLocator.role('link', { name: /^Edit the / }))
				.toHaveAttribute('href', AppRoute.CheckIn.href({ search: { edit: 'm' } }))
				.expect(HtmlLocator.role('link', { name: / check-in\. Open$/ }))
				.toHaveAttribute('href', AppRoute.Entry.href({ search: { id: 'm' } }));
		}),
	);

	it.effect('another day from the URL, and no later week to step to', () =>
		Effect.gen(function* () {
			const page = yield* scene({ day: '2026-12-03' });
			page
				.expect(Locator.text('late train'))
				.toExist()
				.expect(Locator.text('walked the dog'))
				.toBeAbsent()
				.expect(HtmlLocator.role('button', { name: s.laterWeek }))
				.toBeDisabled()
				.expect(HtmlLocator.role('button', { name: /^Thursday, December 3, / }))
				.toHaveAttribute('aria-pressed', 'true');
		}),
	);

	it.effect('a first run says where check-ins will appear; a quiet day says none', () =>
		Effect.gen(function* () {
			const first = yield* scene({}, []);
			first.expect(Locator.text(s.firstRun)).toExist();
			const quiet = yield* scene({ day: '2026-12-01' });
			quiet.expect(Locator.text(s.none)).toExist().expect(Locator.text(s.firstRun)).toBeAbsent();
		}),
	);

	it.effect('just saved: the entry is marked and the live region says so', () =>
		Effect.gen(function* () {
			const page = yield* scene({ saved: 'm' });
			page.expect(Locator.text(strings.checkin.saved)).toExist().expect(Locator.text(strings.checkin.saved.replace('.', ''))).toExist();
		}),
	);
});
