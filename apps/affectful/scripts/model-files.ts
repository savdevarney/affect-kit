/**
 * Puts the note model into the app's static files, under /model/ (git-ignored), for a local or CI
 * build: the int8 ONNX model, its vocabulary, labels and tuned thresholds, and onnxruntime-web's WASM
 * runtime. The service worker never precaches /model/; the app fetches it after the first saved
 * check-in, and the worker caches it then (src/service-worker/index.ts).
 *
 *   pnpm model-files                 from eval/model/out/ (after train.py and pnpm eval)
 *   pnpm model-files <dir>           from another folder with the same files (CI: a release download)
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODEL_VERSION } from '../src/lib/areas/model-version.ts';

const app = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const from = process.argv[2] ?? fileURLToPath(new URL('../eval/model/out/', import.meta.url));
const src = (name: string) => (from.endsWith('/') ? from : from + '/') + name;

const needed = ['reader-int8.onnx', 'labels.json', 'thresholds.json'];
const vocab = existsSync(src('tokenizer/vocab.txt')) ? src('tokenizer/vocab.txt') : src('vocab.txt');
for (const name of needed) if (!existsSync(src(name))) throw new Error(`${src(name)} is missing: train (eval/model/train.py) and grade (pnpm eval) first.`);

rmSync(app('static/model'), { recursive: true, force: true });
const model = app(`static/model/${MODEL_VERSION}`);
const ort = app('static/model/ort');
mkdirSync(model, { recursive: true });
mkdirSync(ort, { recursive: true });

copyFileSync(src('reader-int8.onnx'), `${model}/reader-int8.onnx`);
copyFileSync(vocab, `${model}/vocab.txt`);
copyFileSync(src('thresholds.json'), `${model}/thresholds.json`);
// The labels the app needs, without the training notes' ids.
const { areas, tags, maxLen } = JSON.parse(readFileSync(src('labels.json'), 'utf8')) as { areas: string[]; tags: string[]; maxLen: number };
writeFileSync(`${model}/labels.json`, JSON.stringify({ areas, tags, maxLen }));

// onnxruntime-web's single-threaded WASM runtime (the threaded build's file, run with one thread).
for (const name of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) copyFileSync(app(`node_modules/onnxruntime-web/dist/${name}`), `${ort}/${name}`);

console.log(`Wrote static/model/${MODEL_VERSION}/ and static/model/ort/ from ${from}`);
