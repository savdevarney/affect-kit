"""
Prototype note reader for Affectful: a small encoder that reads a note for the 20 areas, and the
phrase behind each, trained on eval/ DEV notes only. Nothing here ships in the app until the hybrid meets the shared bar.

    uv run python train.py                 train, export int8 ONNX to out/
    uv run python train.py --base ettin    (if a different encoder is wanted later)

Two heads on one encoder (all-MiniLM-L6-v2 by default):
  - areas: mean-pooled hidden state -> 20 sigmoids (multi-label; nature joined at minilm-1.4);
  - phrases: per-token BIO tags over the 20 areas (41 classes), so a suggestion comes with the words
    to underline.

Data: eval/notes/*.jsonl in the dev half of the seeded split (the same FNV-1a hash as
apps/affectful/src/lib/areas/eval.ts) plus eval/notes-dev/*.jsonl. Within dev, 15% is held back
(a second seeded hash) for tuning thresholds in the harness, so they aren't tuned on notes the model
trained on. Test notes are never read. eval/notes-train/*.jsonl (training only, from writer briefs in
eval/briefs/) joins the training side after that split, so the tuning notes stay the same.
"""
from __future__ import annotations

import argparse
import json
import random
import shutil
import time
from pathlib import Path

import numpy as np
import torch
from torch import nn
from transformers import AutoModel, AutoTokenizer

ROOT = Path(__file__).resolve().parents[1]  # eval/
OUT = Path(__file__).resolve().parent / "out"

# The app's order (apps/affectful/src/lib/areas/area-ids.ts): new areas go on the end.
AREAS = [
    "community", "current events", "dating", "education", "family", "fitness", "friends", "health", "hobbies", "identity",
    "money", "partner", "self-care", "spirituality", "tasks", "travel", "weather", "work", "sleep", "nature",
]
TAGS = ["O"] + [f"{p}-{a}" for a in AREAS for p in ("B", "I")]
BASES = {"minilm": "sentence-transformers/all-MiniLM-L6-v2", "ettin": "jhu-clsp/ettin-encoder-17m"}


def fnv(s: str) -> int:
    h = 0x811C9DC5
    for ch in s:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def split_of(note_id: str) -> str:
    """The harness's split: dev or test (eval.ts, splitOf)."""
    return "dev" if fnv("affectful-eval-v1" + note_id) % 100 < 70 else "test"


def is_val(note_id: str) -> bool:
    """Within dev: 15% held back for thresholds."""
    return fnv("affectful-model-val-v1" + note_id) % 100 < 15


def load_dev() -> list[dict]:
    notes = []
    for f in sorted((ROOT / "notes").glob("*.jsonl")):
        notes += [n for n in map(json.loads, f.read_text().splitlines()) if split_of(n["id"]) == "dev"]
    for f in sorted((ROOT / "notes-dev").glob("*.jsonl")):
        notes += list(map(json.loads, f.read_text().splitlines()))
    return notes


def load_train_only() -> list[dict]:
    """eval/notes-train/: written for training alone, never tuned or graded on."""
    notes = []
    for f in sorted((ROOT / "notes-train").glob("*.jsonl")):
        notes += list(map(json.loads, f.read_text().splitlines()))
    return notes


def char_spans(text: str, phrase: str) -> list[tuple[int, int]]:
    out, at = [], text.find(phrase)
    while at >= 0:
        out.append((at, at + len(phrase)))
        at = text.find(phrase, at + 1)
    return out


def encode(tok, notes: list[dict], max_len: int):
    enc = tok([n["text"] for n in notes], truncation=True, max_length=max_len, padding="max_length", return_offsets_mapping=True, return_tensors="pt")
    areas = torch.zeros((len(notes), len(AREAS)))
    tags = torch.full((len(notes), max_len), -100, dtype=torch.long)
    for i, n in enumerate(notes):
        spans = []
        for a in n["areas"]:
            if a["name"] not in AREAS:
                continue
            areas[i, AREAS.index(a["name"])] = 1
            for p in a["phrases"]:
                spans += [(s, e, a["name"]) for s, e in char_spans(n["text"], p)]
        for t, (s, e) in enumerate(enc["offset_mapping"][i].tolist()):
            if s == e:  # special or padding token
                continue
            tags[i, t] = 0
            for (ss, se, name) in spans:
                if s >= ss and e <= se:
                    first = s == ss or (t > 0 and enc["offset_mapping"][i][t - 1].tolist()[1] <= ss)
                    tags[i, t] = TAGS.index(("B-" if first else "I-") + name)
                    break
    return enc["input_ids"], enc["attention_mask"], areas, tags


