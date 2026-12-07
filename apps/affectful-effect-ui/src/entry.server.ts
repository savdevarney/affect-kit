// The server entry, used only at build time: it prerenders each path in `prerender` to static HTML
// (today's frame, no data: nothing on the device is known there). Never deployed as a server.
import { layerHttp } from 'effect/ui/html/HtmlServerHttp';
import { document } from 'virtual:effect/ui/document';

import { App } from './App.ts';
import { AppRoute } from './routes.ts';

export default layerHttp(App, { routes: AppRoute, document, base: import.meta.env.BASE_URL });

export const prerender = [AppRoute.Today.href()];
