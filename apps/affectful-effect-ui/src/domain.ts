// The Svelte app's own domain modules, reused as they are: one source of truth for what a check-in
// is, which day it falls on, and what the safety check raises. Only the Schemas are new.
import type { Rating } from 'affect-kit/core';
import { Schema } from 'effect';
import type { CheckIn } from '../../affectful/src/lib/storage/types';

export { addDays, byDay, dayIn, weekOf, type Day } from '../../affectful/src/lib/log/days';
export { areasOf } from '../../affectful/src/lib/log/stats';
export { areaLabel } from '../../affectful/src/lib/areas/areas';
export { noteFollowUp } from '../../affectful/src/lib/safety/help-level';
export { IndexedDbEntryStore } from '../../affectful/src/lib/storage/store';
export { HELP_URLS, strings } from '../../affectful/src/lib/strings';
export type { CheckIn, Rating };

// The types come from affect-kit and the Svelte app, so these Schemas declare them with a guard
// rather than restating every field: enough to keep a stray value out of a message or the Model.
const isObject = (u: unknown): u is Record<string, unknown> => typeof u === 'object' && u !== null;
export const RatingSchema = Schema.declare<Rating>((u): u is Rating => isObject(u) && Array.isArray(u['labels']) && typeof u['timestamp'] === 'number');
export const CheckInSchema = Schema.declare<CheckIn>(
	(u): u is CheckIn => isObject(u) && typeof u['id'] === 'string' && typeof u['at'] === 'number' && Array.isArray(u['found']),
);

/** The spike's own database. The real app's is `affectful`; this one never opens it. */
export const SPIKE_DB_NAME = 'affectful-effect-ui-spike';
