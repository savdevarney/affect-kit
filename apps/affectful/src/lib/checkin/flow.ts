/**
 * The check-in, as plain data: step 1 (the face and words), step 2 (the note, then what was heard),
 * and the check-in to save. Pure, like an NgRx reducer: an event in, a new state out, the old one
 * untouched. The page holds the state in a rune and draws it; nothing here touches the DOM or storage.
 *
 * The boards: SeqRate (step 1), SeqOneScreen (step 2), SeqNoteInvite and SeqTextOnly ("Just a
 * note"), SeqHeard (editing the collection). The feelings are the rating's own words: editing one
 * here changes the rating, and affect-kit/text hears the new one (`raterClosed`).
 */
import { createRating, type EmotionLabel, type Rating } from 'affect-kit/core';
import {
	createHeard,
	dismissalsAtSave,
	heardReducer,
	type HeardState,
	type SuppressedPair,
} from 'affect-kit/text';
import { AREA_LIST_VERSION, JEV_LIST_VERSION, jevAdditions, suggestAreas } from '#lib/areas/areas.ts';
import type { JevNoteRead } from '#lib/areas/jev-client.ts';
import type { ModelRead, Thresholds } from '#lib/areas/hybrid.ts';
import { mayReadBack } from '#lib/safety/help-level.ts';
import type { CheckIn } from '#lib/storage/types.ts';

export type Phase = 'rate' | 'write' | 'heard';

export interface CheckinState {
	phase: Phase;
	/** 'rated' came through step 1; 'note' is "Just a note", which can still add a rating. */
	path: 'rated' | 'note';
	/** The feelings: from step 1 or the "Add how you feel" sheet, edited in step 2. */
	rating: Rating | null;
	/** The note as she's typing it. */
	draft: string;
	/** What the note was read for, at the last Done. */
	heard: HeardState;
	/** Whether the last Done read the note (false before the first Done). */
	read: boolean;
	/** The last edit, to undo, with what the toast says. */
	undo: { message: Toast; before: Pick<CheckinState, 'rating' | 'heard'> } | null;
	startedAt: number;
	/**
	 * Set by Done when the read added nothing new to the collection (or help was raised): the page
	 * saves at once, so a note that turns up nothing is one tap, not Done then Save (board S10).
	 */
	saveNow: boolean;
}

/** What the undo toast says; strings.ts has the words. */
export type Toast =
	| { kind: 'removed'; name: string }
	| { kind: 'removedLastWord' }
	| { kind: 'tookOff'; name: string };

export type CheckinEvent =
	/** Next on step 1, with the rater's rating. */
	| { type: 'next'; rating: Rating }
	/** "Just a note ›" on step 1: the face goes, whatever it was. */
	| { type: 'justANote' }
	| { type: 'type'; text: string }
	/** Done under the note: the crisis check first, then the read-back if it may show. */
	| { type: 'done'; suggest: boolean; suppressed: readonly SuppressedPair[]; model?: ModelRead | null; thresholds?: Thresholds | null }
	/** "Tap to edit" on the quote. */
	| { type: 'edit' }
	/** A tap on a chosen feeling: 1 → 2 → 3 → 1. */
	| { type: 'stronger'; name: string }
	/** ✕ on a feeling. The last one takes the face with it. */
	| { type: 'removeFeeling'; name: string }
	/** ✕ on an area. */
	| { type: 'takeOff'; name: string }
	/** A tap on an offered area (an unchecked Labs suggestion): it's kept, and saved. */
	| { type: 'keepOffer'; name: string }
	/** An area from the full list. */
	| { type: 'addArea'; name: string }
	/** The "Add how you feel" sheet closed with a rating. */
	| { type: 'rated'; rating: Rating }
	| { type: 'undo' }
	| { type: 'dismissToast' }
	/**
	 * Jev's read arrived (Read with Jev, Labs): its areas join after the ones already here, never
	 * reordering them. Ignored unless the heard moment is up and the read-back may show.
	 */
	| { type: 'jevRead'; read: JevNoteRead; suppressed: readonly SuppressedPair[]; unchecked?: boolean };

