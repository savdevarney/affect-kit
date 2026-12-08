// Settings (the Svelte routes/settings): Check-in's switches and the "Not suggested" list, saved as
// they change, then Your data: whether the browser keeps it, Export, Import and Delete everything
// (behind an alert dialog). Then the help link and the lexicon's credit.
//
// The settings show at once with the defaults, as Svelte's did, and fill in when the device answers.
// A chosen File isn't plain data, so it never goes in the Model: a message carries it to `update`,
// which hands it to the import Command.
import { suggestAgain, suppressedPairs } from 'affect-kit/text';
import { Layer, Schema } from 'effect';
import { Command, Component, Head, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { AlertDialog } from 'effect/ui/kit';

import { CheckIns } from '../CheckIns.ts';
import { Jev } from '../checkin/Jev.ts';
import { DEFAULT_SETTINGS, HYBRID_AREAS, SettingsSchema, SPIKE_DB_NAME, strings, type Settings } from '../domain.ts';
import { HelpLink } from '../help/HelpLink.ts';
import { KeepStorage } from '../KeepStorage.ts';
import { AppSettings } from '../Settings.ts';
import { DeleteEverything, ExportBackup, ImportBackup, ImportResult, ReadSettingsPage, SaveSettings } from '../settings/commands.ts';
import '../ui/confirm.css';
import './SettingsPage.css';

const s = strings.settings;
const c = strings.settingsCheckin;

const Pair = Schema.Struct({ kind: Schema.Literals(['feeling', 'area']), name: Schema.String, phrase: Schema.String });

export const SettingsPageMessage = UiSchema.TaggedEnum({
	GotPage: { settings: SettingsSchema, jevAvailable: Schema.Boolean, kept: Schema.Boolean },
	ToggledSuggest: { on: Schema.Boolean },
	ToggledJev: { on: Schema.Boolean },
	ToggledUnchecked: { on: Schema.Boolean },
	ClickedSuggestAgain: { pair: Pair },
	ClickedExport: {},
	ChoseFiles: { files: Schema.Array(Schema.instanceOf(File)) },
	FinishedImport: { result: ImportResult },
	ClickedDelete: {},
	RequestedCloseConfirm: {},
	ConfirmedDelete: {},
	FinishedDelete: { deleted: Schema.Boolean },
});

export const SettingsPageNoDeps = Html.component({
	name: 'SettingsPage',
	model: Schema.Struct({
		settings: SettingsSchema,
		jevAvailable: Schema.Boolean,
		// Whether the browser keeps the data: null until it answers.
		kept: Schema.NullOr(Schema.Boolean),
		status: Schema.String,
		confirming: Schema.Boolean,
	}),
	message: SettingsPageMessage,
}).make({
	init: ($) =>
		$.set({ settings: DEFAULT_SETTINGS, jevAvailable: false, kept: null, status: '', confirming: false }).run(
			ReadSettingsPage.make({}).pipe(Command.map((page) => SettingsPageMessage.GotPage(page))),
		),
	update: {
		GotPage: ($, { settings, jevAvailable, kept }) => $.evolve({ settings, jevAvailable, kept }),
		ToggledSuggest: ($, { on }) => {
			const next: Settings = { ...$.model.settings, suggest: on };
			return $.evolve({ settings: next }).run(saveSettings(next));
		},
		ToggledJev: ($, { on }) => {
			const next: Settings = { ...$.model.settings, jev: on };
			return $.evolve({ settings: next }).run(saveSettings(next));
		},
		ToggledUnchecked: ($, { on }) => {
			const next: Settings = { ...$.model.settings, jevUnchecked: on };
			return $.evolve({ settings: next }).run(saveSettings(next));
		},
		ClickedSuggestAgain: ($, { pair }) => {
			const next: Settings = { ...$.model.settings, dismissals: suggestAgain($.model.settings.dismissals, pair) };
			return $.evolve({ settings: next }).run(saveSettings(next));
		},
		ClickedExport: ($) => $.run(ExportBackup.make({}).pipe(Command.asNoop)),
		ChoseFiles: ($, { files: [file] }) =>
			file === undefined ? $ : $.run(ImportBackup.make({ file }).pipe(Command.map((result) => SettingsPageMessage.FinishedImport({ result })))),
		FinishedImport: ($, { result }) =>
			ImportResult.match(result, {
				Imported: ({ added, updated }) => $.evolve({ status: s.imported(added, updated) }),
				Rejected: ({ reason }) => $.evolve({ status: s.importFailed[reason] }),
				Failed: () => $,
			}),
		ClickedDelete: ($) => $.evolve({ confirming: true }),
		RequestedCloseConfirm: ($) => $.evolve({ confirming: false }),
		ConfirmedDelete: ($) => $.evolve({ confirming: false }).run(DeleteEverything.make({}).pipe(Command.map((deleted) => SettingsPageMessage.FinishedDelete({ deleted })))),
		FinishedDelete: ($, { deleted }) => (deleted ? $.evolve({ status: s.deleted }) : $),
	},
	head: () => [Head.title(s.title)],
	view: (h, { settings, jevAvailable, kept, status, confirming }) => {
		const notSuggested = suppressedPairs(settings.dismissals);
		const toggle = (checked: boolean, label: string, message: (on: boolean) => typeof SettingsPageMessage.Type, disabled = false) =>
			h.label.class('switch').children(
				h.input
					.attrs({ type: 'checkbox', role: 'switch' })
					.checked(checked)
					.disabled(disabled)
					.on('change', ({ checked: on }) => message(on)),
				h.span.children(label),
			);

		return h.div.class('settings-page').children(
			h.h1.children(s.title),
			h.section.attr('aria-labelledby', 'checkin').children(
				h.h2.attr('id', 'checkin').children(c.title),
				toggle(settings.suggest, c.suggest, (on) => SettingsPageMessage.ToggledSuggest({ on })),
				h.p.class('line').children(c.suggestLine),
				// Only builds that read with the note model say so.
				HYBRID_AREAS.length > 0 && h.p.class('line').children(c.modelLine),
				// Read with Jev (Labs): off by default; only where the app has a Turnstile key.
				jevAvailable && [
					toggle(settings.jev === true, c.jev, (on) => SettingsPageMessage.ToggledJev({ on }), !settings.suggest),
					h.p.class('line').children(c.jevLine),
					// Only under Read with Jev, and only while it's on.
					settings.jev === true && toggle(settings.jevUnchecked === true, c.jevUnchecked, (on) => SettingsPageMessage.ToggledUnchecked({ on }), !settings.suggest),
					settings.jev === true && h.p.class('line').children(c.jevUncheckedLine),
				],
				h.h3.children(c.notSuggested),
				h.p.class('line').children(c.notSuggestedLine),
				notSuggested.length > 0 &&
					h.ul.class('pairs').children(
						notSuggested.map((pair) =>
							h.li
								.key(pair.kind + pair.name + pair.phrase)
								.children(
									h.span.children(c.pairRow(pair.name, pair.phrase)),
									h.button.attr('type', 'button').on('click', SettingsPageMessage.ClickedSuggestAgain({ pair })).children(c.suggestAgain),
								),
						),
					),
			),
			h.section.attr('aria-labelledby', 'data').children(
				h.h2.attr('id', 'data').children(s.dataTitle),
				h.p.children(settings.jev === true && settings.suggest ? s.dataLineJev : s.dataLine),
				kept !== null && h.p.class('kept').children(kept ? [h.span.attr('aria-hidden', 'true').children('✓ '), s.kept] : s.mayClear),
				h.div.class('row').children(h.button.attr('type', 'button').on('click', SettingsPageMessage.ClickedExport()).children(s.export), h.span.children(s.exportLine)),
				h.div.class('row').children(
					// A label around a hidden file input is the Import button: the browser opens the picker.
					// The input is emptied after each choice, so choosing the same file again reports it again.
					h.label.class('button').children(
						s.import,
						h.input
							.attrs({ type: 'file', accept: 'application/json,.json' })
							.value('')
							.on('change', ({ files }) => SettingsPageMessage.ChoseFiles({ files })),
					),
					h.span.children(s.importLine),
				),
				h.div.class('row').children(h.button.attr('type', 'button').on('click', SettingsPageMessage.ClickedDelete()).children(s.delete), h.span.children(s.deleteLine)),
				h.p.attr('role', 'status').children(status),
			),
			h.footer.children(
				HelpLink(h, { key: 'help', props: {} }),
				h.p.class('credit').children(s.credit.before, h.a.attrs({ href: s.credit.href, rel: 'noopener noreferrer' }).children(s.credit.link), s.credit.after),
			),
			// An alert dialog, as Svelte's modal <dialog> was: a press outside doesn't close it, Escape
			// does, and focus starts on Keep.
			AlertDialog(h, {
				props: { open: confirming },
				onEmit: { RequestedOpen: () => undefined, RequestedClose: () => SettingsPageMessage.RequestedCloseConfirm(), Settled: () => undefined },
				view: (dialog) =>
					h.div.class('confirm-slot').children(
						dialog.portal(h.div)?.children(
							dialog.backdrop(h.div.class('confirm-backdrop')),
							dialog.viewport(h.div.class('confirm-viewport')).children(
								dialog.popup(h.div.class('confirm', 'quiet')).attr('aria-label', s.deleteConfirm).children(
									dialog.description(h.p).children(s.deleteConfirm),
									h.div.class('buttons').children(
										dialog.initialFocus(dialog.close(h.button.attr('type', 'button'))).children(s.deleteNo),
										h.button.attr('type', 'button').on('click', SettingsPageMessage.ConfirmedDelete()).children(s.deleteYes),
									),
								),
							),
						),
					),
			}),
		);
	},
});

// Shows the change at once and saves it; a failed save keeps what's shown, as Svelte's did.
const saveSettings = (settings: Settings) => SaveSettings.make({ settings }).pipe(Command.asNoop);

const device = Layer.mergeAll(CheckIns.layerIndexedDb(SPIKE_DB_NAME), AppSettings.layerIndexedDb(SPIKE_DB_NAME), Jev.layerNetwork, KeepStorage.layerBrowser);

export const SettingsPage = SettingsPageNoDeps.pipe(
	Component.provide(Layer.mergeAll(ReadSettingsPage.layer, SaveSettings.layer, ExportBackup.layer, ImportBackup.layer, DeleteEverything.layer).pipe(Layer.provide(device))),
);
