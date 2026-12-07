import { layer } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { TestClock } from 'effect/testing';
import { Component, Router } from 'effect/ui';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { CheckIns } from '../CheckIns.ts';
import { strings, type CheckIn } from '../domain.ts';
import { InstallPrompt } from '../install/InstallPrompt.ts';
import { ListCheckIns } from '../ListCheckIns.ts';
import { AppRoute } from '../routes.ts';
import { TodayNoDeps } from './Today.ts';

// The real query and the real clock-driven fade, on test Layers: a device with one check-in saved a
// moment ago, and a phone where the banner stays away.
// Saved at the TestClock's start, in the device's own zone, as a real save records it.
const saved: CheckIn = { id: 'a', at: 0, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, rating: null, note: 'just now', found: [], updatedAt: 0 };
const Today = TodayNoDeps.pipe(Component.provide(Layer.mergeAll(ListCheckIns.layer.pipe(Layer.provide(CheckIns.layerMemory([saved]))), InstallPrompt.layerMemory({ state: { show: false, platform: 'iphone' } }))));
const marked = Locator.text(strings.checkin.saved.replace('.', ''));

layer(Router.memory({ routes: AppRoute, url: '/?saved=a' }).pipe(Layer.provideMerge(TestHost.layer())), { buildPerTest: true })('Today, live', (it) => {
	it.effect('a just-saved entry keeps its wash for four seconds', () =>
		Effect.gen(function* () {
			const play = yield* HtmlPlay.make(Today, { route: AppRoute.Today({ params: {}, search: { saved: 'a' } }), theme: 'light' });
			yield* play.expect(Locator.text('just now')).toExist();
			yield* play.expect(marked).toExist();
			yield* play.expect(Locator.tag('li')).toHaveAttribute('class', 'log-entry just-saved fresh');
			yield* TestClock.adjust('4 seconds');
			yield* play.expect(Locator.tag('li')).toHaveAttribute('class', 'log-entry just-saved');
		}),
	);
});