/**
 * A saved check-in, opened to edit: step 2 after Done, everything as saved. The moment it's about
 * (`at`) doesn't move. Done re-reads an edited note by the reread rules, and the crisis check runs
 * again on it.
 */
export function editCheckin(checkIn: CheckIn): CheckinState {
	const text = checkIn.note ?? '';
	return {
		phase: 'heard',
		path: checkIn.rating ? 'rated' : 'note',
		rating: checkIn.rating,
		draft: text,
		heard: {
			text,
			found: checkIn.found,
			offersBeforeRater: false,
			// Words were chosen: no new feeling offers on a re-read.
			raterClosed: (checkIn.rating?.labels.length ?? 0) > 0,
			withdrawn: false,
		},
		read: true,
		undo: null,
		startedAt: checkIn.at,
		saveNow: false,
	};
}

export function createCheckin(now = Date.now()): CheckinState {
	return { phase: 'rate', path: 'rated', rating: null, draft: '', heard: createHeard(), read: false, undo: null, startedAt: now, saveNow: false };
}

const withLabels = (rating: Rating, labels: EmotionLabel[]): Rating | null =>
	// The face goes with the last word (SeqHeard): a face alone isn't a rating here.
	labels.length === 0 ? null : createRating({ face: rating.face, labels, timestamp: rating.timestamp });

/** Hear a changed rating: its words are the feelings in the collection. */
const hearRating = (heard: HeardState, rating: Rating | null): HeardState =>
	heardReducer(heard, { type: 'raterClosed', rating: rating ?? createRating({ face: null, labels: [] }) });

export function checkinReducer(state: CheckinState, event: CheckinEvent): CheckinState {
	switch (event.type) {
		case 'next':
			return { ...state, phase: 'write', path: 'rated', rating: event.rating, heard: createHeard({ text: state.draft, rating: event.rating }) };

		case 'justANote':
			return { ...state, phase: 'write', path: 'note', rating: null, heard: createHeard({ text: state.draft }) };

		case 'type':
			return { ...state, draft: event.text };

		case 'done': {
			const text = state.draft;
			let heard = state.heard;
			if (!mayReadBack(text, state.rating)) {
				// Help comes first: nothing from the note shows, for the rest of the check-in.
				heard = heardReducer({ ...heard, text }, { type: 'withdraw' });
			} else {
				const result = event.suggest
					? suggestAreas(text, { suppressed: event.suppressed, model: event.model, thresholds: event.thresholds })
					: { shown: [], suppressed: [], skipped: [] };
				heard = heardReducer(heard, { type: state.read ? 'reread' : 'read', text, result, listVersion: AREA_LIST_VERSION });
			}
			// Done saves unless the read put in an area that wasn't in the collection before.
			const before = new Set(collection(state).areas.map((a) => a.name));
			const added = heard.found.some((f) => f.kind === 'area' && f.source === 'note' && f.state !== 'removed' && !before.has(f.name));
			return { ...state, phase: 'heard', heard, read: true, undo: null, saveNow: heard.withdrawn || !added };
		}

		case 'jevRead': {
			if (state.phase !== 'heard' || state.heard.withdrawn || !mayReadBack(state.heard.text, state.rating)) return state;
			const shown = state.heard.found.filter((f) => f.kind === 'area' && f.state !== 'removed');
			const present = new Set(state.heard.found.filter((f) => f.kind === 'area').map((f) => f.name));
			const added = jevAdditions(state.heard.text, event.read, present, { suppressed: event.suppressed, shownAreas: shown.length, unchecked: event.unchecked });
			if (added.length === 0) return state;
			// The same entry affect-kit's reader makes for an area from the note, labelled as Jev's.
			const entries = added.map((c) => ({
				kind: 'area' as const,
				name: c.name,
				level: null,
				source: 'note' as const,
				// Checked areas arrive kept, like the hybrid's; unchecked Labs extras arrive offered, kept only
				// when tapped: untapped, they're never saved or counted.
				state: c.checked ? ('kept' as const) : ('offered' as const),
				spans: c.phrases.flatMap((p) => p.spans),
				matchedPhrase: c.phrases[0]?.phrase ?? '',
				listVersion: JEV_LIST_VERSION,
				// An unchecked Labs extra says so on the record, so later grading can keep it apart.
				...(c.checked ? {} : { checked: false }),
			}));
			return { ...state, heard: { ...state.heard, found: [...state.heard.found, ...entries] }, saveNow: false };
		}

		case 'edit':
			return { ...state, phase: 'write', undo: null, saveNow: false };

		case 'stronger': {
			if (!state.rating) return state;
			const labels = state.rating.labels.map((l) => (l.name === event.name ? { ...l, level: l.level >= 3 ? 1 : l.level + 1 } : l));
			const rating = withLabels(state.rating, labels);
			return { ...state, rating, heard: hearRating(state.heard, rating) };
		}

		case 'removeFeeling': {
			if (!state.rating) return state;
			const labels = state.rating.labels.filter((l) => l.name !== event.name);
			const rating = withLabels(state.rating, labels);
			const message: Toast = labels.length === 0 && state.rating.face ? { kind: 'removedLastWord' } : { kind: 'removed', name: event.name };
			return { ...state, rating, heard: hearRating(state.heard, rating), undo: { message, before: { rating: state.rating, heard: state.heard } } };
		}

		case 'takeOff':
			return {
				...state,
				heard: heardReducer(state.heard, { type: 'remove', kind: 'area', name: event.name }),
				undo: { message: { kind: 'tookOff', name: event.name }, before: { rating: state.rating, heard: state.heard } },
			};

		case 'keepOffer':
			return { ...state, heard: heardReducer(state.heard, { type: 'keep', kind: 'area', name: event.name }) };

		case 'addArea':
			return { ...state, heard: heardReducer(state.heard, { type: 'add', kind: 'area', name: event.name }) };

		case 'rated':
			return { ...state, rating: event.rating, heard: hearRating(state.heard, event.rating) };

		case 'undo':
			return state.undo ? { ...state, ...state.undo.before, undo: null } : state;

		case 'dismissToast':
			return { ...state, undo: null };
	}
}

