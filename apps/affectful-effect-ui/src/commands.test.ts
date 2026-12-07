import { assert, describe, it, layer } from '@effect/vitest';
import { createRating } from 'affect-kit/core';
import { Effect, Layer } from 'effect';

import { CheckIns } from './CheckIns.ts';
import { SaveCheckIn } from './commands.ts';
import { SPIKE_DB_NAME } from './domain.ts';
import { CheckInMessage } from './model.ts';

// Stories resolve Commands by hand, so here the SaveCheckIn body runs for real, through its Layer.
const joy = createRating({ face: { v: 0.8, a: 0.4 }, labels: [{ name: 'joy', level: 2 }] });

layer(SaveCheckIn.layer.pipe(Layer.provideMerge(CheckIns.layerMemory())), { buildPerTest: true })('SaveCheckIn', (it) => {
	it.effect('saves the check-in as written, and the list has it', () =>
		Effect.gen(function* () {
			const message = yield* SaveCheckIn.make({ rating: joy, note: 'walked the dog', startedAt: 1000 }).effect;
			assert.isTrue(CheckInMessage.is('SucceededSaveCheckIn')(message));
			const all = yield* (yield* CheckIns).all;
			assert.strictEqual(all.length, 1);
			assert.strictEqual(all[0]?.note, 'walked the dog');
			assert.strictEqual(all[0]?.at, 1000);
			assert.deepStrictEqual(all[0]?.found, []);
		}),
	);
});

layer(SaveCheckIn.layer.pipe(Layer.provide(CheckIns.layerMemory([], { failSaves: true }))))('SaveCheckIn when the device refuses', (it) => {
	it.effect('turns the typed failure into FailedSaveCheckIn', () =>
		Effect.gen(function* () {
			assert.deepStrictEqual(yield* SaveCheckIn.make({ rating: null, note: 'hi', startedAt: null }).effect, CheckInMessage.FailedSaveCheckIn());
		}),
	);
});

describe('the IndexedDB store', () => {
	it.effect('writes only to the spike database, never the real app’s', () =>
		Effect.gen(function* () {
			const save = SaveCheckIn.make({ rating: joy, note: null, startedAt: null }).effect;
			yield* save.pipe(Effect.provide(SaveCheckIn.layer.pipe(Layer.provide(CheckIns.layerIndexedDb(SPIKE_DB_NAME)))));
			const names = yield* Effect.promise(() => indexedDB.databases()).pipe(Effect.map((dbs) => dbs.map((db) => db.name)));
			assert.include(names, SPIKE_DB_NAME);
			assert.notInclude(names, 'affectful');
		}),
	);
});
