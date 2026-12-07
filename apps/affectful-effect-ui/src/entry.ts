import '@fontsource-variable/fraunces/soft.css';
import '@fontsource-variable/fraunces/soft-italic.css';
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css';
// The Svelte app's own tokens (paper, ink, type, the rater's theming): same look, no copy.
import '../../affectful/src/app.css';
import './styles.css';
// Registers <affect-kit-rater> and <affect-kit-face> with the browser.
import 'affect-kit/face';
import 'affect-kit/rater';

import { Effect, Layer } from 'effect';
import { Router, type Renderer } from 'effect/ui';
import { BrowserRouter, HtmlHydrate } from 'effect/ui/html';

import { App } from './App.ts';
import { AppRoute } from './routes.ts';

// The page arrives prerendered. Hydrating adopts that HTML instead of drawing it again, then the
// browser reads the device's day and check-ins. The entry provides only platform Layers.
const root = document.getElementById('root')!;
// The prerender embeds its state (Models and settled queries) in <script id="state">; HtmlServer
// wrote it with serializeState, so it's the shape hydrate expects.
const state = JSON.parse(document.getElementById('state')!.textContent!) as Renderer.State;

const Main = HtmlHydrate.hydrate(App, Router.props(AppRoute), root, state).pipe(Layer.provide(BrowserRouter.layer({ routes: AppRoute })));

// Offline (src/service-worker): registered in production builds only, where the worker exists.
// A browser that refuses it still runs the app, just not offline, so a failure is ignored.
const ServiceWorker = Layer.effectDiscard(
	import.meta.env.PROD && 'serviceWorker' in navigator
		? Effect.tryPromise(() => navigator.serviceWorker.register('/service-worker.js')).pipe(Effect.ignore)
		: Effect.void,
);

Layer.launch(Layer.merge(Main, ServiceWorker)).pipe(Effect.runFork);
