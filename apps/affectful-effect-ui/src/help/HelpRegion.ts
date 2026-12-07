/**
 * Where the person is, for the help lines only, and whether this device can place a call. Read from
 * the browser (time zone, locale, pointer) when help opens; kept nowhere, logged nowhere.
 */
import { Context, Effect, Layer, Schema } from 'effect';

import { browserHelpRegion, canCall } from '../../../affectful/src/lib/safety/help-region';

export const HelpRegionSchema = Schema.Literals(['us', 'ca', 'elsewhere', 'unsure']);

export const HelpPlace = Schema.Struct({ region: HelpRegionSchema, phone: Schema.Boolean });
export type HelpPlace = typeof HelpPlace.Type;

/** Before it's read (and in a prerender): the US lines plus "Outside the US?", with no call buttons. */
export const UNREAD_PLACE: HelpPlace = { region: 'unsure', phone: false };

export class HelpRegion extends Context.Service<HelpRegion, { readonly read: Effect.Effect<HelpPlace> }>()('affectful/HelpRegion') {
	static readonly layerBrowser = Layer.succeed(HelpRegion, HelpRegion.of({ read: Effect.sync(() => ({ region: browserHelpRegion(), phone: canCall() })) }));

	static readonly layerFixed = (place: HelpPlace) => Layer.succeed(HelpRegion, HelpRegion.of({ read: Effect.succeed(place) }));
}
