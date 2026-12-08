import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Router } from 'effect/ui';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator, Story } from 'effect/ui/testing';

import { App } from './App.ts';
import { strings } from './domain.ts';
import { AppRoute, type AppRoute as Route } from './routes.ts';

// The frame around every page, as the Svelte layout draws it: which tab is current, where the
// floating "+ Check in" shows, and that the check-in flow has the screen to itself.
const scene = (route: Route) =>
	HtmlScene.make(App, { route }).pipe(Effect.provide(Router.memory({ routes: AppRoute, url: AppRoute.print(route) })));

const tab = (label: string) => HtmlLocator.role('link', { name: label });
const floating = HtmlLocator.role('link', { name: `+ ${strings.nav.checkIn}` });

describe('the shell', () => {
	it.effect('Weeks is the current tab on /weeks, with the floating check-in', () =>
		Effect.gen(function* () {
			const s = yield* scene(AppRoute.Weeks({ params: {}, search: {} }));
			s.expect(tab(strings.nav.weeks)).toHaveAttribute('aria-current', 'page').expect(tab(strings.nav.log)).toHaveAttribute('aria-current', false).expect(floating).toExist();
		}),
	);

	it.effect('a detail page belongs to the Log tab, without the floating check-in', () =>
		Effect.gen(function* () {
			const s = yield* scene(AppRoute.Feeling({ params: {}, search: { w: 'joy' } }));
			s.expect(tab(strings.nav.log)).toHaveAttribute('aria-current', 'page').expect(floating).toBeAbsent();
		}),
	);

	it.effect('Settings is current in the header, not in the tabs', () =>
		Effect.gen(function* () {
			const s = yield* scene(AppRoute.Settings({ params: {}, search: {} }));
			s.expect(tab(strings.nav.settings)).toHaveAttribute('aria-current', 'page').expect(floating).toBeAbsent();
		}),
	);

	it.effect('the check-in has no header, tabs or floating button', () =>
		Effect.gen(function* () {
			const s = yield* scene(AppRoute.CheckIn({ params: {}, search: {} }));
			s.expect(Locator.tag('nav')).toBeAbsent().expect(Locator.tag('header')).toBeAbsent().expect(floating).toBeAbsent();
		}),
	);
});

describe('old links', () => {
	it.effect('/year replaces itself with /month', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(App, { route: AppRoute.Year({ params: {}, search: {} }) });
			s.expectExact(Router.Replace);
			assert.deepStrictEqual(s.pending[0]?.command.args, { route: AppRoute.Month({ params: {}, search: {} }) });
			s.resolve(Router.Replace, 'navigated');
		}),
	);
});
