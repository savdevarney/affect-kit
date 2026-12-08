import { Schema } from 'effect';
import { Command, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlHead, HtmlSubscription } from 'effect/ui/html';

import { CheckIn } from './checkin/CheckIn.ts';
import { strings } from './domain.ts';
import { Theme } from './model.ts';
import { AreaPage } from './pages/AreaPage.ts';
import { BenchPage } from './pages/BenchPage.ts';
import { EntryPage } from './pages/EntryPage.ts';
import { FeelingPage } from './pages/FeelingPage.ts';
import { Month } from './pages/Month.ts';
import { PairPage } from './pages/PairPage.ts';
import { SettingsPage } from './pages/SettingsPage.ts';
import { Today } from './pages/Today.ts';
import { Weeks } from './pages/Weeks.ts';
import { WordsPage } from './pages/WordsPage.ts';
import { AppNavigation } from './navigation.ts';
import { AppRoute } from './routes.ts';
import { Shell } from './shell/Shell.ts';


export const AppMessage = UiSchema.TaggedEnum({
	ChangedRoute: { route: AppRoute },
	ChangedColorScheme: { dark: Schema.Boolean },
});

/** /year is an old link: it lands on Month, replacing itself in history. */
const redirectFrom = (route: AppRoute) => (route._tag === 'Year' ? [AppNavigation.Month.replace().pipe(Command.asNoop)] : []);

// The root holds the route (the first through props, later ones as messages) and the system's light
// or dark, which every page that draws a face or a chip takes as a prop.
export const App = Html.component({
	name: 'App',
	props: Schema.Struct({ route: AppRoute }),
	model: Schema.Struct({ route: AppRoute, theme: Theme }),
	message: AppMessage,
}).make({
	init: ($) => $.set({ route: $.props.route, theme: 'light' }).run(...redirectFrom($.props.route)),
	update: {
		ChangedRoute: ($, { route }) => $.evolve({ route }).run(...redirectFrom(route)),
		ChangedColorScheme: ($, { dark }) => $.evolve({ theme: dark ? 'dark' : 'light' }),
	},
	subscriptions: ({ model }) => [
		Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route })),
		// Like the Svelte app's MediaQuery rune: the current answer, then every change.
		HtmlSubscription.onMediaQuery('(prefers-color-scheme: dark)', (dark) => AppMessage.ChangedColorScheme({ dark })),
	],
	head: () => [Head.titleTemplate((title) => `${title} · ${strings.app.name}`), Head.title(strings.app.name), HtmlHead.meta({ name: 'description', content: strings.app.description }), HtmlHead.lang('en')],
	view: (h, { route, theme }) =>
		Shell(
			h,
			route,
			// Each page is keyed by its path, so a new path mounts a fresh page.
			[AppRoute.match(route, {
				// Stepping through days only changes the search, so the page keeps its Model and query.
				Today: (r) => Today(h, { key: AppRoute.printPath(r), props: { route: r, theme } }),
				// Editing is keyed by its id: a page that hydrates the prerendered /checkin mounts afresh and
				// reads the check-in it was opened for.
				CheckIn: (r) => CheckIn(h, { key: r.search.edit === undefined ? AppRoute.printPath(r) : `edit:${r.search.edit}`, props: { route: r, theme } }),
				Entry: (r) => EntryPage(h, { key: AppRoute.printPath(r), props: { route: r, theme } }),
				// Stepping between feelings, areas or pairs changes only the search, so the page keeps its
				// Model and the check-ins it has read.
				Feeling: (r) => FeelingPage(h, { key: AppRoute.printPath(r), props: { route: r } }),
				Area: (r) => AreaPage(h, { key: AppRoute.printPath(r), props: { route: r, theme } }),
				Pair: (r) => PairPage(h, { key: AppRoute.printPath(r), props: { route: r, theme } }),
				Weeks: (r) => Weeks(h, { key: AppRoute.printPath(r), props: {} }),
				Month: (r) => Month(h, { key: AppRoute.printPath(r), props: {} }),
				// Redirected to /month on arrival; until then, the same page.
				Year: () => Month(h, { key: '/month', props: {} }),
				Words: (r) => WordsPage(h, { key: AppRoute.printPath(r), props: {} }),
				Settings: (r) => SettingsPage(h, { key: AppRoute.printPath(r), props: {} }),
				Bench: (r) => BenchPage(h, { key: AppRoute.printPath(r), props: {} }),
				NotFound: () => h.section.children(h.h1.children('Not found'), h.a.attr('href', AppRoute.Today.href()).children(strings.nav.log)),
			})],
		),
});
