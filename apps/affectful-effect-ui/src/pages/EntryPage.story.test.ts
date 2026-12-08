import { assert, describe, it } from '@effect/vitest';
import { Effect } from 'effect';
import { Router } from 'effect/ui';
import { Story } from 'effect/ui/testing';

import type { CheckIn } from '../domain.ts';
import { AppRoute } from '../routes.ts';
import { DeleteCheckIn, EntryPageMessage, EntryPageNoDeps as EntryPage } from './EntryPage.ts';

// Delete's rules with no DOM and no device: the confirm, the delete itself, and where the page goes after.
const saved: CheckIn = { id: 'c1', at: Date.parse('2026-12-03T20:00:00Z'), timeZone: 'UTC', rating: null, note: 'late train', found: [], updatedAt: 0 };
const route = (id = 'c1') => AppRoute.Entry({ params: {}, search: { id } });
const story = (id?: string) => Story.make(EntryPage, { route: route(id), theme: 'light' }).pipe(Effect.map((s) => s.given((m) => m, { checkIns: [saved] })));

describe('delete', () => {
	it.effect('asks first; no deletes until she says yes', () =>
		Effect.gen(function* () {
			const s = yield* story();
			s.send(EntryPageMessage.ClickedDelete());
			assert.isTrue(s.model.confirming);
			s.expectExact();
			s.send(EntryPageMessage.RequestedCloseConfirm());
			assert.isFalse(s.model.confirming);
			s.expectExact();
		}),
	);

	it.effect('yes deletes it, then goes back to its day, replacing this page in history', () =>
		Effect.gen(function* () {
			const s = yield* story();
			s.send(EntryPageMessage.ClickedDelete()).send(EntryPageMessage.ConfirmedDelete()).expectExact(DeleteCheckIn);
			assert.deepStrictEqual(s.pending[0]?.command.args, { id: 'c1' });
			assert.isFalse(s.model.confirming);
			s.resolve(DeleteCheckIn, true).expectExact(Router.Replace);
			assert.deepInclude(s.pending[0]?.command.args, { route: AppRoute.Today({ params: {}, search: { day: '2026-12-03' } }) });
			s.resolve(Router.Replace, 'navigated');
		}),
	);

	it.effect('a second yes while deleting does nothing', () =>
		Effect.gen(function* () {
			const s = yield* story();
			s.send(EntryPageMessage.ConfirmedDelete()).expectExact(DeleteCheckIn);
			s.keepPending(DeleteCheckIn).send(EntryPageMessage.ConfirmedDelete()).expectExact(DeleteCheckIn);
			s.resolve(DeleteCheckIn, true).resolve(Router.Replace, 'navigated');
		}),
	);

	it.effect('if the device can’t delete it, she stays on the page', () =>
		Effect.gen(function* () {
			const s = yield* story();
			s.send(EntryPageMessage.ConfirmedDelete()).resolve(DeleteCheckIn, false).expectExact();
			assert.isFalse(s.model.deleting);
		}),
	);
});
