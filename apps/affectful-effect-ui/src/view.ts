// The flow's view, ported from the Svelte check-in. Plain functions of `h`: they hold no state and
// send only the component's messages.
import { chipStyle, EMOTION_LABELS, vaColor, wordChipColors, type ResolvedTheme } from 'affect-kit/core';
import type { Html } from 'effect/ui/html';

import { HELP_URLS, strings, type CheckIn, type Rating } from './domain.ts';
import { Face, Rater } from './elements.ts';
import { CheckInMessage, type FollowUpKind } from './model.ts';
import { canSave, hasWords } from './rules.ts';

type H = Html.H<CheckInMessage>;
const s = strings.checkin;

/** The Svelte app's feelingChipCss: the chip look from affect-kit, as a style object. */
const chipStyleOf = (name: string, level: number, theme: ResolvedTheme) => {
	const label = EMOTION_LABELS[name as keyof typeof EMOTION_LABELS];
	const style = chipStyle(level, wordChipColors(label?.v ?? 0, label?.a ?? 0, theme), 16);
	let spread = 0;
	const shadows = style.rings.map((ring) => {
		spread += ring.width;
		return `0 0 0 ${spread}px ${ring.kind === 'gap' ? 'var(--surface)' : ring.color}`;
	});
	return {
		background: style.background,
		color: style.color,
		border: `${style.border.width}px solid ${style.border.color}`,
		fontWeight: String(style.fontWeight),
		boxShadow: shadows.length ? shadows.join(',') : 'none',
	};
};

const Chips = (h: H, rating: Rating | null, theme: ResolvedTheme) =>
	rating !== null &&
	rating.labels.length > 0 &&
	h.ul.class('chips').children(rating.labels.map((label) => h.li.key(label.name).children(h.span.style(chipStyleOf(label.name, label.level, theme)).children(label.name))));

const HelpLink = (h: H) => h.a.class('help-link').attr('href', HELP_URLS.chat988).attr('aria-label', strings.help.linkLabel).children(strings.help.link);

const CloseButton = (h: H) => h.button.class('close').attr('type', 'button').attr('aria-label', s.close).on('click', CheckInMessage.ClickedClose()).children('✕');

const FaceOf = (h: H, { face }: Rating, theme: ResolvedTheme) =>
	face != null &&
	h.span
		.class('face')
		.style({ '--tint': vaColor(face.v, face.a) })
		.children(Face(h).v(face.v).a(face.a).animated(false).theme(theme));

const timeOf = (checkIn: CheckIn) => new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: checkIn.timeZone }).format(checkIn.at);

const Entry = (h: H, checkIn: CheckIn, justSaved: boolean, theme: ResolvedTheme) =>
	h.li
		.key(checkIn.id)
		.class('entry', justSaved && 'just-saved')
		.children(
			h.span.class('margin').children(
				h.span.class('small-caps').children(timeOf(checkIn)),
				checkIn.rating !== null && FaceOf(h, checkIn.rating, theme),
				justSaved && h.span.class('small-caps', 'saved').children('Saved'),
			),
			h.div.class('body').children(Chips(h, checkIn.rating, theme), checkIn.note !== null && h.p.class('their-words', 'note').children(checkIn.note)),
		);

/** Today's list. A failed load shows an empty list and says so. */
export const HomeView = (h: H, today: ReadonlyArray<CheckIn>, hasAny: boolean, loaded: boolean, loadFailed: boolean, savedId: string | null, theme: ResolvedTheme) => {
	const sl = strings.log;
	return h.div.children(
		h.header.class('day-head').children(h.h1.class('date').children(sl.today), today.length > 0 && h.span.class('small-caps').children(sl.count(today.length))),
		loadFailed && h.p.attr('role', 'alert').children('Couldn’t read this device’s check-ins.'),
		!loaded
			? null
			: today.length === 0
				? h.p.class('empty').children(hasAny ? sl.none : sl.firstRun)
				: h.ol.class('page').children(today.map((checkIn) => Entry(h, checkIn, checkIn.id === savedId, theme))),
		// The saved line is read out once, the way the Svelte log's aria-live region does.
		h.p.class('visually-hidden').attr('aria-live', 'polite').children(savedId !== null ? strings.checkin.saved : ''),
		h.button.class('checkin').attr('type', 'button').on('click', CheckInMessage.ClickedStartCheckIn()).children(`+ ${strings.nav.checkIn}`),
	);
};

