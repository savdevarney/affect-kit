// "Talk to someone ›" and the help sheet it opens (the Svelte HelpLink and HelpSheet). Its own
// component: whether the sheet is open and where the person is are its state, and opening it is
// never logged. The region is read when the sheet opens, and kept nowhere else.
import { Effect, Layer, Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { strings } from '../domain.ts';
import { Sheet } from '../ui/Sheet.ts';
import { HelpLines } from './HelpLines.ts';
import { HelpPlace, HelpRegion, UNREAD_PLACE } from './HelpRegion.ts';
import './help.css';

export const HelpLinkMessage = UiSchema.TaggedEnum({
	ClickedHelpLink: {},
	GotHelpPlace: { place: HelpPlace },
	RequestedCloseHelpSheet: {},
});

export class ReadHelpPlace extends Command.Service<ReadHelpPlace>()('affectful/ReadHelpPlace', { args: {}, success: HelpPlace }) {
	static readonly layer = this.toLayer(HelpRegion.use((region) => Effect.succeed(() => region.read)));
}

export const HelpLinkNoDeps = Html.component({
	name: 'HelpLink',
	props: Schema.Struct({
		/** The save after help is raised: the same link in full ink. */
		prominent: Schema.optional(Schema.Boolean),
		/** Over the note: the sheet's button says "Back to your note". */
		overNote: Schema.optional(Schema.Boolean),
	}),
	model: Schema.Struct({ open: Schema.Boolean, place: HelpPlace }),
	message: HelpLinkMessage,
}).make({
	init: () => ({ open: false, place: UNREAD_PLACE }),
	update: {
		ClickedHelpLink: ($) => $.evolve({ open: true }).run(ReadHelpPlace.make({}).pipe(Command.map((place) => HelpLinkMessage.GotHelpPlace({ place })))),
		GotHelpPlace: ($, { place }) => $.evolve({ place }),
		RequestedCloseHelpSheet: ($) => $.evolve({ open: false }),
	},
	view: (h, { open, place }) => {
		const s = strings.help;
		return h.span.class('help-link-slot').children(
			h.button
				.class('help-link', h.props.prominent === true && 'prominent')
				.attr('type', 'button')
				.attr('aria-label', s.linkLabel)
				.on('click', HelpLinkMessage.ClickedHelpLink())
				.children(s.link),
			Sheet(h, {
				key: 'help',
				open,
				variant: 'help',
				onClose: HelpLinkMessage.RequestedCloseHelpSheet(),
				title: s.headline,
				children: [
					HelpLines(h, place),
					h.button
						.class('help-back')
						.attr('type', 'button')
						.on('click', HelpLinkMessage.RequestedCloseHelpSheet())
						.children(h.props.overNote === true ? s.backToNote : s.back),
				],
			}),
		);
	},
});

/** The browser's time zone, locale and pointer. */
export const ReadHelpPlaceBrowser = ReadHelpPlace.layer.pipe(Layer.provide(HelpRegion.layerBrowser));

export const HelpLink = HelpLinkNoDeps.pipe(Component.provide(ReadHelpPlaceBrowser));
