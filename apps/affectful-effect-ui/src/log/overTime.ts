// The parts the over-time pages share (the Svelte log/PageHead, Strip, Counts and Phrases): the head
// with its picker, six weeks as a grid, names with their counts, and "In your words". View
// functions, like Entry: no state, only links. The strip's table view is a native <details>, so
// opening it needs no message.
import type { Html } from 'effect/ui/html';

import { strings, type Counted, type Phrase, type StripCell } from '../domain.ts';
import { AppRoute } from '../routes.ts';
import { formatDay } from './format.ts';
import './overTime.css';

const LEVELS = ['a little', 'clearly', 'strongly'];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export interface PageHeadOptions {
	readonly back?: string;
	readonly backHref?: string;
	/** The picker's name, read aloud. */
	readonly label: string;
	readonly options: ReadonlyArray<string>;
	readonly current: string;
	readonly href: (name: string) => string;
	readonly show?: (name: string) => string;
}

/** Back to the log, the window, and a picker of what else was logged (only when there's another). */
export const PageHead = <M>(h: Html.H<M>, { back = strings.feeling.back, backHref = AppRoute.Today.href(), label, options, current, href, show = (n) => n }: PageHeadOptions) => [
	h.div.class('over-time-head').children(h.a.class('back').attr('href', backHref).children(`‹ ${back}`), h.span.class('small-caps').children(strings.feeling.period)),
	options.length > 1 &&
		h.nav
			.class('picker')
			.attr('aria-label', label)
			.children(options.map((name) => h.a.key(name).attr('href', href(name)).attr('aria-current', name === current ? 'page' : undefined).children(show(name)))),
];

export interface StripOptions {
	readonly cells: ReadonlyArray<StripCell>;
	readonly label: string;
	readonly caption: string;
	readonly color?: string;
	/** Dots sized by level: a feeling's strip. */
	readonly leveled?: boolean;
}

/**
 * Six weeks as a 6 × 7 grid, Monday first: a dot where it was, sized by how strong (feelings), a
 * grey dot for a check-in without it, and nothing where there was no check-in. A table view gives
 * the same days as text.
 */
export const Strip = <M>(h: Html.H<M>, { cells, label, caption, color = 'var(--ink)', leveled = false }: StripOptions) => {
	const t = strings.views.strip;
	const dayLabel = (day: string) => formatDay(day, { weekday: 'short', month: 'short', day: 'numeric' });
	const say = (cell: StripCell) =>
		cell.state === 'blank' ? t.blank : cell.state === 'without' ? t.without : leveled ? t.level(LEVELS[cell.level - 1] ?? '') : t.with;
	return [
		h.figure.class('strip').attr('aria-label', label).children(
			h.div.class('grid').attr('aria-hidden', 'true').children(
				WEEKDAYS.map((d, i) => h.span.key(`head:${i}`).class('head').children(d)),
				cells.map((cell) =>
					h.span
						.key(cell.day)
						.class('cell')
						.attr('title', `${dayLabel(cell.day)}: ${say(cell)}`)
						.children(
							cell.state === 'with'
								? h.span.class('dot').style({ '--size': `${leveled ? 6 + cell.level * 4 : 12}px`, background: color })
								: cell.state === 'without' && h.span.class('dot', 'grey'),
						),
				),
			),
			h.figcaption.children(caption),
		),
		h.details.class('strip-table').children(
			h.summary.children(strings.views.table),
			h.table.children(
				h.tbody.children(
					cells.filter((c) => c.state !== 'blank').map((cell) => h.tr.key(cell.day).children(h.th.attr('scope', 'row').children(dayLabel(cell.day)), h.td.children(say(cell)))),
				),
			),
		),
	];
};

export interface CountsOptions {
	readonly title: string;
	readonly note?: string;
	readonly items: ReadonlyArray<Counted>;
	readonly href?: (name: string) => string;
	readonly aria: (item: Counted) => string;
	readonly show?: (name: string) => string;
}

/** A section of names with their counts, each linking on; alphabetical, never ranked. */
export const Counts = <M>(h: Html.H<M>, { title, note, items, href, aria, show = (n) => n }: CountsOptions) =>
	items.length > 0 &&
	h.section.class('counts').children(
		h.h2.children(title),
		h.ul.children(
			items.map((item) => {
				const inner = [show(item.name), h.span.class('n').children(String(item.n))];
				return h.li
					.key(item.name)
					.children(href ? h.a.attr('href', href(item.name)).attr('aria-label', aria(item)).children(inner) : h.span.class('item').attr('aria-label', aria(item)).children(inner));
			}),
		),
		note !== undefined && h.p.class('note').children(note),
	);

/** "In your words": the exact phrases her notes used, in her serif, with how many check-ins used them. */
export const Phrases = <M>(h: Html.H<M>, phrases: ReadonlyArray<Phrase>) =>
	phrases.length > 0 &&
	h.section.class('phrases').children(
		h.h2.children(strings.feeling.inYourWords),
		h.ul.children(phrases.map((p) => h.li.key(p.text).children(h.span.class('their-words').children(`“${p.text}”`), p.times > 1 && h.span.class('small-caps').children(`× ${p.times}`)))),
	);