const Bar = (h: H) => h.footer.class('bar');

export const RateView = (h: H, rating: Rating | null, wordsRevealed: boolean) =>
	h.div.class('screen').children(
		h.header.class('top').children(h.span.class('step').children(s.step(1)), CloseButton(h)),
		h.h1.children(s.step1.title),
		Rater(h)
			.colorMode('words')
			.theme('auto')
			.hideSubmit(true)
			.chipsHint(s.step1.wordsTitle)
			.on('change', (rating) => CheckInMessage.ChangedRating({ rating }))
			.on('reveal', CheckInMessage.RevealedWords()),
		h.p.class('hint').children(wordsRevealed ? s.step1.wordsHint : s.step1.hint),
		h.div.class('bar-space'),
		Bar(h).children(
			h.div.class('inner').children(
				HelpLink(h),
				h.div.class('actions').children(
					h.button.class('quiet').attr('type', 'button').on('click', CheckInMessage.ClickedJustANote()).children(s.step1.justANote),
					h.button.class('primary').attr('type', 'button').disabled(!hasWords(rating)).on('click', CheckInMessage.ClickedNext()).children(s.step1.next),
				),
			),
		),
	);

export const WriteView = (h: H, rating: Rating | null, note: string, saving: boolean, saveFailed: boolean, theme: ResolvedTheme) =>
	h.div.class('screen').children(
		h.header.class('top').children(h.span.class('step').children(rating !== null ? s.step(2) : s.step2.noteOnlyTitle), CloseButton(h)),
		h.div.class('prompt').children(
			rating !== null && FaceOf(h, rating, theme),
			h.label.attr('for', 'note').class('prompt-text').children(rating !== null ? s.step2.promptWithFeeling : s.step2.promptNoFeeling),
		),
		h.textarea
			.id('note')
			.attr('rows', '5')
			.value(note)
			.on('input', ({ value }) => CheckInMessage.UpdatedNote({ text: value })),
		Chips(h, rating, theme),
		saveFailed && h.p.attr('role', 'alert').class('failed').children(s.saveFailed),
		h.div.class('bar-space'),
		Bar(h).children(
			h.div.class('inner').children(
				HelpLink(h),
				h.div
					.class('actions')
					.children(h.button.class('primary').attr('type', 'button').disabled(saving || !canSave(rating, note)).on('click', CheckInMessage.ClickedSave()).children(s.step2.save)),
			),
		),
	);

// Ported from FollowUp.svelte, trimmed to the lines each level shows. The note is already saved.
export const FollowUpView = (h: H, kind: FollowUpKind) => {
	const c = strings.crisis;
	const done = h.button.class('outline').attr('type', 'button').on('click', CheckInMessage.ClickedDone()).children(c.done);
	const lines =
		kind === 'screen-a'
			? [h.h1.children(c.aTitle), h.p.children(c.aEase), h.p.children(c.aBody), h.a.class('filled').attr('href', HELP_URLS.call988).children(strings.help.us.call), done]
			: kind === 'possible'
				? [h.h1.children(c.saved), h.p.children(strings.help.headline), h.a.class('filled').attr('href', HELP_URLS.chat988).children(c.talk), done]
				: [h.h1.children(c.saved), h.p.children(c.medical), h.a.class('filled').attr('href', HELP_URLS.call911).children(c.call911), done];
	return h.section
		.class('follow-up')
		.attr('aria-live', 'polite')
		.children(...lines, h.div.class('link').children(HelpLink(h)));
};
