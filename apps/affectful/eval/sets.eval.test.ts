/**
 * The eval's notes are well formed: every line parses, ids are unique across every set, areas are
 * Affectful's, and every phrase appears in its note word for word (eval/labelling-guide.md).
 */
import { describe, expect, it } from 'vitest';
import { AREAS } from '../src/lib/areas/area-ids.ts';
import { grade } from '../src/lib/areas/eval.ts';
import { readNotes } from './notes.ts';

const FOLDERS = ['notes', 'notes-dev', 'notes-test', 'notes-tune', 'notes-train', 'notes-fresh', 'notes-fresh-2', 'notes-handwritten'];
const sets = FOLDERS.map((folder) => ({ folder, notes: readNotes(folder) }));
const areas = new Set<string>(AREAS);

describe('the eval sets', () => {
	it('has notes', () => {
		expect(sets.reduce((n, s) => n + s.notes.length, 0)).toBeGreaterThan(1000);
	});

	it('uses each id once, across every set', () => {
		const ids = sets.flatMap((s) => s.notes.map((n) => n.id));
		expect(ids.length - new Set(ids).size).toBe(0);
	});

	it.each(sets)('$folder: areas are Affectful’s, and phrases are in the note word for word', ({ notes }) => {
		for (const note of notes) {
			for (const area of note.areas) {
				expect(areas, `${note.id}: ${area.name}`).toContain(area.name);
				for (const phrase of area.phrases) expect(note.text, `${note.id}: “${phrase}”`).toContain(phrase);
			}
			for (const name of note.not ?? []) expect(areas, `${note.id}: not ${name}`).toContain(name);
		}
	});

	it('grades a reader that finds nothing as abstaining on every note', () => {
		const report = grade(readNotes('notes-fresh'), () => []);
		expect(report.abstain).toBe(1);
		expect(report.falsePer100).toBe(0);
	});
});
