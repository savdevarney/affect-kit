/**
 * The app's WordPiece tokenizer gives the same ids as the model's own (transformers.js, from the
 * exported tokenizer) on the eval notes. Skipped until eval/model/out/ exists.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { AutoTokenizer, env } from '@huggingface/transformers';
import { describe, expect, it } from 'vitest';
import { WordPiece, vocabFromText } from './wordpiece';
import { MODEL_DIR } from '../../../eval/model-reader';

const notes = (() => {
	const dir = new URL('../../../eval/notes-test/', import.meta.url);
	return readdirSync(dir).flatMap((f) => readFileSync(new URL(f, dir), 'utf8').split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { text: string }).text));
})();

describe.skipIf(!existsSync(MODEL_DIR + 'tokenizer/vocab.txt'))('WordPiece', () => {
	it('matches the model tokenizer on 500 notes, and maps pieces back to the note', async () => {
		env.allowRemoteModels = false;
		env.localModelPath = MODEL_DIR;
		const ref = await AutoTokenizer.from_pretrained('tokenizer');
		const mine = new WordPiece(vocabFromText(readFileSync(MODEL_DIR + 'tokenizer/vocab.txt', 'utf8')), 96);
		const extra = ['Café déjà vu — naïve!!', 'idk... gonna sleep 😴 tmrw', "mum's b'day @ 3pm, £20", '东京 trip, ¥3000 +tax', 'rent=£900 <ugh> ~sigh~'];
		let mismatches = 0;
		for (const text of [...notes.slice(0, 500), ...extra]) {
			const want = Array.from((ref(text, { padding: 'max_length', truncation: true, max_length: 96 }).input_ids as { data: BigInt64Array }).data, Number);
			const got = mine.encode(text);
			if (JSON.stringify(want) !== JSON.stringify(got.ids)) {
				mismatches++;
				const i = want.findIndex((id, k) => id !== got.ids[k]);
				console.log('MISMATCH', JSON.stringify(text), 'at', i, want.slice(i - 2, i + 3), got.ids.slice(i - 2, i + 3));
			}
			for (const o of got.offsets) if (o) expect(o[1]).toBeLessThanOrEqual(text.length);
		}
		expect(mismatches).toBe(0);
	});
});
