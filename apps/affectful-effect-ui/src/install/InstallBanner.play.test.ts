import { describe, it } from '@effect/vitest';
import { Effect, Layer } from 'effect';
import { Component } from 'effect/ui';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { strings } from '../domain.ts';
import { InstallBannerNoDeps, HideInstallBanner, PromptInstall, ReadInstallState } from './InstallBanner.ts';
import { InstallPrompt, type InstallEvent, type InstallOutcome, type InstallState } from './InstallPrompt.ts';

// The banner on a stand-in phone: what it reports, the events it sends, and what Install answers.
const s = strings.install;
const title = Locator.text(s.title);
const installButton = HtmlLocator.role('button', { name: s.button });

const onPhone = (state: InstallState, events: ReadonlyArray<InstallEvent> = [], outcome: InstallOutcome = 'accepted') =>
	Effect.gen(function* () {
		const phone = InstallPrompt.layerMemory({ state, events, outcome });
		const Banner = InstallBannerNoDeps.pipe(Component.provide(Layer.mergeAll(ReadInstallState.layer, HideInstallBanner.layer, PromptInstall.layer).pipe(Layer.provideMerge(phone))));
		return yield* HtmlPlay.make(Banner, {});
	}).pipe(Effect.provide(TestHost.layer()));

describe('the install banner', () => {
	it.effect('stays away where it shouldn’t show: installed, a desktop, or “not now”', () =>
		Effect.gen(function* () {
			const play = yield* onPhone({ show: false, platform: 'iphone' });
			yield* play.expect(title).toBeAbsent();
		}).pipe(Effect.scoped),
	);

	it.effect('on an iPhone it says how to add it, and ✕ hides it', () =>
		Effect.gen(function* () {
			const play = yield* onPhone({ show: true, platform: 'iphone' });
			yield* play.expect(Locator.text(s.iphone)).toExist();
			yield* play.expect(installButton).toBeAbsent();
			yield* play.click(HtmlLocator.role('button', { name: s.close }));
			yield* play.expect(title).toBeAbsent();
		}).pipe(Effect.scoped),
	);

	it.effect('on Android, Install shows once the browser offers its prompt, and an accepted install hides the banner', () =>
		Effect.gen(function* () {
			const play = yield* onPhone({ show: true, platform: 'android' }, ['promptable']);
			yield* play.expect(Locator.text(s.android)).toExist();
			yield* play.click(installButton);
			yield* play.expect(title).toBeAbsent();
		}).pipe(Effect.scoped),
	);

	it.effect('a dismissed prompt keeps the banner but drops the button: the browser offers it once', () =>
		Effect.gen(function* () {
			const play = yield* onPhone({ show: true, platform: 'android' }, ['promptable'], 'dismissed');
			yield* play.click(installButton);
			yield* play.expect(title).toExist();
			yield* play.expect(installButton).toBeAbsent();
		}).pipe(Effect.scoped),
	);

	it.effect('installing from the browser’s own menu hides it too', () =>
		Effect.gen(function* () {
			const play = yield* onPhone({ show: true, platform: 'iphone' }, ['installed']);
			yield* play.expect(title).toBeAbsent();
		}).pipe(Effect.scoped),
	);
});
