# Prototype: a small model that reads a note

The small note model: trained here, graded by the eval, and shipped to the app (`pnpm --filter affectful model-files`) only for areas where the hybrid of lists and model meets the bar on held-out notes.

- **Model:** all-MiniLM-L6-v2 fine-tuned with two heads:
  - 20 sigmoids for the areas, from the mean-pooled encoding (nature joined at minilm-1.4; minilm-1.3 has 19);
  - per-token BIO tags for the phrase behind each area, so a suggestion has words to underline.
- **Data:** eval/ dev notes only. That's the dev half of `notes/` (the same seeded split as the harness) plus `notes-dev/`. Within dev, 15% is held back to tune thresholds, so they aren't tuned on notes the model trained on. Test notes are never read.
- **Output:** `out/reader-int8.onnx` (int8, quantized dynamically), `out/tokenizer/`, and `out/labels.json`. All are git-ignored: rebuild them with the command below.

```bash
cd eval/model
uv sync
uv run python train.py
```

The environment is pinned by `uv.lock`: Python 3.12, torch, transformers, onnx and onnxruntime. Training takes a few minutes on an Apple-silicon GPU (MPS).

## Grading

`pnpm eval` (from the repo root) runs `apps/affectful/src/lib/areas/readers.eval.test.ts` when `out/` has a model. It writes `eval/report-readers.md`: lists, model and hybrid side by side on the held-out notes, with the model's size and its latency per note in Node.

- **The hybrid** (`apps/affectful/eval/model-reader.ts`) suggests an area in two cases. Either the lists found it and the model agrees at a lower threshold, or the model is sure of it on its own at a higher threshold. Every suggestion has a phrase in the note to underline.
- **Thresholds** are set per area at the lowest probability that's right 97% of the time on the held-back dev notes. An area that can't get there stays off for that reader.

## Updating the model

A new model reaches phones in three steps, and each can be undone.

1. **Train several seeds and pick one.** The [Note model workflow](../../../../.github/workflows/model.yml) trains this folder's `train.py` once per seed, side by side (7, 8 and 9 unless you give others). It grades each seed on the tuning notes only, and `src/lib/areas/model-select.ts` picks one. It picks on four things: graded areas at the bar first, then their recall, then all areas at the bar, then fewest wrong.
   - **Why several seeds:** one training is a coin toss. Each area's threshold has to reach 97% on 30 or more tuning notes, so a small change in the model can switch an area off. On 2026-12-04 three seeds of minilm-1.4 each lost a different graded area. The tuning notes alone picked seed 9, the one that kept sleep.
   - **Why only the tuning notes:** choosing by the held-out notes would turn them into training data.
   - **Then the champion:** the workflow grades the chosen seed and the champion (the `model-<MODEL_VERSION>` release the app ships) on the same held-out notes, on the same machine.
   - **Pull requests:** a change to the training notes, `train.py`, the selection or the gate gets all of this as a dry run.
2. **The gate decides** (`src/lib/areas/model-gate.ts`, run by `scripts/model-gate.ts`). It gives one of three verdicts:
   - **regression:** the run fails. This happens if a graded area misses the bar, if a graded area's recall drops two points or more, if the file is over 25 MiB (Cloudflare's limit for one static asset), or if the model reads 1.5× slower and at least 2 ms more per note.
   - **no-better:** nothing breaks, but nothing improves either. Nothing ships, because a new version costs every phone a download.
   - **ship:** a graded area finds more of its notes, or a new area passes the bar. A new area that passes is only a candidate: grading it (`GRADED_AREAS`) stays a separate decision.
3. **Publish, then point at it.** To publish, run the workflow by hand with **publish** ticked and a new version name. Then, if the gate says ship:
   - it creates the `model-<version>` release, holding the model, `vocab.txt`, `labels.json`, the thresholds, the report, the gate's summary and a model card;
   - it opens a pull request that changes `MODEL_VERSION`.

   A release is never overwritten. Merging the pull request is what ships the model: the app fetches `/model/<version>/` on its next open, and the service worker drops the old version. Reverting the pull request is the rollback, and the old release is still there.

The same steps run locally. `train.py --seed N` trains a seed. The eval's results file (`READER_RESULTS`) holds the tuning grade that `node scripts/model-select.ts <dir> ...` reads, from a `tuning.json` in each folder. With a model in `out/` and the shipped one in another folder:

```bash
READER_RESULTS=/tmp/challenger.json pnpm exec vitest run --project eval src/lib/areas/readers.eval.test.ts
READER_MODEL_DIR=/path/to/champion READER_RESULTS=/tmp/champion.json READER_REPORT=/tmp/champion.md pnpm exec vitest run --project eval src/lib/areas/readers.eval.test.ts
node scripts/model-gate.ts /tmp/challenger.json /tmp/champion.json
```

Training data never comes from people's notes, which stay on their devices. New data comes from three places:
- notes written for the eval;
- notes people choose to donate;
- a bigger model labelling made-up notes.

Whichever source it is, the held-out notes stay sealed: a new model is graded on them, and never tuned on them.

There's no schedule: retraining on the same notes with the same recipe gives the same model. Torch is pinned to one version on both machines (`pyproject.toml`): CPU-only on Linux, so CI doesn't download GPU libraries it can't use.
