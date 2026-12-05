/**
 * The note model, in a Web Worker so reading never blocks the screen. onnxruntime-web on WASM,
 * single-threaded. Everything comes from /model/ on this origin (the service worker caches it once
 * fetched); nothing leaves the device.
 *
 * Messages in: { type: 'warm' } loads the model; { type: 'read', id, text } reads a note.
 * Messages out: { type: 'ready', thresholds, bytes }, { type: 'failed' }, { type: 'read', id, read }.
 */
import * as ort from 'onnxruntime-web/wasm';
import { MODEL_VERSION } from './model-version.ts';
import { WordPiece, vocabFromText } from './wordpiece.ts';
import { decodeRead, type ModelLabels } from './model-decode.ts';
import type { Thresholds } from './hybrid.ts';

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = '/model/ort/';

const base = `/model/${MODEL_VERSION}/`;

interface Loaded {
	session: ort.InferenceSession;
	tokenizer: WordPiece;
	labels: ModelLabels;
	thresholds: Thresholds;
}

let loading: Promise<Loaded> | null = null;

async function load(): Promise<Loaded> {
	const get = async (name: string) => {
		const res = await fetch(base + name);
		if (!res.ok) throw new Error(`${name}: ${res.status}`);
		return res;
	};
	const [model, vocab, labels, thresholds] = await Promise.all([
		get('reader-int8.onnx').then((r) => r.arrayBuffer()),
		get('vocab.txt').then((r) => r.text()),
		get('labels.json').then((r) => r.json() as Promise<ModelLabels>),
		get('thresholds.json').then((r) => r.json() as Promise<Thresholds>),
	]);
	const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
	return { session, tokenizer: new WordPiece(vocabFromText(vocab), labels.maxLen), labels, thresholds };
}

/**
 * What loading the model cost, from this worker's resource timings (its fetches don't show in the
 * page's): `encoded` is what the network carries (compressed), `transfer` is 0 when it all came
 * from the cache. For /bench and the Settings line's "about N MB".
 */
function modelBytes() {
	const entries = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((e) => new URL(e.name).pathname.startsWith('/model/'));
	const sum = (key: 'transferSize' | 'encodedBodySize' | 'decodedBodySize') => entries.reduce((total, e) => total + e[key], 0);
	return { transfer: sum('transferSize'), encoded: sum('encodedBodySize'), decoded: sum('decodedBodySize') };
}

self.onmessage = async (event: MessageEvent<{ type: 'warm' } | { type: 'read'; id: number; text: string }>) => {
	const message = event.data;
	loading ??= load();
	let m: Loaded;
	try {
		m = await loading;
	} catch {
		loading = null; // try again next time
		self.postMessage({ type: 'failed' });
		return;
	}
	if (message.type === 'warm') {
		self.postMessage({ type: 'ready', thresholds: m.thresholds, bytes: modelBytes() });
		return;
	}
	const enc = m.tokenizer.encode(message.text);
	// The model takes any length, so run only the note's own tokens: padding is masked out anyway,
	// and a short note costs a fraction of a padded one.
	const n = enc.mask.indexOf(0) === -1 ? enc.mask.length : enc.mask.indexOf(0);
	const out = await m.session.run({
		input_ids: new ort.Tensor('int64', BigInt64Array.from(enc.ids.slice(0, n), BigInt), [1, n]),
		attention_mask: new ort.Tensor('int64', BigInt64Array.from(enc.mask.slice(0, n), BigInt), [1, n]),
	});
	const read = decodeRead(m.labels, out.areas!.data as Float32Array, out.tags!.data as Float32Array, enc.offsets.slice(0, n));
	self.postMessage({ type: 'read', id: message.id, read });
};
