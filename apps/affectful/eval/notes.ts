/**
 * The eval's notes, by role (eval/README.md), in one place.
 *
 * - Held-out: `notes-fresh/` and `notes-fresh-2/` (sealed), and hand-written notes. Graded, never
 *   tuned on.
 * - Tuning: `notes-tune/` and the first held-out set (the writers' test half and `notes-test/`), which
 *   moved here once it had informed too many choices.
 * - Dev: everything anyone may read while building a reader: the writers' dev half, `notes-dev/`, and
 *   the tuning notes.
 * `notes-train/` is training only and appears in none of these.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { splitOf, type LabelledNote } from '../src/lib/areas/eval.ts';

export const EVAL_ROOT = new URL('./', import.meta.url);

export function readNotes(folder: string): LabelledNote[] {
	const dir = new URL(`${folder}/`, EVAL_ROOT);
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((f) => f.endsWith('.jsonl'))
		.flatMap((f) => readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as LabelledNote));
}

export function evalNotes() {
	const written = readNotes('notes');
	const handwritten = readNotes('notes-handwritten');
	const sealed = readNotes('notes-fresh-2');
	const heldOut = [...readNotes('notes-fresh'), ...handwritten];
	const firstHeldOut = [...written.filter((n) => splitOf(n.id) === 'test'), ...readNotes('notes-test')];
	const writersDev = [...written.filter((n) => splitOf(n.id) === 'dev'), ...readNotes('notes-dev')];
	const tuneNotes = readNotes('notes-tune');
	const tuning = [...tuneNotes, ...firstHeldOut];
	const train = readNotes('notes-train');
	return { written, handwritten, sealed, heldOut, firstHeldOut, tuneNotes, tuning, train, dev: [...writersDev, ...tuneNotes, ...firstHeldOut] };
}
