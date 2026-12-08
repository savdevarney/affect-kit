// Step 1 (board SeqRate): affect-kit's own rater, with Affectful's bar around it. The rater's Done is
// hidden: Next moves on, once a word is chosen. "Just a note ›" leaves without a face.
import type { Html } from 'effect/ui/html';

import { strings, type Rating } from '../domain.ts';
import { Rater } from '../elements.ts';
import { HelpLink } from '../help/HelpLink.ts';
import { Bar, CloseButton } from './Bar.ts';
import { CheckInMessage } from './model.ts';

const s = strings.checkin;

export const StepRate = (h: Html.H<CheckInMessage>, rating: Rating | null, revealed: boolean) => {
	const ready = (rating?.labels.length ?? 0) > 0;
	return h.div.class('checkin-step').children(
		h.header.class('checkin-top').children(h.span.class('checkin-count').children(s.step(1)), CloseButton(h, s.close, CheckInMessage.ClickedClose())),
		h.h1.class('checkin-title').children(s.step1.title),
		Rater(h)
			.colorMode('words')
			.theme('auto')
			.hideSubmit(true)
			.chipsHint(s.step1.wordsTitle)
			.on('change', (r) => CheckInMessage.ChangedStepRating({ rating: r }))
			.on('reveal', CheckInMessage.RevealedWords()),
		// Before the words show, how to move the face; then, how to choose the words.
		h.p.class('checkin-hint').children(revealed ? s.step1.wordsHint : s.step1.hint),
		Bar(h, [
			// Always one tap away, however far the words scroll.
			h.div.class('checkin-row').children(
				HelpLink(h, { key: 'help', props: {} }),
				h.div
					.class('checkin-actions')
					.children(
						h.button.class('checkin-quiet').attr('type', 'button').on('click', CheckInMessage.ClickedJustANote()).children(s.step1.justANote),
						h.button.class('checkin-primary').attr('type', 'button').disabled(!ready).on('click', CheckInMessage.ClickedNext()).children(s.step1.next),
					),
			),
		]),
	);
};
