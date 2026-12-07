import { Schema } from 'effect';
import { Command, Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlHead, HtmlSubscription } from 'effect/ui/html';

import { CheckInFlow } from './CheckIn.ts';
import { strings } from './domain.ts';
import { Theme } from './model.ts';
import { NotYet } from './pages/NotYet.ts';
import { Today } from './pages/Today.ts';
import { AppRoute } from './routes.ts';
import { Shell } from './shell/Shell.ts';

const AppNavigation = Router.navigable(AppRoute);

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
				// Step 4 rebuilds the check-in on this route; until then the spike's flow stands in.
				CheckIn: (r) => CheckInFlow(h, { key: AppRoute.printPath(r), props: { theme } }),
				Entry: () => NotYet(h, 'Entry', 5),
				Feeling: () => NotYet(h, 'Feeling', 7),
				Area: () => NotYet(h, 'Area', 7),
				Pair: () => NotYet(h, 'Pair', 7),
				Weeks: () => NotYet(h, strings.nav.weeks, 6),
				Month: () => NotYet(h, strings.nav.month, 6),
				Year: () => NotYet(h, strings.nav.month, 6),
				Words: () => NotYet(h, strings.nav.words, 7),
				Settings: () => NotYet(h, strings.nav.settings, 8),
				Bench: () => NotYet(h, 'Bench', 11),
				NotFound: () => h.section.children(h.h1.children('Not found'), h.a.attr('href', AppRoute.Today.href()).children(strings.nav.log)),
			})],
		),
});
