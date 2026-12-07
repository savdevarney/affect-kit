import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

import { RatingSchema } from './domain.ts';

// affect-kit's elements are Lit web components: properties in, CustomEvents out, the shape
// Html.customElement binds. The bindings don't register the tags; entry.ts imports affect-kit for
// that, so a test can import the component without a DOM.
export const Rater = Html.customElement({
	tag: 'affect-kit-rater',
	properties: { colorMode: Schema.String, theme: Schema.String, hideSubmit: Schema.Boolean, chipsHint: Schema.String },
	events: { change: RatingSchema, reveal: Schema.Unknown },
});

export const Face = Html.customElement({
	tag: 'affect-kit-face',
	properties: { v: Schema.Number, a: Schema.Number, animated: Schema.Boolean, theme: Schema.String },
});
