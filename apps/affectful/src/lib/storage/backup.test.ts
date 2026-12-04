import { describe, expect, it } from 'vitest';
import { exportBackup, importBackup, parseBackup } from './backup';
import { IndexedDbEntryStore } from './store';
import type { CheckIn } from './types';

let n = 0;
const freshStore = () => new IndexedDbEntryStore(`test-${n++}`);

const checkIn = (id: string, updatedAt = 1, note: string | null = 'Slept well.'): CheckIn => ({
	id,
	at: 1_760_000_000_000,
	timeZone: 'America/Los_Angeles',
	rating: { timestamp: 1_760_000_000_000, face: { v: 0.4, a: -0.2 }, labels: [{ name: 'calm', level: 2 }], composite: null },
	note,
	found: [],
	updatedAt,
});

describe('the store', () => {
	it('keeps check-ins in time order, and settings with defaults', async () => {
		const store = freshStore();
		await store.put({ ...checkIn('b'), at: 2 });
		await store.put({ ...checkIn('a'), at: 1 });
		expect((await store.all()).map((c) => c.id)).toEqual(['a', 'b']);
		expect(await store.settings()).toEqual({ suggest: true, jev: false, jevUnchecked: false, dismissals: {} });
		await store.clear();
		expect(await store.all()).toEqual([]);
	});
});

describe('export and import', () => {
	it('round-trips through JSON', async () => {
		const from = freshStore();
		await from.put(checkIn('a'));
		await from.saveSettings({ suggest: false, dismissals: { '["area","work","my boss"]': 2 } });
		const file = JSON.stringify(await exportBackup(from, 5));

		const parsed = parseBackup(file);
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		const to = freshStore();
		expect(await importBackup(to, parsed.backup, { replaceSettings: true })).toEqual({ added: 1, updated: 0, unchanged: 0 });
		expect(await to.all()).toEqual([checkIn('a')]);
		expect((await to.settings()).suggest).toBe(false);
	});

	it('merges: the copy changed last wins', async () => {
		const store = freshStore();
		await store.put(checkIn('a', 5, 'kept'));
		await store.put(checkIn('b', 1, 'old'));
		const backup = { ...(await exportBackup(store)), checkIns: [checkIn('a', 3, 'older'), checkIn('b', 9, 'newer'), checkIn('c')] };
		expect(await importBackup(store, backup)).toEqual({ added: 1, updated: 1, unchanged: 1 });
		expect((await store.all()).map((c) => c.note)).toEqual(['kept', 'newer', 'Slept well.']);
	});

	it("refuses what it can't read, before writing anything", () => {
		expect(parseBackup('not json')).toEqual({ ok: false, reason: 'not-json' });
		expect(parseBackup('{"app":"other"}')).toEqual({ ok: false, reason: 'not-affectful' });
		expect(parseBackup('{"app":"affectful","format":2}')).toEqual({ ok: false, reason: 'newer-format' });
		expect(parseBackup('{"app":"affectful","format":1,"checkIns":[{"id":1}]}')).toEqual({ ok: false, reason: 'invalid' });
		const badKey = { app: 'affectful', format: 1, exportedAt: 0, checkIns: [], settings: { suggest: true, dismissals: { 'area|weather|storm': 2 } } };
		expect(parseBackup(JSON.stringify(badKey))).toEqual({ ok: false, reason: 'invalid' });
	});
});
