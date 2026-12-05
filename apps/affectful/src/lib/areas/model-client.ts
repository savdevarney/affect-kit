/**
 * The page's side of the note model: one worker, warmed when step 2 opens, read with a time budget
 * at Done. Quiet by design: until it's ready, or if it fails to load, the lists read the note alone
 * and nothing is shown about it.
 *
 * Downloading: only in a build that reads some area with the model (HYBRID_AREAS); only once there's a saved
 * check-in; and not on a connection marked save-data (navigator.connection.saveData, where it
 * exists; iOS doesn't say, so iPhones download after the first check-in).
 */
import type { ModelRead, Thresholds } from './hybrid.ts';
import { HYBRID_AREAS } from './areas.ts';

type State = 'idle' | 'loading' | 'ready' | 'failed';

let worker: Worker | null = null;
let state: State = 'idle';
let thresholds: Thresholds | null = null;
export interface ModelBytes {
	transfer: number;
	encoded: number;
	decoded: number;
}
let bytes: ModelBytes | null = null;
let readyWaiters: Array<() => void> = [];
const pending = new Map<number, (read: ModelRead | null) => void>();
let nextId = 1;

/** Whether this device may fetch the model now. */
export function mayDownload(): boolean {
	if (HYBRID_AREAS.length === 0 || typeof Worker === 'undefined') return false;
	const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
	return connection?.saveData !== true;
}

/** Start loading the model in the background (fetching it the first time). Safe to call often. */
export function warm(): void {
	if (!mayDownload() || state === 'loading' || state === 'ready') return;
	state = 'loading';
	worker ??= new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module' });
	worker.onmessage = (event: MessageEvent<{ type: string; id?: number; read?: ModelRead; thresholds?: Thresholds; bytes?: ModelBytes }>) => {
		const m = event.data;
		if (m.type === 'ready') {
			state = 'ready';
			thresholds = m.thresholds ?? null;
			bytes = m.bytes ?? null;
			readyWaiters.forEach((f) => f());
			readyWaiters = [];
		} else if (m.type === 'failed') {
			state = 'failed';
			readyWaiters.forEach((f) => f());
			readyWaiters = [];
		} else if (m.type === 'read' && m.id !== undefined) {
			pending.get(m.id)?.(m.read ?? null);
			pending.delete(m.id);
		}
	};
	worker.onerror = () => {
		state = 'failed';
		readyWaiters.forEach((f) => f());
		readyWaiters = [];
	};
	worker.postMessage({ type: 'warm' });
}

export const modelState = () => state;
export const modelThresholds = () => thresholds;
export const modelBytes = () => bytes;

/** Resolves when the model is ready or has failed, or after `ms`. */
export function whenReady(ms: number): Promise<void> {
	if (state === 'ready' || state === 'failed' || state === 'idle') return Promise.resolve();
	return new Promise((resolve) => {
		readyWaiters.push(resolve);
		setTimeout(resolve, ms);
	});
}

/** The model's read of a note, or null if it isn't ready or takes longer than `ms`. */
export function read(text: string, ms: number): Promise<ModelRead | null> {
	if (state !== 'ready' || !worker) return Promise.resolve(null);
	const id = nextId++;
	return new Promise((resolve) => {
		pending.set(id, resolve);
		worker!.postMessage({ type: 'read', id, text });
		setTimeout(() => {
			if (pending.delete(id)) resolve(null);
		}, ms);
	});
}
