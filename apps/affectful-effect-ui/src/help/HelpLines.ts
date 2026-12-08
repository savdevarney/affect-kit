// The help lines by region (the Svelte HelpLines): the sheet's, and screen A's with its extra lines
// (`screenA`: Crisis Text Line in the US, "Outside the US / Canada?"). Static, so they work offline;
// calls do too.
import type { Html } from 'effect/ui/html';

import { HELP_URLS, strings } from '../domain.ts';
import type { HelpPlace } from './HelpRegion.ts';

const external = <M>(h: Html.H<M>, href: string, text: string) => h.a.attr('href', href).attr('target', '_blank').attr('rel', 'noopener noreferrer').children(text);

export const HelpLines = <M>(h: Html.H<M>, { region, phone }: HelpPlace, { screenA = false }: { screenA?: boolean } = {}) => {
	const s = strings.help;
	if (region === 'elsewhere') return h.div.class('help-lines').children(h.p.children(external(h, HELP_URLS.findHelpline, s.findHelpline)), h.p.children(s.dangerElsewhere));
	const line = region === 'ca' ? s.ca : s.us;
	const outside = region === 'ca' ? strings.crisis.outsideCa : s.outsideUs;
	return h.div.class('help-lines').children(
		h.p.children(line.lifeline),
		phone
			? h.div.class('buttons').children(h.a.class('button').attr('href', HELP_URLS.call988).children(line.call), h.a.class('button').attr('href', HELP_URLS.text988).children(line.text))
			: region === 'ca'
				? h.p.children(h.strong.children(s.ca.callOrText))
				: h.p.children(h.strong.children(s.us.callOrText), ', ', external(h, HELP_URLS.chat988, s.us.chat)),
		screenA && region !== 'ca' && h.p.children(strings.crisis.crisisTextLine),
		h.p.children(external(h, HELP_URLS.findHelpline, region === 'unsure' || screenA ? outside : s.findHelpline)),
		h.p.children(region === 'unsure' ? s.dangerUnsure : s.danger911),
	);
};
