import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Story } from 'effect/ui/testing';

import { DEFAULT_SETTINGS } from '../domain.ts';
import { DeleteEverything, ExportBackup, ImportBackup, ImportResult, ReadSettingsPage, SaveSettings } from '../settings/commands.ts';
import { SettingsPageMessage as Msg, SettingsPageNoDeps as SettingsPage } from './SettingsPage.ts';

// Settings' rules with no DOM and no device: what's saved when, and what the status line says.
const KEY = '["area","sleep","slept"]';
const loaded = Story.make(SettingsPage, {}).pipe(
	Effect.map((s) => s.resolve(ReadSettingsPage, { settings: { ...DEFAULT_SETTINGS, dismissals: { [KEY]: 3 } }, jevAvailable: true, kept: false })),
);

describe('settings', () => {
	it.effect('shows the defaults, then what the device has', () =>
		Effect.gen(function* () {
			const s = yield* Story.make(SettingsPage, {});
			s.expectExact(ReadSettingsPage);
			assert.deepStrictEqual(s.model.settings, DEFAULT_SETTINGS);
			assert.isNull(s.model.kept);
			s.resolve(ReadSettingsPage, { settings: { ...DEFAULT_SETTINGS, suggest: false }, jevAvailable: true, kept: true });
			assert.isFalse(s.model.settings.suggest);
			assert.isTrue(s.model.kept);
		}),
	);

	it.effect('each switch shows at once and is saved', () =>
		Effect.gen(function* () {
			const s = yield* loaded;
			s.send(Msg.ToggledJev({ on: true })).expectExact(SaveSettings);
			assert.isTrue(s.model.settings.jev);
			assert.deepInclude(s.pending[0]?.command.args, { settings: { ...DEFAULT_SETTINGS, dismissals: { [KEY]: 3 }, jev: true } });
			s.resolve(SaveSettings, undefined);
		}),
	);

	it.effect('"Suggest again" takes the pair off the list and saves', () =>
		Effect.gen(function* () {
			const s = yield* loaded;
			s.send(Msg.ClickedSuggestAgain({ pair: { kind: 'area', name: 'sleep', phrase: 'slept' } })).expectExact(SaveSettings);
			assert.deepStrictEqual(s.model.settings.dismissals, {});
			s.resolve(SaveSettings, undefined);
		}),
	);

	it.effect('export downloads; nothing reports back', () =>
		Effect.gen(function* () {
			const s = yield* loaded;
			s.send(Msg.ClickedExport()).expectExact(ExportBackup).resolve(ExportBackup, undefined);
			assert.strictEqual(s.model.status, '');
		}),
	);

	it.effect('an import says what it added, or why it was refused', () =>
		Effect.gen(function* () {
			const s = yield* loaded;
			const file = new File(['{}'], 'affectful.json');
			s.send(Msg.ChoseFiles({ files: [file] })).expectExact(ImportBackup);
			assert.deepStrictEqual(s.pending[0]?.command.args, { file });
			s.resolve(ImportBackup, ImportResult.Imported({ added: 2, updated: 1 }));
			assert.strictEqual(s.model.status, 'Imported. 2 added, 1 updated.');
			s.send(Msg.ChoseFiles({ files: [file] })).resolve(ImportBackup, ImportResult.Rejected({ reason: 'newer-format' }));
			assert.strictEqual(s.model.status, 'That file is from a newer Affectful. Update this one, then try again.');
		}),
	);

	it.effect('choosing nothing imports nothing', () =>
		Effect.gen(function* () {
			const s = yield* loaded;
			s.send(Msg.ChoseFiles({ files: [] })).expectExact();
		}),
	);

	it.effect('delete asks first, then deletes everything and says so', () =>
		Effect.gen(function* () {
			const s = yield* loaded;
			s.send(Msg.ClickedDelete()).expectExact();
			assert.isTrue(s.model.confirming);
			s.send(Msg.ConfirmedDelete()).expectExact(DeleteEverything);
			assert.isFalse(s.model.confirming);
			s.resolve(DeleteEverything, true);
			assert.strictEqual(s.model.status, 'Deleted.');
		}),
	);
});
