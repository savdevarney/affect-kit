// Step 2 on one screen (board SeqOneScreen), and "Just a note" (SeqNoteInvite, SeqTextOnly). Writing:
// the field, and the bar with "Talk to someone ›". After Done: the note as a quote, its phrases
// lighting in reading order (affect-kit/text's heardSchedule), and one collection of what was logged.
//
// The heard moment's timing is CSS here: each phrase and chip carries its moment as `--lit-at`, and
// an animation with that delay lights it. Svelte ran a requestAnimationFrame clock for the same thing.
import { describeFace, vaColor, type ResolvedTheme } from 'affect-kit/core';
import { heardSchedule } from 'affect-kit/text';
import type { Html } from 'effect/ui/html';

import { areaLabel, canSave, collection, linkProminent, quoteSegments, strings } from '../domain.ts';
import { Face } from '../elements.ts';
import { HelpLink } from '../help/HelpLink.ts';
import { chipStyleOf } from '../log/chip.ts';
import { Bar, CloseButton } from './Bar.ts';
import { CheckInMessage, jevOn, type CheckInModel } from './model.ts';

type H = Html.H<CheckInMessage>;
const s = strings.checkin;

const levelWord = (level: number) => (['a little', 'clearly', 'strongly'] as const)[level - 1] ?? '';

const XIcon = (h: H) =>
	h.svg
		.attrs({ width: '13', height: '13', viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'aria-hidden': 'true' })
		.children(h.path.attr('d', 'M4 4l6 6M10 4l-6 6'));

