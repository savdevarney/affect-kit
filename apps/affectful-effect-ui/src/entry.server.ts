// The server entry, used only at build time: it prerenders each path in `prerender` to static HTML
// (today's frame, no data: nothing on the device is known there). Never deployed as a server.
import { layerHttp } from 'effect/ui/html/HtmlServerHttp';
import { document } from 'virtual:effect/ui/document';

import { App } from './App.ts';
import { AppRoute } from './routes.ts';

export default layerHttp(App, { routes: AppRoute, document, base: import.meta.env.BASE_URL });

// Every page, as the SvelteKit build does: a reload or an offline open of any path finds its HTML.
export const prerender = [
	AppRoute.Today.href(),
	AppRoute.CheckIn.href(),
	AppRoute.Entry.href(),
	AppRoute.Feeling.href(),
	AppRoute.Area.href(),
	AppRoute.Pair.href(),
	AppRoute.Weeks.href(),
	AppRoute.Month.href(),
	AppRoute.Year.href(),
	AppRoute.Words.href(),
	AppRoute.Settings.href(),
	AppRoute.Bench.href(),
];
