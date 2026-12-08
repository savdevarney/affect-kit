// One check-in on a dated page (the Svelte Entry). In the margin, its time, then its face (only if it
// has one: no mark without a face), then "Saved" while fresh. In the body, its feelings as chips and
// its areas as tabs, each linking to its page over time, the note in its writer's words, and Edit.
// The whole entry opens it: the time's link stretches over it, and the chips, tabs and Edit sit
// above. No ✕ here: deleting stays on the entry page, behind its confirm, so a stray tap in a
// scrolling list can't.
//
// A view function, not a component: it holds no state and sends no messages, only links. "Fresh"
// (the wash that fades after a save) belongs to the page, which owns the timer.
import { EMOTION_LABELS, vaColor, type ResolvedTheme } from 'affect-kit/core';
import type { Html } from 'effect/ui/html';

import { areaLabel, areasOf, strings, type CheckIn } from '../domain.ts';
import { AppRoute } from '../routes.ts';
import { chipStyleOf } from './chip.ts';
import { FaceDisc } from './FaceDisc.ts';
import { entryTime } from './format.ts';
import './Entry.css';

export interface EntryOptions {
	readonly theme: ResolvedTheme;
	/** Show the date with the time, for a list that spans days. */
	readonly showDay?: boolean;
	/** Just saved: it inks in, marked "Saved". */
	readonly justSaved?: boolean;
	/** The few seconds after a save while the wash and "Saved" show. */
	readonly fresh?: boolean;
}

/** The Saved wash: the first feeling word's own color, or ink with no words. */
const washOf = (checkIn: CheckIn) => {
	const first = checkIn.rating?.labels[0];
	const label = first ? EMOTION_LABELS[first.name as keyof typeof EMOTION_LABELS] : undefined;
	return label ? vaColor(label.v, label.a) : 'var(--ink)';
};

export const Entry = <M>(h: Html.H<M>, checkIn: CheckIn, { theme, showDay = false, justSaved = false, fresh = false }: EntryOptions) => {
	const time = entryTime(checkIn, showDay);
	const face = checkIn.rating?.face;
	const labels = checkIn.rating?.labels ?? [];
	const areas = areasOf(checkIn);
	return h.li
		.key(checkIn.id)
		.class('log-entry', justSaved && 'just-saved', justSaved && fresh && 'fresh')
		.style({ '--wash': washOf(checkIn) })
		.children(
			h.span.class('margin').children(
				h.a
					.class('small-caps', 'when')
					.attr('href', AppRoute.Entry.href({ search: { id: checkIn.id } }))
					.attr('aria-label', strings.log.open(time))
					.children(time),
				face != null && FaceDisc(h, face, { size: 32, decorative: true }),
				justSaved && h.span.class('small-caps', 'saved').attr('aria-hidden', 'true').children(strings.checkin.saved.replace('.', '')),
			),
			h.div.class('body').children(
				labels.length > 0 &&
					h.ul.class('chips').children(
						labels.map((label) =>
							h.li.key(label.name).children(h.a.attr('href', AppRoute.Feeling.href({ search: { w: label.name } })).style(chipStyleOf(label.name, label.level, theme)).children(label.name)),
						),
					),
				areas.length > 0 &&
					h.ul.class('tabs').children(areas.map((area) => h.li.key(area).children(h.a.attr('href', AppRoute.Area.href({ search: { a: area } })).children(areaLabel(area))))),
				checkIn.note !== null && checkIn.note !== '' && h.p.class('their-words', 'note').children(checkIn.note),
				h.a
					.class('small-caps', 'edit')
					.attr('href', AppRoute.CheckIn.href({ search: { edit: checkIn.id } }))
					.attr('aria-label', strings.log.editAt(time))
					.children(strings.log.edit),
			),
		);
};
