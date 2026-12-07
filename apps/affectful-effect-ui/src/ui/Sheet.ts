// A sheet from the bottom (the Svelte Sheet.svelte), on the kit's controlled Dialog. The caller owns
// `open`; Escape, a tap on the backdrop and the ✕ all ask to close, and the caller closes it. Focus
// moves in and back out, and the page behind can't be reached, as with the platform's <dialog>.
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { Dialog } from 'effect/ui/kit';

import { strings } from '../domain.ts';
import './Sheet.css';

export const CloseIcon = <M>(h: Html.H<M>, size = 16) =>
	h.svg
		.attrs({ width: `${size}`, height: `${size}`, viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'aria-hidden': 'true' })
		.children(h.path.attr('d', 'M3 3l8 8M11 3l-8 8'));

export interface SheetOptions<M> {
	/** Each sheet in one view needs its own key. */
	readonly key: string;
	readonly open: boolean;
	/** Sent for every request to close: Escape, the backdrop, the ✕. */
	readonly onClose: M;
	/** The help sheet has no ✕ and its own size (the Svelte HelpSheet). */
	readonly variant?: 'sheet' | 'help';
	/** The heading, drawn as the dialog's title so it names the dialog. */
	readonly title: string;
	readonly children: View.Children<M, never>;
}

export const Sheet = <M>(h: Html.H<M>, { key, open, onClose, variant = 'sheet', title, children }: SheetOptions<M>) =>
	Dialog(h, {
		key,
		props: { open },
		onEmit: { RequestedOpen: () => undefined, RequestedClose: () => onClose, Settled: () => undefined },
		view: (dialog) =>
			// The slot takes no space; the portal is there only while the sheet is open.
			h.div.class('sheet-slot').children(
				dialog.portal(h.div)?.children(
					dialog.backdrop(h.div.class('sheet-backdrop')),
					dialog.viewport(h.div.class('sheet-viewport')).children(
						dialog.popup(h.div.class(variant === 'help' ? 'help-sheet' : 'sheet')).children(
							variant === 'sheet' && dialog.close(h.button.class('sheet-close').attr('type', 'button').attr('aria-label', strings.checkin.close)).children(CloseIcon(h)),
							dialog.title(h.h2).children(title),
							...children,
						),
					),
				),
			),
	});
