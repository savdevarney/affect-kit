// The check-in's bar (the Svelte Bar): at the foot of the screen, full-bleed and opaque, with a
// hairline on top. Svelte fixed it and measured it to pad the screen; here it's sticky at the end of
// the screen, so it takes its own room and the last chips always clear it, with no measuring.
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export const Bar = <M>(h: Html.H<M>, children: View.Children<M, never>) => h.footer.class('checkin-bar').children(h.div.class('inner').children(...children));

export const CloseButton = <M>(h: Html.H<M>, label: string, message: M) =>
	h.button
		.class('checkin-close')
		.attr('type', 'button')
		.attr('aria-label', label)
		.on('click', message)
		.children(
			h.svg
				.attrs({ width: '20', height: '20', viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'aria-hidden': 'true' })
				.children(h.path.attr('d', 'M5 5l10 10M15 5L5 15')),
		);
