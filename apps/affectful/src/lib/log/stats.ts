/**
 * What the log shows about one feeling (P2), one area (P1), or both together (P3), over the last six
 * weeks. Counts only, always beside their totals ("in 5 of 23 check-ins, on 4 of 18 days").
 * Nothing is ranked, scored or explained: feelings are in the lexicon's reading order, areas in
 * alphabetical order, and "logged together" means only the same check-in. Pure.
 */
import { EMOTION_LABELS } from 'affect-kit/core';
import type { CheckIn } from '#lib/storage/types.ts';
import { addDays, byDay, lastWeeks, weekOf, weekStart, type Day } from './days.ts';

/** One day in a strip. `level` is the strongest that day (feelings), or 1 when it's there at all. */
export type StripCell = { day: Day; state: 'blank' } | { day: Day; state: 'without' } | { day: Day; state: 'with'; level: number };

export interface Counted {
	name: string;
	n: number;
}

export interface Phrase {
	text: string;
	times: number;
}

export interface Window {
	/** Check-ins in the window, and the days with at least one. */
	total: number;
	ofDays: number;
	strip: StripCell[];
}

const areasOf = (c: CheckIn) => c.found.filter((f) => f.kind === 'area' && f.state !== 'removed' && f.state !== 'offered').map((f) => f.name);
const feelingsOf = (c: CheckIn) => c.rating?.labels ?? [];
const hasFeeling = (c: CheckIn, name: string) => feelingsOf(c).some((l) => l.name === name);
const hasArea = (c: CheckIn, name: string) => areasOf(c).includes(name);

const alphabetical = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/**
 * Feelings in the lexicon's reading order (affect-kit's word list, as the rater and Weeks show them):
 * related feelings sit together. An order, not a ranking. Areas stay alphabetical.
 */
const LEXICON: readonly string[] = Object.keys(EMOTION_LABELS);
const lexicon = (a: { name: string }, b: { name: string }) => LEXICON.indexOf(a.name) - LEXICON.indexOf(b.name);
export const inLexiconOrder = (names: Iterable<string>) => [...names].sort((a, b) => LEXICON.indexOf(a) - LEXICON.indexOf(b));

function count(names: Iterable<string>, order: (a: { name: string }, b: { name: string }) => number = alphabetical): Counted[] {
	const n = new Map<string, number>();
	for (const name of names) n.set(name, (n.get(name) ?? 0) + 1);
	return [...n].map(([name, n]) => ({ name, n })).sort(order);
}

/** The window's check-ins and its strip, with a cell's state from `match`. */
function windowOf(checkIns: readonly CheckIn[], today: Day, match: (c: CheckIn) => number): Window & { inWindow: CheckIn[]; matched: CheckIn[] } {
	const days = lastWeeks(today);
	const grouped = byDay(checkIns);
	const inWindow = days.flatMap((day) => grouped.get(day) ?? []);
	const strip: StripCell[] = days.map((day) => {
		const those = grouped.get(day);
		if (!those?.length) return { day, state: 'blank' };
		const level = Math.max(0, ...those.map(match));
		return level > 0 ? { day, state: 'with', level } : { day, state: 'without' };
	});
	return {
		total: inWindow.length,
		ofDays: strip.filter((cell) => cell.state !== 'blank').length,
		strip,
		inWindow,
		matched: inWindow.filter((c) => match(c) > 0),
	};
}

/** The exact words a note used for something, and how many check-ins used them. */
function phrasesFor(checkIns: readonly CheckIn[], kind: 'feeling' | 'area', name: string): Phrase[] {
	const texts: string[] = [];
	for (const c of checkIns) {
		if (!c.note) continue;
		const seen = new Set<string>();
		for (const f of c.found) {
			if (f.kind !== kind || f.name !== name || f.state === 'removed') continue;
			for (const span of f.spans) seen.add(c.note.slice(span.start, span.end).toLowerCase());
		}
		texts.push(...seen);
	}
	return count(texts).map(({ name, n }) => ({ text: name, times: n }));
}

const daysWith = (checkIns: readonly CheckIn[]) => new Set(checkIns.map((c) => byDay([c]).keys().next().value)).size;

export interface FeelingStats extends Window {
	name: string;
	/** Check-ins that named it, and on how many days. */
	n: number;
	days: number;
	/** Check-ins at a little, clearly, strongly. */
	levels: [number, number, number];
	areas: Counted[];
	phrases: Phrase[];
	others: Counted[];
	checkIns: CheckIn[];
}

