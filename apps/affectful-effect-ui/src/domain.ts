// The Svelte app's own domain modules, reused as they are: one source of truth for what a check-in
// is, which day it falls on, and what the safety check raises. Only the Schemas are new.
import type { Rating } from 'affect-kit/core';
import { Schema } from 'effect';
import type { CheckinState } from '../../affectful/src/lib/checkin/flow';
import type { JevNoteRead } from '../../affectful/src/lib/areas/jev-client';
import type { ModelRead, Thresholds } from '../../affectful/src/lib/areas/hybrid';
import type { CheckIn, CheckInFound, Settings } from '../../affectful/src/lib/storage/types';

export { addDays, byDay, dayIn, dayOf, weekOf, weekStart, type Day } from '../../affectful/src/lib/log/days';
export { areaStats, areasOf, edgeLayout, edges, feelingStats, namesIn, pairStats, type Counted, type Edge, type Phrase, type StripCell, monthGrid, monthsWithCheckIns, topFeelings, weeksTable, type MonthDay, type WeekCell, type WeekRow } from '../../affectful/src/lib/log/stats';
export { AREAS, areaLabel, HYBRID_AREAS, JEV_LIST_VERSION, JEV_UNCHECKED, jevMayAdd } from '../../affectful/src/lib/areas/areas';
export type { ModelRead, Thresholds } from '../../affectful/src/lib/areas/hybrid';
export type { JevNoteRead } from '../../affectful/src/lib/areas/jev-client';
export { JEV_LATE_MS, JEV_WAIT_MS } from '../../affectful/src/lib/areas/jev-client';
export { checkinReducer, collection, canSave, createCheckin, editCheckin, toCheckIn, type CheckinEvent, type CheckinState } from '../../affectful/src/lib/checkin/flow';
export { quoteSegments } from '../../affectful/src/lib/checkin/quote';
export { linkProminent, mayReadBack, noteFollowUp, type NoteFollowUp } from '../../affectful/src/lib/safety/help-level';
export { has988, type HelpRegion } from '../../affectful/src/lib/safety/help-region';
export { IndexedDbEntryStore } from '../../affectful/src/lib/storage/store';
export { HELP_URLS, strings } from '../../affectful/src/lib/strings';
export { DEFAULT_SETTINGS } from '../../affectful/src/lib/storage/types';
export type { CheckIn, CheckInFound, Rating, Settings };

// The types come from affect-kit and the Svelte app, so these Schemas declare them with a guard
// rather than restating every field: enough to keep a stray value out of a message or the Model.
const isObject = (u: unknown): u is Record<string, unknown> => typeof u === 'object' && u !== null;
export const RatingSchema = Schema.declare<Rating>((u): u is Rating => isObject(u) && Array.isArray(u['labels']) && typeof u['timestamp'] === 'number');
export const CheckInSchema = Schema.declare<CheckIn>(
	(u): u is CheckIn => isObject(u) && typeof u['id'] === 'string' && typeof u['at'] === 'number' && Array.isArray(u['found']),
);

export const SettingsSchema = Schema.declare<Settings>((u): u is Settings => isObject(u) && typeof u['suggest'] === 'boolean' && isObject(u['dismissals']));
export const CheckinStateSchema = Schema.declare<CheckinState>(
	(u): u is CheckinState => isObject(u) && typeof u['phase'] === 'string' && typeof u['draft'] === 'string' && isObject(u['heard']) && typeof u['startedAt'] === 'number',
);
export const ModelReadSchema = Schema.declare<ModelRead>((u): u is ModelRead => isObject(u) && Array.isArray(u['probs']));
export const ThresholdsSchema = Schema.declare<Thresholds>((u): u is Thresholds => isObject(u) && isObject(u['areas']));
export const JevNoteReadSchema = Schema.declare<JevNoteRead>((u): u is JevNoteRead => isObject(u) && Array.isArray(u['probs']) && Array.isArray(u['clause']));

/** The spike's own database. The real app's is `affectful`; this one never opens it. */
export const SPIKE_DB_NAME = 'affectful-effect-ui-spike';

// The bench's 50 notes and the model's version, as the Svelte bench has them.
export { BENCH_NOTES } from '../../affectful/src/routes/bench/notes';
export { MODEL_VERSION } from '../../affectful/src/lib/areas/model-version';