class Reader(nn.Module):
    def __init__(self, base: str):
        super().__init__()
        self.encoder = AutoModel.from_pretrained(base)
        hidden = self.encoder.config.hidden_size
        self.areas = nn.Linear(hidden, len(AREAS))
        self.tags = nn.Linear(hidden, len(TAGS))

    def forward(self, input_ids, attention_mask):
        h = self.encoder(input_ids=input_ids, attention_mask=attention_mask).last_hidden_state
        mask = attention_mask.unsqueeze(-1).float()
        pooled = (h * mask).sum(1) / mask.sum(1).clamp(min=1)
        return self.areas(pooled), self.tags(h)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="minilm", choices=BASES)
    ap.add_argument("--epochs", type=int, default=20)
    ap.add_argument("--max-len", type=int, default=96)
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()
    random.seed(args.seed), np.random.seed(args.seed), torch.manual_seed(args.seed)

    notes = load_dev()
    train = [n for n in notes if not is_val(n["id"])]
    val = [n for n in notes if is_val(n["id"])]
    # Training-only notes (eval/briefs/): added after the split, so the tuning ids never change.
    train += load_train_only()
    print(f"dev notes: {len(notes)} (train {len(train)}, threshold-tuning {len(val)}); test notes never read")

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    base = BASES[args.base]
    tok = AutoTokenizer.from_pretrained(base)
    model = Reader(base).to(device)
    ids, mask, areas, tags = encode(tok, train, args.max_len)

    # The pretrained encoder learns slowly; the two new heads learn fast (they start from nothing).
    opt = torch.optim.AdamW(
        [
            {"params": model.encoder.parameters(), "lr": 5e-5},
            {"params": list(model.areas.parameters()) + list(model.tags.parameters()), "lr": 1e-3},
        ],
        weight_decay=0.01,
    )
    bce, ce = nn.BCEWithLogitsLoss(), nn.CrossEntropyLoss(ignore_index=-100)
    batch = 32
    for epoch in range(args.epochs):
        model.train()
        order = torch.randperm(len(train))
        total = 0.0
        for b in range(0, len(train), batch):
            idx = order[b : b + batch]
            a_logits, t_logits = model(ids[idx].to(device), mask[idx].to(device))
            loss = bce(a_logits, areas[idx].to(device)) + ce(t_logits.reshape(-1, len(TAGS)), tags[idx].to(device).reshape(-1))
            opt.zero_grad()
            loss.backward()
            opt.step()
            total += loss.item() * len(idx)
        print(f"epoch {epoch + 1}: loss {total / len(train):.4f}")

    # Export: input_ids, attention_mask -> area probabilities, tag logits. Then int8.
    OUT.mkdir(exist_ok=True)
    model.eval().to("cpu")

    class Export(nn.Module):
        def __init__(self, m):
            super().__init__()
            self.m = m

        def forward(self, input_ids, attention_mask):
            a, t = self.m(input_ids, attention_mask)
            return torch.sigmoid(a), t

    dummy = tok(["slept badly, rain all day"], return_tensors="pt", padding="max_length", max_length=args.max_len, truncation=True)
    fp32 = OUT / "reader.onnx"
    torch.onnx.export(
        Export(model),
        (dummy["input_ids"], dummy["attention_mask"]),
        str(fp32),
        input_names=["input_ids", "attention_mask"],
        output_names=["areas", "tags"],
        dynamic_axes={"input_ids": {0: "b", 1: "n"}, "attention_mask": {0: "b", 1: "n"}, "areas": {0: "b"}, "tags": {0: "b", 1: "n"}},
        opset_version=17,
        dynamo=False,
    )
    from onnxruntime.quantization import QuantType, quantize_dynamic

    int8 = OUT / "reader-int8.onnx"
    quantize_dynamic(str(fp32), str(int8), weight_type=QuantType.QInt8)
    tok.save_pretrained(str(OUT / "tokenizer"))
    (OUT / "labels.json").write_text(json.dumps({"areas": AREAS, "tags": TAGS, "base": base, "maxLen": args.max_len, "trainedAt": time.strftime("%Y-%m-%dT%H:%M:%S"), "seed": args.seed, "devNotes": len(notes), "valIds": [n["id"] for n in val]}, indent=1))
    print(f"exported {int8} ({int8.stat().st_size / 1e6:.1f} MB int8; fp32 {fp32.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
