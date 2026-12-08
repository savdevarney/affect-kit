// The one screen a saved note may raise (the Svelte FollowUp, from help-level's `noteFollowUp`). The
// note is already saved as written. Never red, never pulsing, never quoting the note, never
// "Affectful noticed". Every screen keeps "Talk to someone ›". Done is the parent's: it emits.
import { Schema } from 'effect';
import { Command, Component, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { has988, HELP_URLS, strings } from '../domain.ts';
import { Sheet } from '../ui/Sheet.ts';
import { HelpLines } from './HelpLines.ts';
import { HelpLink, ReadHelpPlace, ReadHelpPlaceBrowser } from './HelpLink.ts';
import { HelpPlace, UNREAD_PLACE } from './HelpRegion.ts';
import './help.css';

/** What the safety check can raise after a save. */
export const FollowUpKind = Schema.Literals(['possible', 'possible-medical', 'screen-a', 'screen-b']);
export type FollowUpKind = typeof FollowUpKind.Type;

export const FollowUpMessage = UiSchema.TaggedEnum({
	GotHelpPlace: { place: HelpPlace },
	ClickedTalk: {},
	RequestedCloseHelpSheet: {},
	ClickedDone: {},
});

export const FollowUpEvents = UiSchema.TaggedEnum({ Done: {} });

export const FollowUpNoDeps = Html.component({
	name: 'FollowUp',
	props: Schema.Struct({ kind: FollowUpKind }),
	model: Schema.Struct({ place: HelpPlace, sheet: Schema.Boolean }),
	message: FollowUpMessage,
	events: FollowUpEvents,
}).make({
	// Read once, when the screen shows; kept nowhere else.
	init: ($) => $.set({ place: UNREAD_PLACE, sheet: false }).run(ReadHelpPlace.make({}).pipe(Command.map((place) => FollowUpMessage.GotHelpPlace({ place })))),
	update: {
		GotHelpPlace: ($, { place }) => $.evolve({ place }),
		ClickedTalk: ($) => $.evolve({ sheet: true }),
		RequestedCloseHelpSheet: ($) => $.evolve({ sheet: false }),
		ClickedDone: ($) => $.emit(FollowUpEvents.Done()),
	},
	view: (h, { place, sheet }) => {
		const c = strings.crisis;
		const done = (cls: 'filled' | 'outline') => h.button.class(cls).attr('type', 'button').on('click', FollowUpMessage.ClickedDone()).children(c.done);
		const kind = h.props.kind;
		const lines =
			kind === 'screen-a'
				? [h.h1.children(c.aTitle), h.p.children(c.aEase), h.p.children(c.aBody), HelpLines(h, place, { screenA: true }), done('filled')]
				: kind === 'possible'
					? [
							h.h1.children(c.saved),
							h.p.children(strings.help.headline),
							h.div.class('pair').children(h.button.class('filled').attr('type', 'button').on('click', FollowUpMessage.ClickedTalk()).children(c.talk), done('outline')),
						]
					: // Screen B and the medical form: the emergency number, not 988.
						has988(place.region)
						? [h.h1.children(c.saved), h.p.children(c.medical), h.div.class('pair').children(h.a.class('filled').attr('href', HELP_URLS.call911).children(c.call911), done('outline'))]
						: [
								h.h1.children(c.saved),
								h.p.children(c.medicalElsewhere),
								h.p.children(h.a.attr('href', HELP_URLS.findHelpline).attr('target', '_blank').attr('rel', 'noopener noreferrer').children(strings.help.findHelpline)),
								done('outline'),
							];
		return h.section.class('follow-up').attr('aria-live', 'polite').children(
			...lines,
			h.div.class('link').children(HelpLink(h, { props: {} })),
			Sheet(h, {
				key: 'talk',
				open: sheet,
				variant: 'help',
				onClose: FollowUpMessage.RequestedCloseHelpSheet(),
				title: strings.help.headline,
				children: [HelpLines(h, place), h.button.class('help-back').attr('type', 'button').on('click', FollowUpMessage.RequestedCloseHelpSheet()).children(strings.help.back)],
			}),
		);
	},
});

export const FollowUp = FollowUpNoDeps.pipe(Component.provide(ReadHelpPlaceBrowser));