export function feelingStats(checkIns: readonly CheckIn[], name: string, today: Day): FeelingStats {
	const level = (c: CheckIn) => feelingsOf(c).find((l) => l.name === name)?.level ?? 0;
	const w = windowOf(checkIns, today, level);
	const levels: [number, number, number] = [0, 0, 0];
	for (const c of w.matched) {
		const i = (Math.min(3, Math.max(1, Math.round(level(c)))) - 1) as 0 | 1 | 2;
		levels[i] += 1;
	}
	return {
		name,
		total: w.total,
		ofDays: w.ofDays,
		strip: w.strip,
		n: w.matched.length,
		days: daysWith(w.matched),
		levels,
		areas: count(w.matched.flatMap(areasOf)),
		phrases: phrasesFor(w.matched, 'feeling', name),
		others: count(w.matched.flatMap((c) => feelingsOf(c).map((l) => l.name).filter((other) => other !== name)), lexicon),
		checkIns: w.matched,
	};
}

export interface AreaStats extends Window {
	name: string;
	n: number;
	days: number;
	feelings: Counted[];
	phrases: Phrase[];
	/** Newest first. */
	latest: CheckIn[];
}

export function areaStats(checkIns: readonly CheckIn[], name: string, today: Day): AreaStats {
	const w = windowOf(checkIns, today, (c) => (hasArea(c, name) ? 1 : 0));
	return {
		name,
		total: w.total,
		ofDays: w.ofDays,
		strip: w.strip,
		n: w.matched.length,
		days: daysWith(w.matched),
		feelings: count(w.matched.flatMap((c) => feelingsOf(c).map((l) => l.name)), lexicon),
		phrases: phrasesFor(w.matched, 'area', name),
		latest: [...w.matched].reverse(),
	};
}

export interface PairStats extends Window {
	feeling: string;
	area: string;
	n: number;
	days: number;
	/** Newest first. */
	checkIns: CheckIn[];
}

export function pairStats(checkIns: readonly CheckIn[], feeling: string, area: string, today: Day): PairStats {
	const w = windowOf(checkIns, today, (c) => (hasFeeling(c, feeling) && hasArea(c, area) ? 1 : 0));
	return { feeling, area, total: w.total, ofDays: w.ofDays, strip: w.strip, n: w.matched.length, days: daysWith(w.matched), checkIns: [...w.matched].reverse() };
}

/** Every feeling and area named in the window, for the pages' pickers. */
export function namesIn(checkIns: readonly CheckIn[], today: Day): { feelings: string[]; areas: string[] } {
	const days = new Set(lastWeeks(today));
	const recent = checkIns.filter((c) => days.has(byDay([c]).keys().next().value!));
	return {
		feelings: count(recent.flatMap((c) => feelingsOf(c).map((l) => l.name)), lexicon).map((c) => c.name),
		areas: count(recent.flatMap(areasOf)).map((c) => c.name),
	};
}

export { areasOf, feelingsOf };

/** One day of the year view: a slice per check-in, in the order logged, each its face's color (null: no face). */
export interface YearDay {
	day: Day;
	faces: Array<{ v: number; a: number } | null>;
}

export interface YearMonth {
	/** 'YYYY-MM'. */
	month: string;
	days: YearDay[];
}

/** The twelve months ending with `today`'s, oldest first, every day in each. */
export function yearMonths(checkIns: readonly CheckIn[], today: Day): YearMonth[] {
	const grouped = byDay(checkIns);
	const [y, m] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];
	return Array.from({ length: 12 }, (_, i) => {
		const index = y * 12 + (m - 1) - 11 + i;
		const year = Math.floor(index / 12);
		const month = (index % 12) + 1;
		const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
		const key = `${year}-${String(month).padStart(2, '0')}`;
		return {
			month: key,
			days: Array.from({ length }, (_, d) => {
				const day = `${key}-${String(d + 1).padStart(2, '0')}`;
				return { day, faces: (grouped.get(day) ?? []).map((c) => c.rating?.face ?? null) };
			}),
		};
	});
}

