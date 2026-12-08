// The Settings page's side effects, as Commands: read what the page shows, save a switch, export,
// import and delete everything. Each reaches the device only through a service, so a Story answers
// them with plain values.
import { Clock, Effect, Schema } from 'effect';
import { Command, UiSchema } from 'effect/ui';
import { HtmlFiles } from 'effect/ui/html';

import { CheckIns, CheckInsTag } from '../CheckIns.ts';
import { Jev } from '../checkin/Jev.ts';
import { DEFAULT_SETTINGS, SettingsSchema, type CheckIn } from '../domain.ts';
import { KeepStorage } from '../KeepStorage.ts';
import { AppSettings } from '../Settings.ts';
import { backupFileName, backupOf, mergeOne, parseBackup, RejectedReason } from './backup.ts';

export const SettingsPageData = Schema.Struct({ settings: SettingsSchema, jevAvailable: Schema.Boolean, kept: Schema.Boolean });

/** The settings (the defaults if unreadable), whether this build has Jev, and whether the browser keeps storage. */
export class ReadSettingsPage extends Command.Service<ReadSettingsPage>()('affectful/ReadSettingsPage', { args: {}, success: SettingsPageData }) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const settings = yield* AppSettings;
			const jev = yield* Jev;
			const keep = yield* KeepStorage;
			return () => Effect.all({ settings: settings.read.pipe(Effect.orElseSucceed(() => DEFAULT_SETTINGS)), jevAvailable: jev.available, kept: keep.isKept });
		}),
	);
}

/** Saves the settings as each switch changes. The page already shows the change, as Svelte's did. */
export class SaveSettings extends Command.Service<SaveSettings>()('affectful/SaveSettings', { args: { settings: SettingsSchema }, success: Schema.Void }) {
	static readonly layer = this.toLayer(AppSettings.use((settings) => Effect.succeed(({ settings: next }: { settings: typeof SettingsSchema.Type }) => settings.save(next).pipe(Effect.ignore))));
}

/**
 * Downloads everything as one file. The browser never says whether it was saved, so nothing reports
 * back. Exporting is the one way data leaves the device, and only when she asks.
 */
export class ExportBackup extends Command.Service<ExportBackup>()('affectful/ExportBackup', { args: {}, success: Schema.Void }) {
	static readonly layer = this.toLayer(
		Effect.gen(function* () {
			const checkIns = yield* CheckIns;
			const settings = yield* AppSettings;
			return () =>
				Effect.gen(function* () {
					const now = yield* Clock.currentTimeMillis;
					const all = yield* checkIns.all.pipe(Effect.orElseSucceed((): ReadonlyArray<CheckIn> => []));
					const saved = yield* settings.read.pipe(Effect.orElseSucceed(() => DEFAULT_SETTINGS));
					const json = JSON.stringify(backupOf(all, saved, now), null, '\t');
					yield* HtmlFiles.download(new File([json], backupFileName(now), { type: 'application/json' }));
				}).pipe(Effect.ignore);
		}),
	);
}

export const ImportResult = UiSchema.TaggedEnum({
	Imported: { added: Schema.Number, updated: Schema.Number },
	Rejected: { reason: RejectedReason },
	/** The file was fine but the device couldn't take it. The Svelte page said nothing either. */
	Failed: {},
});
export type ImportResult = typeof ImportResult.Type;

/**
 * Reads a chosen file, checks it, and merges it in: a check-in that isn't here is added, one that is
 * keeps whichever copy changed last. Settings stay as they are. Every check-in query refetches.
 */
export class ImportBackup extends Command.Service<ImportBackup>()('affectful/ImportBackup', {
	args: { file: Schema.instanceOf(File) },
	success: ImportResult,
	invalidates: () => [CheckInsTag],
}) {
	static readonly layer = this.toLayer(
		CheckIns.use((checkIns) =>
			Effect.succeed(({ file }: { file: File }) =>
				Effect.gen(function* () {
					const text = yield* HtmlFiles.readAsText(file).pipe(Effect.orElseSucceed(() => ''));
					const backup = yield* parseBackup(text);
					let added = 0;
					let updated = 0;
					for (const incoming of backup.checkIns as ReadonlyArray<CheckIn>) {
						const outcome = mergeOne(incoming, yield* checkIns.get(incoming.id));
						if (outcome === 'unchanged') continue;
						if (outcome === 'added') added++;
						else updated++;
						yield* checkIns.put(incoming);
					}
					return ImportResult.Imported({ added, updated });
				}).pipe(
					Effect.catchTag('BackupRejected', ({ reason }) => Effect.succeed(ImportResult.Rejected({ reason }))),
					Effect.orElseSucceed(() => ImportResult.Failed()),
				),
			),
		),
	);
}

/** Deletes every check-in and setting on this device. True when it's done. */
export class DeleteEverything extends Command.Service<DeleteEverything>()('affectful/DeleteEverything', {
	args: {},
	success: Schema.Boolean,
	invalidates: () => [CheckInsTag],
}) {
	static readonly layer = this.toLayer(CheckIns.use((checkIns) => Effect.succeed(() => checkIns.clear.pipe(Effect.as(true), Effect.orElseSucceed(() => false)))));
}