const InfoIcon = (h: H) =>
	h.svg
		.attrs({ width: '15', height: '15', viewBox: '0 0 15 15', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4', 'aria-hidden': 'true' })
		.children(h.circle.attrs({ cx: '7.5', cy: '7.5', r: '6' }), h.path.attrs({ d: 'M7.5 6.6v4M7.5 4.4v.1', 'stroke-linecap': 'round' }));

const PlusIcon = (h: H) =>
	h.svg
		.attrs({ width: '15', height: '15', viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'aria-hidden': 'true' })
		.children(h.path.attr('d', 'M8 3v10M3 8h10'));

export const StepNote = (h: H, model: CheckInModel, theme: ResolvedTheme) => {
	const { flow, editing, reading, settings } = model;
	const heard = flow.phase === 'heard';
	const noteOnly = flow.path === 'note';
	const { feelings, areas } = collection(flow);
	const jev = jevOn(model);

	// When each found entry lights, from the moment the quote settles. Anything not in the schedule
	// (chosen by hand, or already there) is simply on.
	const litAt = new Map(heard ? heardSchedule(flow.heard).map((e) => [`${e.kind}:${e.name}`, e.atMs]) : []);
	const lit = (kind: string, name: string) => {
		const at = litAt.get(`${kind}:${name}`);
		return at === undefined ? {} : { '--lit-at': `${at}ms` };
	};

	const toast = (() => {
		const m = flow.undo?.message;
		if (!m) return null;
		if (m.kind === 'removedLastWord') return s.undo.removedLastWord;
		return m.kind === 'removed' ? s.undo.removed(m.name) : s.undo.tookOff(areaLabel(m.name));
	})();

	const face = flow.rating?.face;
	const canDone = !heard && settings.suggest && flow.draft.trim() !== '';

	return h.div.class('checkin-step').children(
		h.header
			.class('checkin-top')
			.children(h.span.class('checkin-count').children(editing !== null ? strings.entry.edit : noteOnly ? s.step2.noteOnlyTitle : s.step(2)), CloseButton(h, s.close, CheckInMessage.ClickedClose())),

		h.div.class('checkin-prompt').children(
			face != null &&
				h.button
					.class('checkin-face')
					.attr('type', 'button')
					.style({ '--tint': vaColor(face.v, face.a) })
					.attr('aria-label', `${describeFace(face.v, face.a)}. ${s.step2.changeFace}`)
					.on('click', CheckInMessage.ClickedRate())
					.children(Face(h).v(face.v).a(face.a).animated(false).theme('auto')),
			h.label.attr('for', 'note').class('checkin-prompt-text').children(flow.rating ? s.step2.promptWithFeeling : s.step2.promptNoFeeling),
		),

		noteOnly && flow.rating === null && h.button.class('checkin-link').attr('type', 'button').on('click', CheckInMessage.ClickedRate()).children(s.step2.addHowYouFeel),

		!heard
			? h.textarea
					.id('note')
					.class('checkin-note')
					.attr('rows', '5')
					.value(flow.draft)
					.on('input', ({ value }) => CheckInMessage.UpdatedNote({ text: value }))
			: h.button
					.class('checkin-quote')
					.attr('type', 'button')
					.attr('aria-label', `${s.step2.fieldLabel}. ${s.step2.tapToEdit}`)
					.on('click', CheckInMessage.ClickedQuote())
					.children(
						...quoteSegments(flow.heard.text, flow.heard.found).map((segment) =>
							segment.found === null ? segment.text : h.span.class('phrase').style(lit(segment.found.kind, segment.found.name)).children(segment.text),
						),
						h.span.class('tap').children(s.step2.tapToEdit),
					),

		(feelings.length > 0 || heard) &&
			h.section
				.class('checkin-collection')
				.attr('aria-label', s.collection.label)
				.children(
					feelings.length > 0 &&
						h.div.class('chips', 'feelings').children(
							feelings.map((feeling) =>
								h.span
									.key(feeling.name)
									.class('chip', 'feeling')
									.style(chipStyleOf(feeling.name, feeling.level, theme))
									.children(
										h.button
											.attr('type', 'button')
											.attr('aria-label', s.collection.tapForStronger(feeling.name, levelWord(feeling.level)))
											.on('click', CheckInMessage.ClickedFeeling({ name: feeling.name }))
											.children(feeling.name),
										h.button
											.class('x')
											.attr('type', 'button')
											.attr('aria-label', s.collection.remove(feeling.name))
											.on('click', CheckInMessage.ClickedRemoveFeeling({ name: feeling.name }))
											.children(XIcon(h)),
									),
							),
						),
					heard && reading && h.p.class('reading').attr('role', 'status').children(s.step2.reading),
					heard &&
						!reading &&
						h.div.class('chips', 'areas').children(
							...areas.map((area) =>
								area.state === 'offered'
									? // An unchecked Labs suggestion: offered, dashed and off, kept only if tapped.
										h.button
											.key(area.name)
											.class('chip', 'area', 'offered')
											.attr('type', 'button')
											.attr('aria-label', s.collection.offered(areaLabel(area.name)))
											.on('click', CheckInMessage.ClickedOffer({ name: area.name }))
											.children(areaLabel(area.name))
									: h.span
											.key(area.name)
											.class('chip', 'area', litAt.has(`area:${area.name}`) && 'lights')
											.style(lit('area', area.name))
											.children(
												h.button
													.class('why')
													.attr('type', 'button')
													.attr('aria-label', areaLabel(area.name))
													.on('click', CheckInMessage.ClickedArea({ name: area.name }))
													.children(area.source === 'note' && InfoIcon(h), areaLabel(area.name)),
												h.button
													.class('x')
													.attr('type', 'button')
													.attr('aria-label', s.collection.takeOff(areaLabel(area.name)))
													.on('click', CheckInMessage.ClickedTakeOff({ name: area.name }))
													.children(XIcon(h)),
											),
							),
							h.button.key('add').class('add').attr('type', 'button').attr('aria-label', s.collection.addArea).on('click', CheckInMessage.ClickedAddArea()).children(PlusIcon(h)),
						),
				),

		Bar(h, [
			toast !== null &&
				h.div
					.class('checkin-toast')
					.attr('role', 'status')
					.children(h.span.children(toast), h.button.attr('type', 'button').on('click', CheckInMessage.ClickedUndo()).children(s.undo.undo)),
			// With Read with Jev on, no line: Settings and the privacy page say the note is sent; this line
			// must never say "isn't sent" while it is.
			heard && !jev && h.p.class('checkin-foot').children(s.step2.privacy),
			h.div.class('checkin-row').children(
				HelpLink(h, { key: 'help', props: { prominent: linkProminent(flow.rating), overNote: !heard } }),
				h.div.class('checkin-actions').children(
					// Done reads the note, then saves unless it found something new (board S10). With no note,
					// or suggestions off, there's nothing to read for, so the button just says Save.
					canDone
						? h.button.class('checkin-primary').attr('type', 'button').on('click', CheckInMessage.ClickedDone()).children(s.step2.done)
						: h.button
								.class('checkin-primary')
								.attr('type', 'button')
								.disabled(!canSave(flow))
								.on('click', heard ? CheckInMessage.ClickedSave() : CheckInMessage.ClickedDone())
								.children(editing !== null ? strings.entry.save : s.step2.save),
				),
			),
		]),
	);
};
