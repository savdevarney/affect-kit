# Prototype: a small model that reads a note

The small note model: trained here, graded by the eval, and shipped to the app (`pnpm --filter affectful model-files`) only for areas where the hybrid of lists and model meets the bar on held-out notes.

- **Model:** all-MiniLM-L6-v2 fine-tuned with two heads:
  - 19 sigmoids for the areas, from the mean-pooled encoding;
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
