/**
 * Tuning the phrase lists: what they get wrong on eval/ DEV notes, for one area or all. It reads only
 * the dev half of eval/notes/ (the seeded split in src/lib/areas/eval.ts) and eval/notes-dev/, so test
 * notes never shape a list. Run after each change to lists.ts:
 *
 *   pnpm dev-errors            precision, recall and counts per area, on dev
 *   pnpm dev-errors sleep      sleep's false suggestions (with the phrase that fired) and its misses
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cut } from 'affect-kit/text';
import { areaClassifier } from '../src/lib/areas/areas.ts';
import { grade, splitOf, type LabelledNote, type Reader } from '../src/lib/areas/eval.ts';

const read = (folder: string): LabelledNote[] => {
	const dir = fileURLToPath(new URL(`../eval/${folder}/`, import.meta.url));
	return readdirSync(dir)
		.filter((f) => f.endsWith('.jsonl'))
		.flatMap((f) => readFileSync(dir + f, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as LabelledNote));
};
// Dev only: the writers' dev half, and the notes written messy for tuning.
const dev: LabelledNote[] = [...read('notes').filter((n) => splitOf(n.id) === 'dev'), ...read('notes-dev')];

const shown = (text: string) => cut(areaClassifier.classify(text), text).shown;
const reader: Reader = (text) => shown(text).map((c) => ({ kind: 'area', name: c.name, spans: c.phrases.flatMap((p) => p.spans) }));

const area = process.argv[2];
if (!area) {
	const report = grade(dev, reader);
	console.log(`dev: ${dev.length} notes, ${report.falsePer100.toFixed(1)} wrong per 100, abstain ${(report.abstain * 100).toFixed(0)}%`);
	for (const s of report.areas) {
		const shownN = s.tp + s.fp;
		if (!s.positives && !shownN) continue;
		console.log(`${s.area.padEnd(15)} ${String(s.tp).padStart(3)}/${String(shownN).padEnd(4)} precision ${shownN ? ((100 * s.tp) / shownN).toFixed(1) : '–'}%  recall ${s.positives ? ((100 * s.tp) / s.positives).toFixed(0) : '–'}% of ${s.positives}`);
	}
} else {
	console.log(`== ${area}: false suggestions on dev (the phrase that fired)`);
	for (const n of dev) {
		const hit = shown(n.text).find((c) => c.name === area);
		if (hit && !n.areas.some((a) => a.name === area)) console.log(`  ${n.id}  "${hit.phrases.map((p) => p.phrase).join('", "')}"  ${n.text}`);
	}
	console.log(`== ${area}: misses on dev (the labelled phrase)`);
	for (const n of dev) {
		const want = n.areas.find((a) => a.name === area);
		if (want && !shown(n.text).some((c) => c.name === area)) console.log(`  ${n.id}  "${want.phrases.join('", "')}"  ${n.text}`);
	}
}
