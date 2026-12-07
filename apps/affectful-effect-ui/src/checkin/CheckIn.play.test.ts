import { assert, layer } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { Component, Router } from 'effect/ui';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { CheckIns } from '../CheckIns.ts';
import { DEFAULT_SETTINGS, strings, type Settings } from '../domain.ts';
import { KeepStorage } from '../KeepStorage.ts';
import { AppRoute } from '../routes.ts';
import { AppSettings } from '../Settings.ts';
import { CheckInNoDeps } from './CheckIn.ts';
import { checkInCommands } from './commands.ts';
import { Jev } from './Jev.ts';
import { NoteModel } from './NoteModel.ts';

// The check-in's real Commands over a device in memory: no model downloaded, no Jev, and settings
// and check-ins a test can read back. What a save writes is checked where it lands.
const s = strings.checkin;
const settingsWritten: Array<Settings> = [];
const asked: Array<true> = [];
const device = Layer.mergeAll(
	CheckIns.layerMemory(),
	AppSettings.layerMemory(DEFAULT_SETTINGS, settingsWritten),
	NoteModel.layerNone(),
	Jev.layerUnavailable,
	KeepStorage.layerMemory(asked),
	Router.memory({ routes: AppRoute, url: '/checkin' }),
);
const CheckIn = CheckInNoDeps.pipe(Component.provide(checkInCommands));
const route = AppRoute.CheckIn({ params: {}, search: {} });
const button = (name: string) => HtmlLocator.role('button', { name });
const note = HtmlLocator.role('textbox', { name: s.step2.promptNoFeeling });

layer(device.pipe(Layer.provideMerge(TestHost.layer())), { buildPerTest: true })('the check-in, on a device', (it) => {
	it.effect('a note with nothing new saves on Done, exactly as written, and asks to keep the data', () =>
		Effect.gen(function* () {
			const play = yield* HtmlPlay.make(CheckIn, { route, theme: 'light' });
			yield* play.click(button(s.step1.justANote));
			yield* play.type(note, 'Long day.  ');
			yield* play.click(button(s.step2.done));
			const saved = yield* (yield* CheckIns).all;
			assert.strictEqual(saved.length, 1);
			assert.strictEqual(saved[0]?.note, 'Long day.  ');
			assert.isNull(saved[0]?.rating);
			assert.isAbove(asked.length, 0);
		}),
	);

	it.effect('an area taken off is counted for "Not suggested" when the check-in saves', () =>
		Effect.gen(function* () {
			settingsWritten.length = 0;
			const play = yield* HtmlPlay.make(CheckIn, { route, theme: 'light' });
			yield* play.click(button(s.step1.justANote));
			yield* play.type(note, 'Slept terribly, the storm kept me up all night.');
			yield* play.click(button(s.step2.done));
			// The note found something new: the heard moment, not a save.
			assert.strictEqual((yield* (yield* CheckIns).all).length, 0);
			yield* play.click(button(s.collection.takeOff('sleep')));
			yield* play.click(button(s.step2.save));
			const [saved] = yield* (yield* CheckIns).all;
			assert.deepInclude(saved?.found.find((f) => f.name === 'sleep'), { state: 'removed' });
			assert.strictEqual(settingsWritten.length, 1);
			assert.isAbove(Object.keys(settingsWritten[0]?.dismissals ?? {}).length, 0);
		}),
	);
});
