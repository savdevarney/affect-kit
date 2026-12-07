/**
 * The device's settings (Settings › Check-in): whether the note suggests areas, Read with Jev, and the
 * "Not suggested" dismissals. Kept in the same IndexedDB database as the check-ins, read and written
 * only through this service, with typed errors.
 */
import { Context, Effect, Layer, Schema } from 'effect';

import { DEFAULT_SETTINGS, IndexedDbEntryStore, type Settings } from './domain.ts';

export class SettingsLoadError extends Schema.TaggedError<SettingsLoadError>()('SettingsLoadError', { reason: Schema.String }) {}
export class SettingsSaveError extends Schema.TaggedError<SettingsSaveError>()('SettingsSaveError', { reason: Schema.String }) {}

const reasonOf = (cause: unknown) => (cause instanceof Error ? cause.message : 'unknown');

export class AppSettings extends Context.Service<
	AppSettings,
	{
		readonly read: Effect.Effect<Settings, SettingsLoadError>;
		save(settings: Settings): Effect.Effect<void, SettingsSaveError>;
	}
>()('affectful/AppSettings') {
	/** The device's IndexedDB, opened on first use (never in a prerender). */
	static readonly layerIndexedDb = (name: string) =>
		Layer.sync(AppSettings, () => {
			let store: IndexedDbEntryStore | undefined;
			const open = () => (store ??= new IndexedDbEntryStore(name));
			return AppSettings.of({
				read: Effect.tryPromise({ try: () => open().settings(), catch: (cause) => new SettingsLoadError({ reason: reasonOf(cause) }) }),
				save: (settings) => Effect.tryPromise({ try: () => open().saveSettings(settings), catch: (cause) => new SettingsSaveError({ reason: reasonOf(cause) }) }),
			});
		});

	/** In memory, for tests. `saved` lets a test read back what was written. */
	static readonly layerMemory = (seed: Settings = DEFAULT_SETTINGS, saved: Array<Settings> = []) =>
		Layer.sync(AppSettings, () => {
			let current = seed;
			return AppSettings.of({
				read: Effect.sync(() => current),
				save: (settings) =>
					Effect.sync(() => {
						current = settings;
						saved.push(settings);
					}),
			});
		});
}
