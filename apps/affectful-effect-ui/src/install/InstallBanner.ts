// "Add Affectful to your home screen" (the Svelte InstallBanner): only in a phone's browser tab,
// never once installed, because on iPhone the home screen is what keeps the log. ✕ hides it for 14
// days. On Android, Install opens the browser's own prompt. The browser lives behind InstallPrompt;
// this component only decides what to show.
import { Effect, Layer, Schema, Stream } from 'effect';
import { Command, Component, Subscription, UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { strings } from '../domain.ts';
import { InstallOutcome, InstallPrompt, InstallState, Platform } from './InstallPrompt.ts';
import './InstallBanner.css';

const s = strings.install;

export const InstallBannerMessage = UiSchema.TaggedEnum({
	GotInstallState: { show: Schema.Boolean, platform: Platform },
	BecamePromptable: {},
	Installed: {},
	ClickedClose: {},
	ClickedInstall: {},
	FinishedInstall: { outcome: InstallOutcome },
});

// Each reads or changes the browser through the service, so a test answers them with a stand-in.
export class ReadInstallState extends Command.Service<ReadInstallState>()('affectful/ReadInstallState', { args: {}, success: InstallState }) {
	static readonly layer = this.toLayer(InstallPrompt.use((prompt) => Effect.succeed(() => prompt.state)));
}
export class HideInstallBanner extends Command.Service<HideInstallBanner>()('affectful/HideInstallBanner', { args: {}, success: Schema.Void }) {
	static readonly layer = this.toLayer(InstallPrompt.use((prompt) => Effect.succeed(() => prompt.hide)));
}
export class PromptInstall extends Command.Service<PromptInstall>()('affectful/PromptInstall', { args: {}, success: InstallOutcome }) {
	static readonly layer = this.toLayer(InstallPrompt.use((prompt) => Effect.succeed(() => prompt.install)));
}

export const InstallBannerNoDeps = Html.component({
	name: 'InstallBanner',
	props: Schema.Struct({}),
	model: Schema.Struct({ show: Schema.Boolean, platform: Platform, canInstall: Schema.Boolean }),
	message: InstallBannerMessage,
}).make({
	// Hidden until the browser has been asked, so a prerendered page never shows it.
	init: ($) => $.set({ show: false, platform: 'iphone', canInstall: false }).run(ReadInstallState.make({}).pipe(Command.map((state) => InstallBannerMessage.GotInstallState(state)))),
	update: {
		GotInstallState: ($, { show, platform }) => $.evolve({ show, platform }),
		BecamePromptable: ($) => $.evolve({ canInstall: true }),
		Installed: ($) => $.evolve({ show: false }),
		ClickedClose: ($) => $.evolve({ show: false }).run(HideInstallBanner.make({}).pipe(Command.asNoop)),
		ClickedInstall: ($) => $.run(PromptInstall.make({}).pipe(Command.map((outcome) => InstallBannerMessage.FinishedInstall({ outcome })))),
		// The browser hands out its prompt once, so after any answer the button goes.
		FinishedInstall: ($, { outcome }) => $.evolve({ canInstall: false, show: (show) => show && outcome !== 'accepted' }),
	},
	subscriptions: ({ model }) => [
		model.show &&
			Subscription.make(
				'install-events',
				InstallPrompt.use((prompt) => Effect.succeed(prompt.events)).pipe(
					Stream.unwrap,
					Stream.map((event) => (event === 'promptable' ? InstallBannerMessage.BecamePromptable() : InstallBannerMessage.Installed())),
				),
			),
	],
	// The root is always there (a component's root can't be empty); the banner is its only child.
	view: (h, { show, platform, canInstall }) =>
		h.div.class('install-slot').children(
			show &&
			h.aside
			.class('install-banner')
			.attr('aria-labelledby', 'install-title')
			.children(
				h.div.class('text').children(h.p.id('install-title').class('title').children(s.title), h.p.children(platform === 'android' ? s.android : s.iphone)),
				platform === 'android' && canInstall && h.button.class('install').attr('type', 'button').on('click', InstallBannerMessage.ClickedInstall()).children(s.button),
				h.button
					.class('install-close')
					.attr('type', 'button')
					.attr('aria-label', s.close)
					.on('click', InstallBannerMessage.ClickedClose())
					.children('✕'),
			),
		),
});

export const InstallBanner = InstallBannerNoDeps.pipe(Component.provide(Layer.mergeAll(ReadInstallState.layer, HideInstallBanner.layer, PromptInstall.layer)));
