// The frame around every page, ported from the Svelte +layout.svelte. A plain view function of `h`:
// it holds no state; the route decides what it shows.
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

import { strings } from '../domain.ts';
import { AppRoute } from '../routes.ts';
import './Shell.css';

// The four places in the log (board AppMap); the check-in starts from any of them.
const TABS = [
	{ tag: 'Today', href: () => AppRoute.Today.href(), label: strings.nav.log },
	{ tag: 'Weeks', href: () => AppRoute.Weeks.href(), label: strings.nav.weeks },
	{ tag: 'Month', href: () => AppRoute.Month.href(), label: strings.nav.month },
	{ tag: 'Words', href: () => AppRoute.Words.href(), label: strings.nav.words },
] as const;

type TabTag = (typeof TABS)[number]['tag'];

// Detail pages (a feeling, an area, a pair, an entry) belong to the Log tab.
const tabOf = (route: AppRoute): TabTag | 'Settings' => {
	switch (route._tag) {
		case 'Weeks':
		case 'Month':
		case 'Words':
		case 'Settings':
			return route._tag;
		default:
			return 'Today';
	}
};

const current = (on: boolean) => (on ? ('page' as const) : undefined);

/** The page inside the frame. `page` is the routed page's view. */
export const Shell = <M, C extends View.Children<M>>(h: Html.H<M>, route: AppRoute, page: C) => {
	// The check-in is a flow of its own, with its own close button.
	const inCheckIn = route._tag === 'CheckIn';
	// "+ Check in" floats over the four tabs, always one tap away; detail pages and Settings stay uncrowded.
	const onTab = TABS.some((tab) => tab.tag === route._tag);
	const tab = tabOf(route);
	return h.div.class('shell').children(
		!inCheckIn &&
			h.header.class('shell-top').children(
				h.a.class('wordmark').attr('href', AppRoute.Today.href()).children(strings.app.name.toLowerCase()),
				h.a.attr('href', AppRoute.Settings.href()).attr('aria-current', current(route._tag === 'Settings')).children(strings.nav.settings),
			),
		h.main.class('shell-main', !inCheckIn && 'with-tabs').children(page),
		onTab && h.a.class('shell-checkin').attr('href', AppRoute.CheckIn.href()).children(`+ ${strings.nav.checkIn}`),
		!inCheckIn &&
			h.nav
				.class('shell-tabs')
				.attr('aria-label', 'Log')
				.children(TABS.map((t) => h.a.key(t.tag).attr('href', t.href()).attr('aria-current', current(tab === t.tag)).children(t.label))),
	);
};
