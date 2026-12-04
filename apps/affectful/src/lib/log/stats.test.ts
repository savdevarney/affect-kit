import { createRating } from 'affect-kit/core';
import type { Found } from 'affect-kit/text';
import { describe, expect, it } from 'vitest';
import type { CheckIn } from '#lib/storage/types.ts';
import { addDays, byDay, dayIn, lastWeeks, weekOf, weekday } from './days';
import { areaStats, edgeLayout, edges, feelingStats, monthGrid, monthStats, monthsWithCheckIns, namesIn, pairStats, topFeelings, weeksTable, yearMonths } from './stats';

const LA = 'America/Los_Angeles';
const at = (day: string, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00-07:00`);
let id = 0;

function checkIn(day: string, opts: { words?: Array<[string, 1 | 2 | 3]>; areas?: string[]; note?: string; hour?: number } = {}): CheckIn {
	const note = opts.note ?? null;
	const found: Found[] = (opts.areas ?? []).map((name) => {
		const start = note ? note.toLowerCase().indexOf(name) : -1;
		return {
			kind: 'area', name, level: null, source: 'note', state: 'kept', matchedPhrase: name, listVersion: 'v',
			spans: start >= 0 ? [{ start, end: start + name.length }] : [],
		};
	});
	return {
		id: String(id++),
		at: at(day, opts.hour),
		timeZone: LA,
		rating: opts.words ? createRating({ face: { v: 0, a: 0 }, labels: opts.words.map(([name, level]) => ({ name, level })) as never }) : null,
		note,
		found,
		updatedAt: 0,
	};
}

describe('days', () => {
	it('weeks start on Monday', () => {
		expect(weekday('2026-10-26')).toBe(0); // a Monday
		expect(weekOf('2026-10-24')).toEqual(['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25']);
	});

	it('six whole weeks end with this week', () => {
		const days = lastWeeks('2026-10-24');
		expect(days).toHaveLength(42);
		expect(days[0]).toBe('2026-09-14');
		expect(days.at(-1)).toBe('2026-10-25');
	});

	it('a check-in keeps the day it was made, in its own time zone', () => {
		const lateInLA = Date.parse('2026-10-24T23:30:00-07:00');
		expect(dayIn(lateInLA, LA)).toBe('2026-10-24');
		expect(dayIn(lateInLA, 'Europe/London')).toBe('2026-10-25');
		expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
	});

	it('groups check-ins by day, in time order', () => {
		const grouped = byDay([checkIn('2026-10-24', { hour: 15 }), checkIn('2026-10-24', { hour: 9 }), checkIn('2026-10-23')]);
		expect([...grouped.keys()].sort()).toEqual(['2026-10-23', '2026-10-24']);
		expect(grouped.get('2026-10-24')!.map((c) => new Date(c.at).getUTCHours())).toEqual([16, 22]);
	});
});

describe('feelingStats', () => {
	const today = '2026-10-24';
	const all = [
		checkIn('2026-10-20', { words: [['tired', 1], ['calm', 2]], areas: ['sleep'], note: 'Bad sleep again' }),
		checkIn('2026-10-20', { words: [['tired', 3]], areas: ['work'] }),
		checkIn('2026-10-22', { words: [['calm', 1]] }),
		checkIn('2026-10-24', { words: [['tired', 2]], areas: ['sleep'], note: 'no sleep' }),
		checkIn('2026-08-01', { words: [['tired', 3]] }), // outside the six weeks
	];
	const s = feelingStats(all, 'tired', today);

	it('counts check-ins and days beside their totals', () => {
		expect([s.n, s.total, s.days, s.ofDays]).toEqual([3, 4, 2, 3]);
		expect(s.levels).toEqual([1, 1, 1]);
	});

	it('draws a strip with the strongest level each day', () => {
		const cell = (day: string) => s.strip.find((c) => c.day === day);
		expect(cell('2026-10-20')).toEqual({ day: '2026-10-20', state: 'with', level: 3 });
		expect(cell('2026-10-22')).toEqual({ day: '2026-10-22', state: 'without' });
		expect(cell('2026-10-21')).toEqual({ day: '2026-10-21', state: 'blank' });
	});

	it('lists areas, her phrases and other feelings in alphabetical order, never ranked', () => {
		expect(s.areas).toEqual([{ name: 'sleep', n: 2 }, { name: 'work', n: 1 }]);
		expect(s.others).toEqual([{ name: 'calm', n: 1 }]);
	});
});

describe('areaStats and pairStats', () => {
	const today = '2026-10-24';
	const all = [
		checkIn('2026-10-20', { words: [['tired', 1]], areas: ['sleep'], note: 'Bad sleep again' }),
		checkIn('2026-10-21', { words: [['calm', 1]], areas: ['sleep'], note: 'Sleep was fine' }),
		checkIn('2026-10-24', { words: [['tired', 2]], areas: ['sleep'], note: 'no sleep' }),
	];

	it('counts an area, its feelings and her own words for it', () => {
		const s = areaStats(all, 'sleep', today);
		expect([s.n, s.total, s.days, s.ofDays]).toEqual([3, 3, 3, 3]);
		expect(s.feelings).toEqual([{ name: 'calm', n: 1 }, { name: 'tired', n: 2 }]);
		expect(s.phrases).toEqual([{ text: 'sleep', times: 3 }]);
		expect(s.latest[0]!.note).toBe('no sleep');
	});

	it('counts a feeling and an area in the same check-in', () => {
		const s = pairStats(all, 'tired', 'sleep', today);
		expect([s.n, s.total, s.days]).toEqual([2, 3, 2]);
		expect(s.checkIns.map((c) => c.note)).toEqual(['no sleep', 'Bad sleep again']);
	});

	it('names what was logged in the window', () => {
		expect(namesIn(all, today)).toEqual({ feelings: ['calm', 'tired'], areas: ['sleep'] });
	});
});

describe('the year and the edges', () => {
	const today = '2026-10-24';
	const all = [
		checkIn('2026-10-20', { words: [['tired', 1]], areas: ['sleep', 'work'] }),
		checkIn('2026-10-20', { areas: ['weather'], hour: 15 }),
		checkIn('2026-10-21', { words: [['tired', 2], ['calm', 1]], areas: ['sleep'] }),
		checkIn('2025-11-03', { words: [['calm', 1]] }),
	];

	it('lays out twelve months, oldest first, with a slice per check-in in order', () => {
		const months = yearMonths(all, today);
		expect(months.map((m) => m.month)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']);
		expect(months[0]!.days).toHaveLength(30);
		const oct20 = months.at(-1)!.days[19]!;
		expect(oct20.faces).toEqual([{ v: 0, a: 0 }, null]);
	});

	it('counts a month beside its days', () => {
		expect(monthStats(all, '2026-10')).toEqual({ n: 3, days: 2, ofDays: 31, words: [{ name: 'calm', n: 1 }, { name: 'tired', n: 2 }] });
	});

	it('joins each feeling to each area logged in the same check-in', () => {
		expect(edges(all, today)).toMatchObject({
			feelings: ['calm', 'tired'],
			areas: ['sleep', 'work'],
			edges: [
				{ feeling: 'calm', area: 'sleep', n: 1 },
				{ feeling: 'tired', area: 'sleep', n: 2 },
				{ feeling: 'tired', area: 'work', n: 1 },
			],
		});
	});
});

describe('weeksTable', () => {
	const all = [
		checkIn('2026-10-13', { words: [['tired', 2]], areas: ['sleep'] }),
		checkIn('2026-10-20', { words: [['tired', 1], ['calm', 3]], areas: ['work'] }),
		checkIn('2026-10-21', { words: [['tired', 3]] }),
	];
	const t = weeksTable(all, '2026-10-24', '2026-10-24', ['calm', 'tired']);

	it('covers two weeks, Monday first', () => {
		expect(t.weeks[0][0]).toBe('2026-10-12');
		expect(t.weeks[1][6]).toBe('2026-10-25');
	});

	it('has feelings in reading order, then areas, with days per week', () => {
		expect(t.rows.map((r) => [r.name, r.kind, r.days])).toEqual([
			['calm', 'feeling', [0, 1]],
			['tired', 'feeling', [1, 2]],
			['sleep', 'area', [1, 0]],
			['work', 'area', [0, 1]],
		]);
		expect(t.checkIns.days).toEqual([1, 2]);
		expect(t.rows[0]!.weeks[1][6]!.future).toBe(true);
	});

	it('dims check-ins without the filter area', () => {
		const tired = weeksTable(all, '2026-10-24', '2026-10-24', ['calm', 'tired'], 'work').rows.find((r) => r.name === 'tired')!;
		expect(tired.weeks[1][1]).toMatchObject({ day: '2026-10-20', level: 1, dim: false });
		expect(tired.weeks[1][2]).toMatchObject({ day: '2026-10-21', level: 3, dim: true });
		expect(tired.days).toEqual([0, 1]);
	});
});

describe('the month view', () => {
	const list = [
		checkIn('2026-10-01', { words: [['joy', 2]], hour: 9 }),
		checkIn('2026-10-01', { words: [['tired', 1]], hour: 21 }),
		checkIn('2026-10-15', { words: [['tired', 2], ['joy', 1]] }),
		checkIn('2026-09-20', { words: [['calm', 1]] }),
	];

	it('lays a month out Monday first, each day with its faces in the order logged', () => {
		const weeks = monthGrid(list, '2026-10', '2026-10-25');
		// October 2026 starts on a Thursday: three blanks first.
		expect(weeks[0]!.slice(0, 4).map((d) => d?.day ?? null)).toEqual([null, null, null, '2026-10-01']);
		expect(weeks.every((w) => w.length === 7)).toBe(true);
		// Two check-ins on the 1st: joy, then tired, in the order logged.
		expect(weeks[0]![3]!.words).toEqual(['joy', 'tired']);
		const days = weeks.flat().filter(Boolean);
		expect(days).toHaveLength(31);
		expect(days.find((d) => d!.day === '2026-10-26')!.future).toBe(true);
	});

	it('names the feelings in the most check-ins (both twice here, so in the lexicon order)', () => {
		expect(topFeelings(list, '2026-10')).toHaveLength(2);
		expect(new Set(topFeelings(list, '2026-10'))).toEqual(new Set(['joy', 'tired']));
		expect(topFeelings(list, '2026-11')).toEqual([]);
	});

	it('lists the months with a check-in, newest first', () => {
		expect(monthsWithCheckIns(list)).toEqual(['2026-10', '2026-09']);
	});
});

describe('the edges layout', () => {
	const data = {
		feelings: ['joy', 'calm', 'tired'],
		edges: [
			{ feeling: 'joy', area: 'friends', n: 3 },
			{ feeling: 'calm', area: 'weather', n: 1 },
			{ feeling: 'tired', area: 'work', n: 2 },
			{ feeling: 'tired', area: 'friends', n: 1 },
		],
		checkInsWith: new Map([['joy', 3], ['calm', 1], ['tired', 3]]),
	};

	it('keeps the most-named feelings, in the lexicon order, and only their areas', () => {
		const l = edgeLayout(data, 2);
		expect(l.feelings).toEqual(['joy', 'tired']);
		expect(l.areas).not.toContain('weather');
		expect(l.edges.every((e) => e.feeling !== 'calm')).toBe(true);
	});

	it('orders areas by the weighted mean row of their feelings, so lines cross less', () => {
		const l = edgeLayout(data, null);
		// friends: joy (row 0) x3, tired (row 2) x1 -> 0.5; weather: calm (1) -> 1; work: tired (2) -> 2
		expect(l.areas).toEqual(['friends', 'weather', 'work']);
	});
});
