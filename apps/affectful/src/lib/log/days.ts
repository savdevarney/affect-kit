/**
 * Days, the way a person lived them: a check-in belongs to the day it was in the time zone where it
 * was made, so travel never moves an entry to another day. Days are 'YYYY-MM-DD' strings, weeks
 * start on Monday, and every function here is pure.
 */
import type { CheckIn } from '#lib/storage/types.ts';

export type Day = string;

const DAY_FORMAT = new Map<string, Intl.DateTimeFormat>();

/** The day an instant falls on, in a time zone ('YYYY-MM-DD'; en-CA writes dates that way). */
export function dayIn(at: number, timeZone?: string): Day {
	const key = timeZone ?? '';
	let format = DAY_FORMAT.get(key);
	if (!format) {
		format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
		DAY_FORMAT.set(key, format);
	}
	return format.format(at);
}

export const dayOf = (checkIn: Pick<CheckIn, 'at' | 'timeZone'>): Day => dayIn(checkIn.at, checkIn.timeZone);

// Day arithmetic in UTC, where every day is 24 hours.
const toUtc = (day: Day) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
const fromUtc = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);

export const addDays = (day: Day, n: number): Day => fromUtc(toUtc(day) + n * 86_400_000);

/** 0 for Monday through 6 for Sunday. */
export const weekday = (day: Day) => (new Date(toUtc(day)).getUTCDay() + 6) % 7;

/** The Monday of a day's week. */
export const weekStart = (day: Day): Day => addDays(day, -weekday(day));

/** A day's week, Monday to Sunday. */
export const weekOf = (day: Day): Day[] => Array.from({ length: 7 }, (_, i) => addDays(weekStart(day), i));

/** The last `weeks` whole weeks ending with `day`'s week, Monday first: the strips' 6 × 7 grid. */
export function lastWeeks(day: Day, weeks = 6): Day[] {
	const first = addDays(weekStart(day), -7 * (weeks - 1));
	return Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
}

/** Check-ins grouped by their own day, each day's in time order. */
export function byDay(checkIns: readonly CheckIn[]): Map<Day, CheckIn[]> {
	const days = new Map<Day, CheckIn[]>();
	for (const c of [...checkIns].sort((a, b) => a.at - b.at)) {
		const day = dayOf(c);
		days.set(day, [...(days.get(day) ?? []), c]);
	}
	return days;
}
