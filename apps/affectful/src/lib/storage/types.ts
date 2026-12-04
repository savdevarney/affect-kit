import type { Rating } from 'affect-kit/core';
import type { Found } from 'affect-kit/text';

/** A found area or feeling, and for one from the note, which reader found it (the why-sheet says). */
export type CheckInFound = Found & {
	reader?: 'device' | 'jev';
	/** false: an unchecked Labs suggestion (below the shared bar), kept apart for later grading. */
	checked?: boolean;
};

/**
 * One check-in, as kept on the device. A "Just a note" check-in has no rating; a rating with no
 * note has `note: null`. Nothing here is derived: what the person chose and wrote, and what they
 * kept or removed of what the note found.
 */
export interface CheckIn {
	/** crypto.randomUUID(), so an import can merge without clashes. */
	id: string;
	/** When it was made, ms since epoch. */
	at: number;
	/** The time zone it was made in, so a day stays the day it was for the person, even after travel. */
	timeZone: string;
	rating: Rating | null;
	note: string | null;
	/** Areas and feelings, with where they came from and what the person did with them. */
	found: CheckInFound[];
	/** Last change, ms since epoch: an import keeps the newer copy of the same id. */
	updatedAt: number;
	/** When it was last edited after saving, if ever: the entry page says "Edited". */
	editedAt?: number;
}

/** Settings › Check-in. */
export interface Settings {
	/** Whether the note suggests areas at all. */
	suggest: boolean;
	/** Read with Jev (Labs): the note is sent once after Done to be read by Jev, never kept. Off by default. */
	jev?: boolean;
	/** Also suggest what isn't checked yet (Labs, under Read with Jev). Off by default. */
	jevUnchecked?: boolean;
	/** Dismissals per suppressed pair (affect-kit/text's DismissalLog): the "Not suggested" list. */
	dismissals: Record<string, number>;
}

export const DEFAULT_SETTINGS: Settings = { suggest: true, jev: false, jevUnchecked: false, dismissals: {} };