/** A month's counts: check-ins, on how many of its days, and the words named, alphabetical. */
export function monthStats(checkIns: readonly CheckIn[], month: string): { n: number; days: number; ofDays: number; words: Counted[] } {
	const inMonth = checkIns.filter((c) => byDay([c]).keys().next().value!.startsWith(month));
	const [y, m] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
	return {
		n: inMonth.length,
		days: daysWith(inMonth),
		ofDays: new Date(Date.UTC(y, m, 0)).getUTCDate(),
		words: count(inMonth.flatMap((c) => feelingsOf(c).map((l) => l.name)), lexicon),
	};
}

export interface Edge {
	feeling: string;
	area: string;
	/** Check-ins with both. */
	n: number;
}

/** Feelings and areas logged in the same check-in over six weeks: the edges view. Alphabetical. */
export function edges(checkIns: readonly CheckIn[], today: Day): { feelings: string[]; areas: string[]; edges: Edge[]; checkInsWith: Map<string, number> } {
	const days = new Set(lastWeeks(today));
	const recent = checkIns.filter((c) => days.has(byDay([c]).keys().next().value!));
	const n = new Map<string, number>();
	for (const c of recent) for (const f of new Set(feelingsOf(c).map((l) => l.name))) for (const a of new Set(areasOf(c))) n.set(`${f}\u0000${a}`, (n.get(`${f}\u0000${a}`) ?? 0) + 1);
	const list = [...n].map(([key, count]) => {
		const [feeling, area] = key.split('\u0000') as [string, string];
		return { feeling, area, n: count };
	});
	const feelings = inLexiconOrder(new Set(list.map((e) => e.feeling)));
	const areas = [...new Set(list.map((e) => e.area))].sort();
	// How many check-ins named each feeling in the window: the default view shows the most named.
	const checkInsWith = new Map<string, number>();
	for (const c of recent) for (const f of new Set(feelingsOf(c).map((l) => l.name))) checkInsWith.set(f, (checkInsWith.get(f) ?? 0) + 1);
	return { feelings, areas, edges: list.sort((a, b) => feelings.indexOf(a.feeling) - feelings.indexOf(b.feeling) || a.area.localeCompare(b.area)), checkInsWith };
}

/**
 * The edges figure's layout (board Edges: "curved and thin"): up to `limit` feelings, the most
 * named in the window, kept in the lexicon's order; only the areas joined to them, ordered by the
 * weighted mean row of their feelings (weight: check-ins together), ties alphabetical, so lines
 * cross less. Pure.
 */
export function edgeLayout(data: { feelings: string[]; edges: Edge[]; checkInsWith: Map<string, number> }, limit: number | null): { feelings: string[]; areas: string[]; edges: Edge[] } {
	const top = limit === null ? data.feelings : [...data.feelings].sort((a, b) => (data.checkInsWith.get(b) ?? 0) - (data.checkInsWith.get(a) ?? 0) || LEXICON.indexOf(a) - LEXICON.indexOf(b)).slice(0, limit);
	const feelings = data.feelings.filter((f) => top.includes(f));
	const shown = data.edges.filter((e) => feelings.includes(e.feeling));
	const weight = new Map<string, { sum: number; n: number }>();
	for (const e of shown) {
		const w = weight.get(e.area) ?? { sum: 0, n: 0 };
		weight.set(e.area, { sum: w.sum + feelings.indexOf(e.feeling) * e.n, n: w.n + e.n });
	}
	const mean = (area: string) => weight.get(area)!.sum / weight.get(area)!.n;
	const areas = [...weight.keys()].sort((a, b) => mean(a) - mean(b) || a.localeCompare(b));
	return { feelings, areas, edges: shown };
}

/** One cell of the word calendar: the strongest level that day (1 for an area), or 0; `dim` when only check-ins the filter dims had it. */
export interface WeekCell {
	day: Day;
	level: number;
	dim: boolean;
	future: boolean;
}

export interface WeekRow {
	name: string;
	kind: 'feeling' | 'area';
	/** Two weeks of cells, Monday first. */
	weeks: [WeekCell[], WeekCell[]];
	/** Days in each week with it (undimmed). */
	days: [number, number];
}

/**
 * The word calendar (board Calendar): the two weeks ending with `lastWeek`'s, a row per feeling (in
 * `order`, the lexicon's reading order) then per area, and a check-ins row, always shown, as the
 * denominator. With `area`, check-ins without that area are dimmed.
 */
