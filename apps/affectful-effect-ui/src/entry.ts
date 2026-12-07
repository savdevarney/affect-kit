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
import { BrowserHost } from 'effect/ui/html';

import { CheckInFlow } from './CheckIn.ts';
import { dayIn } from './domain.ts';

// The entry provides only what the page knows; the component brings its own domain Layers.
// Layer.suspend reads the document when the Layer is built, not when this module is imported.
const Main = Layer.suspend(() =>
	BrowserHost.mount(
		CheckInFlow,
		{ today: dayIn(Date.now()), theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' },
		document.getElementById('root')!,
	),
);

Layer.launch(Main).pipe(Effect.runFork);
