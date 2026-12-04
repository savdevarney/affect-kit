/**
 * The model gate from the command line (src/lib/areas/model-gate.ts): compares a challenger's grade
 * with the champion's, prints the summary, and says the verdict. The model workflow runs it.
 *
 *   node scripts/model-gate.ts <challenger.json> [champion.json]
 *
 * With no champion file (or one that doesn't exist), no model has shipped yet. Writes the summary to
 * $GITHUB_STEP_SUMMARY and `verdict=<ship|no-better|regression>` to $GITHUB_OUTPUT when they're set.
 * Exits 1 only on a regression: "no better" is a normal answer, not a failure.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { GRADED_AREAS } from '../src/lib/areas/areas.ts';
import { gate, type ReaderResults } from '../src/lib/areas/model-gate.ts';

const [challengerFile, championFile] = process.argv.slice(2);
if (!challengerFile) throw new Error('Usage: node scripts/model-gate.ts <challenger.json> [champion.json]');

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as ReaderResults;
const champion = championFile && existsSync(championFile) ? read(championFile) : null;
const result = gate(read(challengerFile), champion, GRADED_AREAS);

console.log(result.summary);
if (process.env.GATE_SUMMARY) writeFileSync(process.env.GATE_SUMMARY, result.summary + '\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, result.summary + '\n');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `verdict=${result.verdict}\n`);
if (result.verdict === 'regression') process.exitCode = 1;
