// Dates and times as the Svelte log writes them. A Day is a 'YYYY-MM-DD' string, so it's formatted
// at noon UTC in UTC: the day a person lived, never shifted by the device's time zone.
import type { CheckIn, Day } from '../domain.ts';

const at = (day: Day) => Date.parse(`${day}T12:00:00Z`);

export const formatDay = (day: Day, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(at(day));

/** "Dec 1 – Dec 7" for a week, Monday to Sunday. */
export const weekLabel = (week: ReadonlyArray<Day>) =>
	`${formatDay(week[0]!, { month: 'short', day: 'numeric' })} – ${formatDay(week[6]!, { month: 'short', day: 'numeric' })}`;

/** A check-in's time where it was made, with its date when the list spans days. */
export const entryTime = (checkIn: CheckIn, showDay: boolean) =>
	// timeStyle can't be combined with month and day, so a dated time names its parts.
	new Intl.DateTimeFormat(
		undefined,
		showDay ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: checkIn.timeZone } : { timeStyle: 'short', timeZone: checkIn.timeZone },
	).format(checkIn.at);