export function weeksTable(
	checkIns: readonly CheckIn[],
	lastWeek: Day,
	today: Day,
	order: readonly string[],
	area: string | null = null,
): { weeks: [Day[], Day[]]; rows: WeekRow[]; checkIns: { weeks: [number[], number[]]; days: [number, number] } } {
	const first = weekStart(addDays(lastWeek, -7));
	const weeks: [Day[], Day[]] = [weekOf(first), weekOf(addDays(first, 7))];
	const grouped = byDay(checkIns);
	const inRange = weeks.flat().flatMap((d) => grouped.get(d) ?? []);
	const lit = (c: CheckIn) => !area || areasOf(c).includes(area);

	const rowFor = (name: string, kind: 'feeling' | 'area', level: (c: CheckIn) => number): WeekRow => {
		const cellsOf = (days: Day[]) =>
			days.map((day) => {
				const those = grouped.get(day) ?? [];
				const on = Math.max(0, ...those.filter(lit).map(level));
				const off = Math.max(0, ...those.filter((c) => !lit(c)).map(level));
				return { day, level: on || off, dim: !on && off > 0, future: day > today };
			});
		const w: [WeekCell[], WeekCell[]] = [cellsOf(weeks[0]), cellsOf(weeks[1])];
		return { name, kind, weeks: w, days: [w[0].filter((c) => c.level && !c.dim).length, w[1].filter((c) => c.level && !c.dim).length] };
	};

	const feelingNames = new Set<string>(inRange.flatMap((c) => feelingsOf(c).map((l) => l.name)));
	const areaNames = [...new Set(inRange.flatMap(areasOf))].sort();
	const rows = [
		...order.filter((n) => feelingNames.has(n)).map((n) => rowFor(n, 'feeling', (c) => feelingsOf(c).find((l) => l.name === n)?.level ?? 0)),
		...areaNames.map((n) => rowFor(n, 'area', (c) => (areasOf(c).includes(n) ? 1 : 0))),
	];
	const perDay = (days: Day[]) => days.map((d) => (grouped.get(d) ?? []).length);
	const counts: [number[], number[]] = [perDay(weeks[0]), perDay(weeks[1])];
	return { weeks, rows, checkIns: { weeks: counts, days: [counts[0].filter(Boolean).length, counts[1].filter(Boolean).length] } };
}

/**
 * A day in a month's calendar: the feeling words named that day, check-in by check-in in logged
 * order, each word its own slice; null for a check-in that named none (colour means a feeling
 * word, as on the chips and the Weeks dots, not the face's place on the pad).
 */
export interface MonthDay {
	day: Day;
	words: Array<string | null>;
	future: boolean;
}

/**
 * A month as a calendar, Monday first (board WeeksMonth): weeks of seven, with null before the 1st
 * and after the last day. Each day keeps its feeling words in the order logged.
 */
export function monthGrid(checkIns: readonly CheckIn[], month: string, today: Day): Array<Array<MonthDay | null>> {
	const grouped = byDay(checkIns);
	const [y, m] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
	const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
	const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday = 0
	const cells: Array<MonthDay | null> = Array.from({ length: lead }, () => null);
	for (let d = 1; d <= length; d++) {
		const day = `${month}-${String(d).padStart(2, '0')}`;
		const sorted = [...(grouped.get(day) ?? [])].sort((a, b) => a.at - b.at);
		const words = sorted.flatMap((c) => {
			const named = feelingsOf(c).map((l) => l.name);
			return named.length ? named : [null];
		});
		cells.push({ day, words, future: day > today });
	}
	while (cells.length % 7) cells.push(null);
	return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** The feelings named in the most check-ins that month, up to `n`; ties in the lexicon's order. */
export function topFeelings(checkIns: readonly CheckIn[], month: string, n = 3): string[] {
	const inMonth = checkIns.filter((c) => byDay([c]).keys().next().value!.startsWith(month));
	return count(inMonth.flatMap((c) => [...new Set(feelingsOf(c).map((l) => l.name))]))
		.sort((a, b) => b.n - a.n || lexicon(a, b))
		.slice(0, n)
		.map((c) => c.name);
}

/** The months ('YYYY-MM') with a check-in, newest first. */
export function monthsWithCheckIns(checkIns: readonly CheckIn[]): string[] {
	return [...new Set([...byDay(checkIns).keys()].map((d) => d.slice(0, 7)))].sort().reverse();
}
