/**
 * Picks one of several trained seeds on the tuning notes (src/lib/areas/model-select.ts). The model
 * workflow runs it before the gate.
 *
 *   node scripts/model-select.ts <dir> <dir> ...
 *
 * Each folder holds one candidate and its tuning.json (a ReaderResults with only `tuning` needed).
 * Prints the summary and writes the chosen folder to $GITHUB_OUTPUT as `dir=` when it's set. A
 * folder without tuning.json (a training that failed) is left out.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { GRADED_AREAS } from '../src/lib/areas/areas.ts';
import type { ReaderResults } from '../src/lib/areas/model-gate.ts';
import { selectCandidate } from '../src/lib/areas/model-select.ts';

const dirs = process.argv.slice(2).filter((d) => existsSync(`${d}/tuning.json`));
if (dirs.length === 0) throw new Error('Usage: node scripts/model-select.ts <dir> [dir ...], each with a tuning.json');

const candidates = dirs.map((dir) => {
	const r = JSON.parse(readFileSync(`${dir}/tuning.json`, 'utf8')) as Pick<ReaderResults, 'tuning' | 'seed'>;
	if (!r.tuning) throw new Error(`${dir}/tuning.json has no tuning grade.`);
	return { id: r.seed != null ? String(r.seed) : basename(dir), dir, tuning: r.tuning };
});
const { chosen, summary } = selectCandidate(candidates, GRADED_AREAS);
const dir = candidates.find((c) => c.id === chosen)!.dir;

console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n\n');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `dir=${dir}\nseed=${chosen}\n`);
