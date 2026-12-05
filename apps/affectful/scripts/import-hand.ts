/**
 * Your own real check-ins into the eval, locally only: `pnpm eval:import-hand <export.json>` (an
 * Affectful export from Settings › Your data). Writes eval/notes-hand/unlabelled.jsonl, which git
 * ignores: your notes never go into the repo or CI.
 *
 * Each note keeps the areas you kept and the ones you took off, for comparison only. They were shaped
 * by what the app offered, so they aren't the truth: a blind labeller labels the text from the guide
 * (eval/notes-hand/labels.jsonl). Sealed like a fresh set: no list or threshold work reads this
 * folder; only the hand-written grade does (hand.eval.test.ts, EVAL_HAND=1).
 *
 * Prints counts only, never a note.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBackup } from '../src/lib/storage/backup.ts';
import { fnv1a } from '../src/lib/areas/eval.ts';

const file = process.argv[2];
if (!file) throw new Error('Usage: pnpm eval:import-hand <affectful-export.json>');
// pnpm runs this from apps/affectful; a path is relative to where it was run (INIT_CWD).
const parsed = parseBackup(readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), file), 'utf8'));
if (!parsed.ok) throw new Error(`Not an Affectful export (${parsed.reason}).`);

const dir = fileURLToPath(new URL('../eval/notes-hand/', import.meta.url));
mkdirSync(dir, { recursive: true });
const out = dir + 'unlabelled.jsonl';

interface HandNote {
	id: string;
	text: string;
	/** Areas you kept from the note or added, and ones you took off: comparison, not labels. */
	kept: string[];
	removed: string[];
	at: number;
}

// Merge with what's there: a check-in exported again (edited since) replaces its earlier copy.
const notes = new Map<string, HandNote>();
if (existsSync(out)) for (const line of readFileSync(out, 'utf8').split('\n')) if (line.trim()) {
	const n = JSON.parse(line) as HandNote;
	notes.set(n.id, n);
}
let added = 0;
let updated = 0;
for (const c of parsed.backup.checkIns) {
	const text = c.note?.trim();
	if (!text) continue;
	// The id is hashed, so nothing here links back to the device's own record.
	const id = `hand-${fnv1a(c.id).toString(16)}`;
	const areas = c.found.filter((f) => f.kind === 'area');
	const note: HandNote = {
		id,
		text,
		kept: areas.filter((f) => f.state !== 'removed').map((f) => f.name),
		removed: areas.filter((f) => f.state === 'removed').map((f) => f.name),
		at: c.at,
	};
	if (!notes.has(id)) added++;
	else if (notes.get(id)!.text !== text) updated++;
	notes.set(id, note);
}
writeFileSync(out, [...notes.values()].map((n) => JSON.stringify(n)).join('\n') + '\n');
// What the blind labeller sees: the text and an id, nothing you kept or removed.
writeFileSync(dir + 'blind.jsonl', [...notes.values()].map((n) => JSON.stringify({ id: n.id, text: n.text })).join('\n') + '\n');
console.log(`eval/notes-hand/: ${notes.size} notes (${added} new, ${updated} edited since). Not in git. Next: label blind.jsonl into labels.jsonl (eval/README.md).`);
