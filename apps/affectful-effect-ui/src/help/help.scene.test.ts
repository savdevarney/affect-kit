import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { strings } from '../domain.ts';
import { FollowUpEvents, FollowUpNoDeps as FollowUp } from './FollowUp.ts';
import { HelpLinkNoDeps as HelpLink, ReadHelpPlace } from './HelpLink.ts';

// Help as a person sees it, by where they are and whether the device can call. The region is the
// browser's to say, so each test answers it by hand.
const h = strings.help;
const c = strings.crisis;

describe('"Talk to someone ›"', () => {
	it.effect('opens the lines for the US, with call buttons on a phone', () =>
		Effect.gen(function* () {
			const page = yield* HtmlScene.make(HelpLink, { overNote: true });
			page
				.click(HtmlLocator.role('button', { name: h.linkLabel }))
				.resolve(ReadHelpPlace, { region: 'us', phone: true })
				.expect(HtmlLocator.role('dialog', { name: h.headline }))
				.toExist()
				.expect(HtmlLocator.role('link', { name: h.us.call }))
				.toHaveAttribute('href', 'tel:988')
				.expect(HtmlLocator.role('link', { name: h.us.text }))
				.toHaveAttribute('href', 'sms:988')
				.click(h.backToNote)
				.expect(HtmlLocator.role('dialog'))
				.toBeAbsent();
		}),
	);

	it.effect('on a laptop, says to call or text from a phone, with the chat link', () =>
		Effect.gen(function* () {
			const page = yield* HtmlScene.make(HelpLink, {});
			page
				.click(HtmlLocator.role('button', { name: h.linkLabel }))
				.resolve(ReadHelpPlace, { region: 'us', phone: false })
				.expect(Locator.text(h.us.callOrText))
				.toExist()
				.expect(HtmlLocator.role('link', { name: h.us.chat }))
				.toExist()
				.expect(HtmlLocator.role('button', { name: h.back }))
				.toExist();
		}),
	);

	it.effect('elsewhere, a helpline near you and the local emergency number', () =>
		Effect.gen(function* () {
			const page = yield* HtmlScene.make(HelpLink, {});
			page
				.click(HtmlLocator.role('button', { name: h.linkLabel }))
				.resolve(ReadHelpPlace, { region: 'elsewhere', phone: true })
				.expect(HtmlLocator.role('link', { name: h.findHelpline }))
				.toExist()
				.expect(Locator.text(h.dangerElsewhere))
				.toExist()
				.expect(HtmlLocator.role('link', { name: h.us.call }))
				.toBeAbsent();
		}),
	);

	it.effect('prominent is the same link in full ink', () =>
		Effect.gen(function* () {
			const page = yield* HtmlScene.make(HelpLink, { prominent: true });
			page.expect(HtmlLocator.role('button', { name: h.linkLabel })).toHaveAttribute('class', 'help-link prominent');
		}),
	);
});

describe('the follow-up after a save', () => {
	it.effect('screen A: the lines with its extras, and Done', () =>
		Effect.gen(function* () {
			const page = yield* HtmlScene.make(FollowUp, { kind: 'screen-a' });
			page
				.resolve(ReadHelpPlace, { region: 'us', phone: true })
				.expect(Locator.text(c.aTitle))
				.toExist()
				.expect(Locator.text(c.crisisTextLine))
				.toExist()
				.click(c.done)
				.emitted(FollowUpEvents.Done());
		}),
	);

	it.effect('possible: "Talk to someone" opens the lines; Done is beside it', () =>
		Effect.gen(function* () {
			const page = yield* HtmlScene.make(FollowUp, { kind: 'possible' });
			page
				.resolve(ReadHelpPlace, { region: 'us', phone: false })
				.expect(Locator.text(c.saved))
				.toExist()
				.click(c.talk)
				.expect(HtmlLocator.role('dialog', { name: h.headline }))
				.toExist();
		}),
	);

	it.effect('the medical form: 911 in the US and Canada, a helpline elsewhere', () =>
		Effect.gen(function* () {
			const us = yield* HtmlScene.make(FollowUp, { kind: 'screen-b' });
			us.resolve(ReadHelpPlace, { region: 'us', phone: true }).expect(HtmlLocator.role('link', { name: c.call911 })).toHaveAttribute('href', 'tel:911');
			const away = yield* HtmlScene.make(FollowUp, { kind: 'possible-medical' });
			away
				.resolve(ReadHelpPlace, { region: 'elsewhere', phone: true })
				.expect(Locator.text(c.medicalElsewhere))
				.toExist()
				.expect(HtmlLocator.role('link', { name: c.call911 }))
				.toBeAbsent();
		}),
	);
});