/** The chips to show in the collection: chosen feelings, then areas that aren't taken off. */
export function collection(state: CheckinState) {
	const feelings = state.rating?.labels ?? [];
	const areas = state.heard.found.filter((f) => f.kind === 'area' && f.state !== 'removed');
	return { feelings, areas };
}

/** Whether there's anything to save: a rating, or a note. */
export function canSave(state: CheckinState): boolean {
	return state.rating !== null || state.draft.trim() !== '';
}

/** The check-in to save, and the dismissals to record. The note is kept exactly as written. */
export function toCheckIn(
	state: CheckinState,
	opts: { id: string; now: number; timeZone: string; edited?: CheckIn },
): { checkIn: CheckIn; dismissals: SuppressedPair[] } {
	const note = state.draft.trim() === '' ? null : state.draft;
	// Done may not have run (Save straight from writing): read the final note's spans either way.
	const heard = state.read ? state.heard : createHeard({ text: state.draft, rating: state.rating });
	return {
		checkIn: {
			id: opts.id,
			at: state.startedAt,
			timeZone: opts.edited?.timeZone ?? opts.timeZone,
			rating: state.rating,
			note,
			// Which reader found each area from the note, for its sheet: Jev's carry its list version.
			found: heard.found
				.filter((f) => f.state !== 'offered')
				.map((f) => (f.source === 'note' && f.kind === 'area' ? { ...f, reader: f.listVersion === JEV_LIST_VERSION ? ('jev' as const) : ('device' as const) } : f)),
			updatedAt: opts.now,
			...(opts.edited ? { editedAt: opts.now } : {}),
		},
		// An edit counts only what it took off: what the first save took off was counted then.
		dismissals: dismissalsAtSave(heard).filter(
			(pair) => !opts.edited?.found.some((f) => f.kind === pair.kind && f.name === pair.name && f.state === 'removed'),
		),
	};
}
