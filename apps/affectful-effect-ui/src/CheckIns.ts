/**
 * Every read and write of check-ins goes through this service, like an Angular service behind an
 * injection token: the component never names IndexedDB, and a test swaps in the in-memory Layer.
 * The Svelte app's IndexedDbEntryStore does the work; this wraps its Promises once, here, with
 * typed errors, so nothing above it handles a raw Promise.
 */
import { Context, Effect, Layer, Schema } from 'effect';
import { Query } from 'effect/ui';

import { IndexedDbEntryStore, type CheckIn } from './domain.ts';

export class CheckInsLoadError extends Schema.TaggedError<CheckInsLoadError>()('CheckInsLoadError', { reason: Schema.String }) {}
export class CheckInDeleteError extends Schema.TaggedError<CheckInDeleteError>()('CheckInDeleteError', { reason: Schema.String }) {}
export class DeviceClearError extends Schema.TaggedError<DeviceClearError>()('DeviceClearError', { reason: Schema.String }) {}
export class CheckInSaveError extends Schema.TaggedError<CheckInSaveError>()('CheckInSaveError', { reason: Schema.String }) {}

/** Every query of check-ins carries this tag; a Command that writes one invalidates it, and they refetch. */
export const CheckInsTag = Query.Tag('checkIns');

const reasonOf = (cause: unknown) => (cause instanceof Error ? cause.message : 'unknown');

export class CheckIns extends Context.Service<
	CheckIns,
	{
		/** Every check-in on this device, oldest first. */
		readonly all: Effect.Effect<ReadonlyArray<CheckIn>, CheckInsLoadError>;
		/** One check-in, or null when this device has none with that id. */
		get(id: string): Effect.Effect<CheckIn | null, CheckInsLoadError>;
		put(checkIn: CheckIn): Effect.Effect<void, CheckInSaveError>;
		delete(id: string): Effect.Effect<void, CheckInDeleteError>;
		/** Deletes everything on this device: every check-in and the settings, as the Svelte store's clear did. */
		readonly clear: Effect.Effect<void, DeviceClearError>;
	}
>()('affectful/CheckIns') {
	/**
	 * The device's IndexedDB, under the given database name. The database opens on first use, not
	 * when the Layer is built, so a prerender on the server (which has no IndexedDB) never opens it.
	 */
	static readonly layerIndexedDb = (name: string) =>
		Layer.sync(CheckIns, () => {
			let store: IndexedDbEntryStore | undefined;
			const open = () => (store ??= new IndexedDbEntryStore(name));
			return CheckIns.of({
				all: Effect.tryPromise({ try: () => open().all(), catch: (cause) => new CheckInsLoadError({ reason: reasonOf(cause) }) }),
				get: (id) => Effect.tryPromise({ try: async () => (await open().get(id)) ?? null, catch: (cause) => new CheckInsLoadError({ reason: reasonOf(cause) }) }),
				put: (checkIn) => Effect.tryPromise({ try: () => open().put(checkIn), catch: (cause) => new CheckInSaveError({ reason: reasonOf(cause) }) }),
				delete: (id) => Effect.tryPromise({ try: () => open().delete(id), catch: (cause) => new CheckInDeleteError({ reason: reasonOf(cause) }) }),
				clear: Effect.tryPromise({ try: () => open().clear(), catch: (cause) => new DeviceClearError({ reason: reasonOf(cause) }) }),
			});
		});

	/** In memory, for tests. `failSaves` gives a test a failed save without a broken database. */
	static readonly layerMemory = (seed: ReadonlyArray<CheckIn> = [], options: { failSaves?: boolean } = {}) =>
		Layer.sync(CheckIns, () => {
			const saved = new Map(seed.map((c) => [c.id, c]));
			return CheckIns.of({
				all: Effect.sync(() => [...saved.values()].sort((a, b) => a.at - b.at)),
				get: (id) => Effect.sync(() => saved.get(id) ?? null),
				put: (checkIn) =>
					Effect.suspend(() => {
						if (options.failSaves) return Effect.fail(new CheckInSaveError({ reason: 'disk full' }));
						saved.set(checkIn.id, checkIn);
						return Effect.void;
					}),
				delete: (id) => Effect.sync(() => void saved.delete(id)),
				clear: Effect.sync(() => saved.clear()),
			});
		});
}
