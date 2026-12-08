import { assert, describe, it } from '@effect/vitest';
import { Effect, Exit } from 'effect';

import { parseBackup as svelteParseBackup } from '../../../affectful/src/lib/storage/backup';
import { BACKUP_FORMAT, mergeOne, parseBackup } from './backup.ts';

// The import's Schema must accept and refuse exactly what the Svelte app's Zod schema does, for the
// same reason: a file exported from either app imports into the other. Each case runs through both.
const checkIn = {
	id: 'c1',
	at: 1,
	timeZone: 'UTC',
	rating: { timestamp: 1, face: { v: 0.2, a: -0.1 }, labels: [{ name: 'joy', level: 2 }], composite: null },
	note: 'slept badly',
	found: [{ kind: 'area', name: 'sleep', level: null, source: 'note', state: 'kept', spans: [{ start: 0, end: 5 }], matchedPhrase: 'slept', listVersion: '1' }],
	updatedAt: 2,
};
const good = { app: 'affectful', format: BACKUP_FORMAT, exportedAt: 3, checkIns: [checkIn], settings: { suggest: true, dismissals: { '["area","sleep","slept"]': 2 } } };
const withCheckIn = (patch: object) => JSON.stringify({ ...good, checkIns: [{ ...checkIn, ...patch }] });

const cases: Array<[string, string]> = [
	['a good export', JSON.stringify(good)],
	['extra fields', JSON.stringify({ ...good, extra: 1, checkIns: [{ ...checkIn, extra: true }] })],
	['optional fields present', withCheckIn({ editedAt: 4, found: [{ ...checkIn.found[0], reader: 'jev', checked: false, foundInNote: { matchedPhrase: 'x', listVersion: '1' } }] })],
	['not JSON', 'not json'],
	['another app', JSON.stringify({ ...good, app: 'other' })],
	['no format', JSON.stringify({ app: 'affectful' })],
	['a newer format', JSON.stringify({ ...good, format: BACKUP_FORMAT + 1 })],
	['an empty id', withCheckIn({ id: '' })],
	['a face off the pad', withCheckIn({ rating: { ...checkIn.rating, face: { v: 2, a: 0 } } })],
	['a level of 4', withCheckIn({ rating: { ...checkIn.rating, labels: [{ name: 'joy', level: 4 }] } })],
	['a fractional level', withCheckIn({ rating: { ...checkIn.rating, labels: [{ name: 'joy', level: 1.5 }] } })],
	['a negative span', withCheckIn({ found: [{ ...checkIn.found[0], spans: [{ start: -1, end: 2 }] }] })],
	['an unknown source', withCheckIn({ found: [{ ...checkIn.found[0], source: 'guess' }] })],
	['a bad dismissal key', JSON.stringify({ ...good, settings: { suggest: true, dismissals: { sleep: 1 } } })],
	['a negative dismissal count', JSON.stringify({ ...good, settings: { suggest: true, dismissals: { '["area","sleep","slept"]': -1 } } })],
	['no settings', JSON.stringify({ ...good, settings: undefined })],
];

describe('parseBackup', () => {
	for (const [name, text] of cases) {
		it.effect(`${name}: the same answer as the Svelte app`, () =>
			Effect.gen(function* () {
				const svelte = svelteParseBackup(text);
				const exit = yield* Effect.exit(parseBackup(text));
				const ours = Exit.isSuccess(exit) ? 'ok' : exit.cause.reasons.map((r) => (r._tag === 'Fail' ? r.error.reason : 'defect')).join();
				assert.strictEqual(ours, svelte.ok ? 'ok' : svelte.reason);
			}),
		);
	}
});

describe('mergeOne', () => {
	it('adds what isn’t here, takes a newer copy, and leaves an older one', () => {
		assert.strictEqual(mergeOne({ updatedAt: 1 }, null), 'added');
		assert.strictEqual(mergeOne({ updatedAt: 2 }, { updatedAt: 1 }), 'updated');
		assert.strictEqual(mergeOne({ updatedAt: 1 }, { updatedAt: 1 }), 'unchanged');
		assert.strictEqual(mergeOne({ updatedAt: 0 }, { updatedAt: 1 }), 'unchanged');
	});
});
