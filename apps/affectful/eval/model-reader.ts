/**
 * The prototype model as a reader for the harness (eval/model/).
 * It runs eval/model/out/reader-int8.onnx with onnxruntime-node, and tokenizes, decodes and merges
 * with the app's own code (wordpiece.ts, model-decode.ts, hybrid.ts), so the grade is of what the app
 * runs. The harness grades synchronously, so `scoreAll` reads every note first, in batches.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-node';
import { WordPiece, vocabFromText } from '../src/lib/areas/wordpiece.ts';
import { decodeRead, type ModelLabels } from '../src/lib/areas/model-decode.ts';
import { hybridCut, type ModelRead, type Thresholds } from '../src/lib/areas/hybrid.ts';
import type { Reader } from '../src/lib/areas/eval.ts';
import type { CutResult } from 'affect-kit/text';

// READER_MODEL_DIR grades another trained model the same way (a candidate kept beside the shipped one).
const modelDir = process.env.READER_MODEL_DIR ?? fileURLToPath(new URL('./model/out/', import.meta.url));
export const MODEL_DIR = modelDir.endsWith('/') ? modelDir : modelDir + '/';

export async function loadModel() {
	const labels = JSON.parse(readFileSync(MODEL_DIR + 'labels.json', 'utf8')) as ModelLabels & { valIds: string[] };
	const tokenizer = new WordPiece(vocabFromText(readFileSync(existsSync(MODEL_DIR + 'tokenizer/vocab.txt') ? MODEL_DIR + 'tokenizer/vocab.txt' : MODEL_DIR + 'vocab.txt', 'utf8')), labels.maxLen);
	const session = await ort.InferenceSession.create(MODEL_DIR + 'reader-int8.onnx');

	/**
	 * One note at a time, its own tokens only, as the app's worker reads it (model.worker.ts): batched
	 * int8 arithmetic varies a little with what else is in the batch, and a grade mustn't.
	 */
	async function score(texts: string[]): Promise<ModelRead[]> {
		const out: ModelRead[] = [];
		for (const text of texts) {
			const e = tokenizer.encode(text);
			const n = e.mask.indexOf(0) === -1 ? e.mask.length : e.mask.indexOf(0);
			const res = await session.run({
				input_ids: new ort.Tensor('int64', BigInt64Array.from(e.ids.slice(0, n), BigInt), [1, n]),
				attention_mask: new ort.Tensor('int64', BigInt64Array.from(e.mask.slice(0, n), BigInt), [1, n]),
			});
			out.push(decodeRead(labels, res.areas!.data as Float32Array, res.tags!.data as Float32Array, e.offsets.slice(0, n)));
		}
		return out;
	}

	/** Every note's read, keyed by text, in a fixed order (first appearance). */
	async function scoreAll(texts: string[]): Promise<Map<string, ModelRead>> {
		const unique = [...new Set(texts)];
		const out = new Map<string, ModelRead>();
		for (let i = 0; i < unique.length; i += 64) {
			const batch = unique.slice(i, i + 64);
			(await score(batch)).forEach((s, j) => out.set(batch[j]!, s));
		}
		return out;
	}

	return { labels, score, scoreAll };
}

const asReader = (cut: (text: string) => CutResult): Reader => (text) =>
	cut(text).shown.map((c) => ({ kind: 'area', name: c.name, spans: c.phrases.flatMap((p) => p.spans) }));

/** The model alone: its own phrases, at the alone thresholds. */
export function modelReader(scored: Map<string, ModelRead>, t: Thresholds): Reader {
	const none: CutResult = { shown: [], suppressed: [], skipped: [] };
	return asReader((text) => (scored.has(text) ? hybridCut(text, none, scored.get(text)!, t, () => true) : none));
}

/** Lists and model together, by the app's own rule (hybrid.ts). */
export function hybridReader(scored: Map<string, ModelRead>, lists: (text: string) => CutResult, t: Thresholds, opts: { literal?: boolean } = {}): Reader {
	return asReader((text) => (scored.has(text) ? hybridCut(text, lists(text), scored.get(text)!, t, () => true, opts) : lists(text)));
}
