import { describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing';
import { Locator } from 'effect/ui/testing';

import { strings, type CheckIn } from '../domain.ts';
import { AppRoute } from '../routes.ts';
import { EntryPageNoDeps as EntryPage } from './EntryPage.ts';
import { Dialog, DialogEvents } from 'effect/ui/kit';

// One check-in as she sees it: its note, where each area came from, its links, and Delete's confirm.
const e = strings.entry;
const saved: CheckIn = {
	id: 'c1',
	at: Date.parse('2026-12-03T20:00:00Z'),
	timeZone: 'UTC',
	rating: null,
	note: 'late train',
	found: [{ kind: 'area', name: 'sleep', level: null, source: 'note', state: 'kept', spans: [], matchedPhrase: 'slept', listVersion: null }],
	updatedAt: Date.parse('2026-12-03T20:05:00Z'),
};
const scene = (checkIns: ReadonlyArray<CheckIn> = [saved], id = 'c1') =>
	HtmlScene.make(EntryPage, { route: AppRoute.Entry({ params: {}, search: { id } }), theme: 'light' }).pipe(Effect.map((s) => s.given((m) => m, { checkIns })));

describe('the entry', () => {
	it.effect('its note, its areas and where they came from, and its links', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.expect(Locator.text('late train'))
				.toExist()
				.expect(Locator.text(strings.checkin.source.note))
				.toExist()
				.expect(Locator.text(e.edited))
				.toBeAbsent()
				.expect(HtmlLocator.role('link', { name: `‹ ${strings.log.title}` }))
				.toHaveAttribute('href', AppRoute.Today.href({ search: { day: '2026-12-03' } }))
				.expect(HtmlLocator.role('link', { name: e.edit }))
				.toHaveAttribute('href', AppRoute.CheckIn.href({ search: { edit: 'c1' } }));
		}),
	);

	it.effect('an edited check-in says so', () =>
		Effect.gen(function* () {
			const page = yield* scene([{ ...saved, editedAt: saved.updatedAt }]);
			page.expect(Locator.text(e.edited)).toExist();
		}),
	);

	// Keep and Escape are the kit's: they ask to close, which the page grants.
	it.effect('Delete opens an alert asking first; asking to close closes it', () =>
		Effect.gen(function* () {
			const page = yield* scene();
			page
				.expect(HtmlLocator.role('alertdialog', { name: e.deleteConfirm }))
				.toBeAbsent()
				.click(HtmlLocator.role('button', { name: e.delete }))
				.expect(HtmlLocator.role('alertdialog', { name: e.deleteConfirm }))
				.toExist()
				.expect(HtmlLocator.role('button', { name: e.deleteNo }))
				.toExist()
				.childEmit(Dialog, DialogEvents.RequestedClose({ reason: 'close-press' }))
				.expect(HtmlLocator.role('alertdialog', { name: e.deleteConfirm }))
				.toBeAbsent();
		}),
	);

	it.effect('a check-in that isn’t there says so, with a way back', () =>
		Effect.gen(function* () {
			const page = yield* scene([], 'gone');
			page.expect(Locator.text(strings.log.none)).toExist().expect(HtmlLocator.role('link', { name: `‹ ${strings.log.title}` })).toHaveAttribute('href', AppRoute.Today.href());
		}),
	);
});
