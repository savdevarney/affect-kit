// @vitest-environment happy-dom
import { assert, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { Router } from 'effect/ui';
import { ssr } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { App } from './App.ts';
import { strings } from './domain.ts';
import { AppRoute } from './routes.ts';

// What `vite build` prerenders, checked end to end: the server renders today's frame with no
// device data, and the browser adopts that HTML (no redraw) before reading the device. `ssr` itself
// fails on any mismatch: a node rebuilt instead of adopted, a Model that differs, a reported problem.
it.effect('the prerendered page hydrates without a redraw', () =>
	Effect.gen(function* () {
		const route = AppRoute.Today({ params: {}, search: {} });
		const result = yield* ssr(App, { route }, { static: true });
		assert.include(result.html, `+ ${strings.nav.checkIn}`);
		assert.notInclude(result.html, 'log-entry');
		assert.deepStrictEqual(result.adopted, ['/App', '/App/Today[/]', '/App/Today[/]/InstallBanner[install]']);
				// Today's date and the install banner's answer come only after hydration, from the device.
		const commands = result.commands.map((c) => c.name);
		assert.include(commands, 'affectful/ReadToday');
		assert.include(commands, 'affectful/ReadInstallState');
	}).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer(), Router.memory({ routes: AppRoute, url: '/' })))),
);

it.effect('the prerendered check-in hydrates, then reads the device', () =>
	Effect.gen(function* () {
		const route = AppRoute.CheckIn({ params: {}, search: {} });
		const result = yield* ssr(App, { route }, { static: true });
		assert.include(result.html, strings.checkin.step1.title);
		assert.include(result.adopted, '/App/CheckIn[/checkin]');
		// The time it started and the settings come only after hydration, from the device.
		const commands = result.commands.map((c) => c.name);
		assert.include(commands, 'affectful/ReadStartTime');
		assert.include(commands, 'affectful/ReadCheckInSettings');
	}).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer(), Router.memory({ routes: AppRoute, url: '/checkin' })))),
);
