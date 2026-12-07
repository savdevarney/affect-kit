import { Schema } from 'effect';
import { Head, Router, UiSchema } from 'effect/ui';
import { Html, HtmlHead } from 'effect/ui/html';

import { CheckInFlow } from './CheckIn.ts';
import { strings } from './domain.ts';
import { AppRoute } from './routes.ts';

export const AppMessage = UiSchema.TaggedEnum({ ChangedRoute: { route: AppRoute } });

// The root holds the route: the first one through props, later ones as messages.
export const App = Html.component({
	name: 'App',
	props: Schema.Struct({ route: AppRoute }),
	model: Schema.Struct({ route: AppRoute }),
	message: AppMessage,
}).make({
	init: ($) => ({ route: $.props.route }),
	update: { ChangedRoute: (_, { route }) => ({ route }) },
	subscriptions: ({ model }) => [Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))],
	head: () => [Head.title(`${strings.nav.checkIn} · ${strings.app.name}`), HtmlHead.lang('en')],
	view: (h, { route }) =>
		AppRoute.match(route, {
			Today: (route) => CheckInFlow(h, { key: AppRoute.printPath(route) }),
			NotFound: () => h.main.children(h.h1.children('Not found'), h.a.attr('href', AppRoute.Today.href()).children(strings.log.today)),
		}),
});
