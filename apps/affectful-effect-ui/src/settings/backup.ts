// Export and import (the Svelte lib/storage/backup.ts): the person's whole store as one JSON file
// they keep. It's the only way data leaves the device, and only when they ask.
//
// An import is untrusted input (a file from anywhere), so a Schema checks its shape before anything
// is written: the same rules as the Svelte app's Zod schema, field by field. A file with extra
// fields still imports, without them, as Zod's objects did.
import { Effect, Exit, Schema } from 'effect';

import type { CheckIn, Settings } from '../domain.ts';

export const BACKUP_FORMAT = 1;

const Count = Schema.Number.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0));
const Level = Schema.Literals([1, 2, 3]);
const Span = Schema.Struct({ start: Count, end: Count });

const Found = Schema.Struct({
	kind: Schema.Literals(['feeling', 'area']),
	name: Schema.NonEmptyString,
	level: Schema.NullOr(Level),
	source: Schema.Literals(['rater', 'note', 'picker', 'learn']),
	state: Schema.Literals(['chosen', 'offered', 'kept', 'removed']),
	spans: Schema.Array(Span),
	matchedPhrase: Schema.NullOr(Schema.String),
	listVersion: Schema.NullOr(Schema.String),
	foundInNote: Schema.optional(Schema.Struct({ matchedPhrase: Schema.String, listVersion: Schema.String })),
	reader: Schema.optional(Schema.Literals(['device', 'jev'])),
	checked: Schema.optional(Schema.Boolean),
});

const Unit = Schema.Number.check(Schema.isBetween({ minimum: -1, maximum: 1 }));
const VA = Schema.Struct({ v: Unit, a: Unit });
const VAD = Schema.Struct({ v: Unit, a: Unit, d: Schema.Number });

const Rating = Schema.Struct({
	timestamp: Schema.Number,
	face: Schema.NullOr(VA),
	labels: Schema.Array(Schema.Struct({ name: Schema.NonEmptyString, level: Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 3 })), vad: Schema.optional(VAD) })),
	composite: Schema.NullOr(VAD),
});

const BackupCheckIn = Schema.Struct({
	id: Schema.NonEmptyString,
	at: Schema.Number,
	timeZone: Schema.NonEmptyString,
	rating: Schema.NullOr(Rating),
	note: Schema.NullOr(Schema.String),
	found: Schema.Array(Found),
	updatedAt: Schema.Number,
	editedAt: Schema.optional(Schema.Number),
});

// A dismissal's key is affect-kit/text's: JSON of [kind, name, phrase]. Anything else would break
// the "Not suggested" list, so the import refuses it.
const isDismissalKey = (key: string) => {
	try {
		const parsed: unknown = JSON.parse(key);
		return Array.isArray(parsed) && parsed.length === 3 && parsed.every((part) => typeof part === 'string') && (parsed[0] === 'feeling' || parsed[0] === 'area');
	} catch {
		return false;
	}
};
// Checked on the whole settings, not as the Record's key Schema: a Record quietly drops a key that
// fails its key Schema, where Zod (and this import) refuses the file.
const BackupSettings = Schema.Struct({
	suggest: Schema.Boolean,
	jev: Schema.optional(Schema.Boolean),
	jevUnchecked: Schema.optional(Schema.Boolean),
	dismissals: Schema.Record(Schema.String, Count),
}).check(Schema.makeFilter((settings) => Object.keys(settings.dismissals).every(isDismissalKey)));

export const Backup = Schema.Struct({
	app: Schema.Literal('affectful'),
	format: Schema.Literal(BACKUP_FORMAT),
	exportedAt: Schema.Number,
	checkIns: Schema.Array(BackupCheckIn),
	settings: BackupSettings,
});
export type Backup = typeof Backup.Type;

/** Just enough to tell a file from another app, or from a newer Affectful, from a broken one. */
const Head = Schema.Struct({ app: Schema.Literal('affectful'), format: Schema.Number });

export const RejectedReason = Schema.Literals(['not-json', 'not-affectful', 'newer-format', 'invalid']);
export type RejectedReason = typeof RejectedReason.Type;

export class BackupRejected extends Schema.TaggedError<BackupRejected>()('BackupRejected', { reason: RejectedReason }) {}

/** A backup file's text, checked: why it was refused, in the words Settings uses for each reason. */
export const parseBackup = (text: string): Effect.Effect<Backup, BackupRejected> =>
	Effect.gen(function* () {
		const json = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Unknown))(text).pipe(Effect.mapError(() => new BackupRejected({ reason: 'not-json' })));
		const head = Schema.decodeUnknownExit(Head)(json);
		if (Exit.isFailure(head)) return yield* new BackupRejected({ reason: 'not-affectful' });
		if (head.value.format > BACKUP_FORMAT) return yield* new BackupRejected({ reason: 'newer-format' });
		return yield* Schema.decodeUnknownEffect(Backup)(json).pipe(Effect.mapError(() => new BackupRejected({ reason: 'invalid' })));
	});

/** The file Export writes: what's on the device, as it is. */
export const backupOf = (checkIns: ReadonlyArray<CheckIn>, settings: Settings, now: number) => ({ app: 'affectful', format: BACKUP_FORMAT, exportedAt: now, checkIns, settings }) as const;

/** The file name a backup downloads as: affectful-2026-10-24.json, in the person's own day. */
export const backupFileName = (now: number) => `affectful-${new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)}.json`;

/**
 * What an import does with one incoming check-in, given the copy already here (if any): add it,
 * replace the copy here with a newer one, or leave it. A merge, never a wipe.
 */
export const mergeOne = (incoming: Pick<CheckIn, 'updatedAt'>, here: Pick<CheckIn, 'updatedAt'> | null): 'added' | 'updated' | 'unchanged' =>
	here === null ? 'added' : incoming.updatedAt > here.updatedAt ? 'updated' : 'unchanged';
