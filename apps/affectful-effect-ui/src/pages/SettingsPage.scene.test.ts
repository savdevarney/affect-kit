import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { DEFAULT_SETTINGS, strings, type Settings } from '../domain.ts';
import { ImportBackup, ReadSettingsPage } from '../settings/commands.ts';
import { SettingsPageNoDeps as SettingsPage } from './SettingsPage.ts';

// Settings as she sees it: which switches show, the "Not suggested" list, what Your data says.
const c = strings.settingsCheckin;
const s = strings.settings;
const page = (settings: Settings, jevAvailable = true, kept = false) =>
	HtmlScene.make(SettingsPage, {}).pipe(Effect.map((scene) => scene.resolve(ReadSettingsPage, { settings, jevAvailable, kept })));

describe('settings', () => {
	it.effect('Read with Jev shows only where the build has it; its second switch only while it is on', () =>
		Effect.gen(function* () {
			(yield* page(DEFAULT_SETTINGS, false)).expect(HtmlLocator.role('switch', { name: c.jev })).toBeAbsent();
			(yield* page(DEFAULT_SETTINGS))
				.expect(HtmlLocator.role('switch', { name: c.jev }))
				.toExist()
				.expect(HtmlLocator.role('switch', { name: c.jevUnchecked }))
				.toBeAbsent()
				.expect(Locator.text(s.dataLine))
				.toExist();
			(yield* page({ ...DEFAULT_SETTINGS, jev: true }))
				.expect(HtmlLocator.role('switch', { name: c.jevUnchecked }))
				.toExist()
				.expect(Locator.text(s.dataLineJev))
				.toExist();
		}),
	);

	it.effect('with suggestions off, the Jev switches are disabled', () =>
		Effect.gen(function* () {
			(yield* page({ ...DEFAULT_SETTINGS, suggest: false, jev: true }))
				.expect(HtmlLocator.role('switch', { name: c.jev }))
				.toHaveAttribute('disabled', '')
				.expect(Locator.text(s.dataLine))
				.toExist();
		}),
	);

	it.effect('a pair dismissed enough times is listed, with Suggest again', () =>
		Effect.gen(function* () {
			(yield* page({ ...DEFAULT_SETTINGS, dismissals: { '["area","sleep","slept"]': 3 } }))
				.expect(Locator.text(c.pairRow('sleep', 'slept')))
				.toExist()
				.expect(HtmlLocator.role('button', { name: c.suggestAgain }))
				.toExist();
		}),
	);

	it.effect('whether the browser keeps the data', () =>
		Effect.gen(function* () {
			(yield* page(DEFAULT_SETTINGS, true, true)).expect(Locator.text(s.kept)).toExist();
			(yield* page(DEFAULT_SETTINGS, true, false)).expect(Locator.text(s.mayClear)).toExist();
		}),
	);

	it.effect('choosing a file imports it, and the status says what happened', () =>
		Effect.gen(function* () {
			const file = new File(['{}'], 'affectful.json');
			(yield* page(DEFAULT_SETTINGS))
				.change(HtmlLocator.label(s.import), { files: [file] })
				.expect(HtmlLocator.role('status'))
				.toHaveText('')
				.resolve(ImportBackup, { _tag: 'Rejected', reason: 'invalid' })
				.expect(HtmlLocator.role('status'))
				.toHaveText(s.importFailed.invalid);
		}),
	);
});
