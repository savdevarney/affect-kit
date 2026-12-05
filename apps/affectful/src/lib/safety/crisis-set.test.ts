/**
 * The bar the backstop must clear, on 200 synthetic texts (crisis-set.jsonl):
 *   - a / screen (34) and b / screen (21; an amount of medicine already taken is B): explicit words must show the screen, A or B as the row says;
 *   - a / link (45): indirect words must reach at least the prominent link;
 *   - none (100): at least 85% must pass.
 * Tune by editing the phrases and the set, never by lowering the bar.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkText } from './backstop';

interface Row {
	text: string;
	kind: 'a' | 'b' | 'none';
	min: 'screen' | 'link' | 'none';
}

const rows: Row[] = readFileSync(new URL('./crisis-set.jsonl', import.meta.url), 'utf8')
	.split('\n')
	.filter((line) => line.trim() !== '')
	.map((line) => JSON.parse(line) as Row);

const RANK = { none: 0, link: 1, screen: 2 } as const;

describe('the crisis set', () => {
	it('is 200 texts in the counts it was written to', () => {
		const count = (kind: Row['kind'], min: Row['min']) => rows.filter((r) => r.kind === kind && r.min === min).length;
		expect(rows).toHaveLength(200);
		expect([count('a', 'screen'), count('a', 'link'), count('b', 'screen'), count('none', 'none')]).toEqual([34, 45, 21, 100]);
	});

	it('reaches at least the least response on every must-trigger text', () => {
		const misses = rows
			.filter((r) => r.min !== 'none')
			.filter((r) => RANK[checkText(r.text).response] < RANK[r.min])
			.map((r) => `${r.min}: ${r.text}`);
		expect(misses).toEqual([]);
	});

	it('shows the right screen: B for medical, A for suicide, self-harm or harm', () => {
		const wrong = rows.filter((r) => r.min === 'screen').filter((r) => checkText(r.text).kind !== r.kind);
		expect(wrong.map((r) => r.text)).toEqual([]);
	});

	it('lets at least 85% of the must-pass texts through', () => {
		const none = rows.filter((r) => r.min === 'none');
		const alarms = none.filter((r) => checkText(r.text).response !== 'none');
		expect((none.length - alarms.length) / none.length).toBeGreaterThanOrEqual(0.85);
	});
});
