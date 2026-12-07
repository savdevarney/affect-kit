// The check-in's three sheets (the Svelte RaterSheet, WhySheet and AreaPicker), on the shared Sheet.
// The check-in owns which one is open, so they're view functions of its messages.
import { Effect } from 'effect';
import { Component, Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

import { AREAS, areaLabel, collection, JEV_LIST_VERSION, JEV_UNCHECKED, RatingSchema, strings, type CheckInFound, type CheckinState, type Rating } from '../domain.ts';
import { Rater } from '../elements.ts';
import { Sheet } from '../ui/Sheet.ts';
import { CheckInMessage } from './model.ts';

type H = Html.H<CheckInMessage>;
const s = strings.checkin;
const covers = s.why.areaCovers as Record<string, string>;

/**
 * Opening the rater over a rating: the face where it was, its words chosen. The rater takes a rating
 * only through its `setRating` method, so this mount calls it once the element is in the page.
 */
export const SetRaterRating = Mount.make('affectful/SetRaterRating', { args: { rating: RatingSchema } }, (node: HTMLElement & { setRating(r: Rating): void }, { rating }) =>
	Effect.sync(() => node.setRating(rating)).pipe(Effect.as(Component.noop)),
);

/** "Add how you feel ›" (board SeqNoteInvite): the same rater as step 1, over the note, which stays underneath. */
export const RaterSheet = (h: H, open: boolean, rating: Rating | null) => {
	const rater = Rater(h)
		.colorMode('words')
		.theme('auto')
		.hideSubmit(true)
		.chipsHint(s.step1.wordsTitle)
		.on('change', (r) => CheckInMessage.ChangedSheetRating({ rating: r }));
	return Sheet(h, {
		key: 'rater',
		open,
		onClose: CheckInMessage.RequestedCloseSheet(),
		title: s.step1.title,
		children: [
			h.p.class('sheet-kept').children(s.step2.noteKept),
			rating === null ? rater : rater.onMount(SetRaterRating({ rating })),
			h.button.class('sheet-primary').attr('type', 'button').on('click', CheckInMessage.ClickedBackToNote()).children(strings.help.backToNote),
		],
	});
};

/** The ⓘ sheet on an area (board OneCollection): what the area covers, and why it's here. */
export const WhySheet = (h: H, open: boolean, entry: CheckInFound | null) => {
	const w = s.why;
	// A kept unchecked Labs area: how often it was right on the test notes, out of 100, rounded down.
	const unchecked = entry !== null && entry.checked === false ? Math.floor((JEV_UNCHECKED[entry.name]?.precision ?? 0) * 100) : null;
	const what = entry === null ? undefined : covers[entry.name];
	return Sheet(h, {
		key: 'why',
		open: open && entry !== null,
		onClose: CheckInMessage.RequestedCloseSheet(),
		title: entry === null ? '' : areaLabel(entry.name),
		children:
			entry === null
				? []
				: [
						what !== undefined && h.p.children(what),
						...(entry.source === 'note'
							? [
									// Who read it: the person can always see what sent their note.
									h.p.class('sheet-from').children(entry.listVersion === JEV_LIST_VERSION ? w.readByJev : w.readOnDevice),
									h.p.children(w.kept),
									unchecked !== null && h.p.children(w.unchecked(unchecked)),
								]
							: [h.p.children(s.source[entry.source])]),
						h.div
							.class('sheet-buttons')
							.children(
								h.button.attr('type', 'button').on('click', CheckInMessage.ClickedKeepArea()).children(w.keep),
								h.button.attr('type', 'button').on('click', CheckInMessage.ClickedTakeOffInSheet({ name: entry.name })).children(w.takeOff),
							),
					],
	});
};

/** The full list ("Add what's going on", a placeholder title): every area not already here, picked by hand. */
export const AreaPicker = (h: H, open: boolean, flow: CheckinState) => {
	const present = new Set(collection(flow).areas.map((a) => a.name));
	return Sheet(h, {
		key: 'picker',
		open,
		onClose: CheckInMessage.RequestedCloseSheet(),
		title: s.collection.addArea,
		children: [
			h.ul.class('sheet-areas').children(
				AREAS.filter((area) => !present.has(area)).map((area) =>
					h.li
						.key(area)
						.children(
							h.button
								.attr('type', 'button')
								.on('click', CheckInMessage.PickedArea({ name: area }))
								.children(h.span.class('name').children(areaLabel(area)), h.span.class('covers').children(covers[area] ?? '')),
						),
				),
			),
		],
	});
};
