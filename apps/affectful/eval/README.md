# Notes for grading readers

Affectful suggests what a note mentions only where a reader has earned it. This folder holds synthetic notes labelled with the areas they mention, and a harness that grades any reader against them, so an area is suggested only once it's right 19 times in 20.

- `labelling-guide.md`: what counts as a mention, the rulings for hard cases, and the file format.
- `notes*/`: synthetic first-person notes, each with its areas, the exact phrases behind them, and `not` for hard negatives. No real person's notes: AI models wrote the notes and labelled them, working from the labelling guide.
- `../src/lib/areas/eval.ts`: the harness. Grades a reader, `(text) => Found[]`.
- `notes.ts`: loads the sets by role.
- `model/`: trains the small note model (`uv run python train.py`, to `model/out/`, git-ignored).
- `model-reader.ts`, `jev-reader.ts`, `clef-reader.ts`: the model, and models on Workers AI, as readers for the harness.

The runs write their reports here (`report*.md`, git-ignored): run them to see the numbers.

## The sets

| Folder | Role |
|---|---|
| `notes/` | The first writers' notes, split by a seeded hash of the id: about 70% dev, 30% test |
| `notes-dev/` | Messier notes, dev only |
| `notes-test/` | Messier notes, test only |
| `notes-tune/` | For picking thresholds, never for training |
| `notes-train/` | Training only: never tuning, never held out |
| `notes-fresh/` | Held out |
| `notes-fresh-2/` | Sealed, and kept out of the repo so they stay unseen: only its README is here |
| `notes-handwritten/` | Empty: for donated notes, with consent |
| `notes-hand/` | Git-ignored: your own check-ins, imported locally (`pnpm eval:import-hand`), never committed |

Nobody, human or agent, reads test or held-out notes while building a reader. A held-out set that has informed too many choices moves to tuning, and a sealed set takes its place.

## The harness

Per area, `grade()` reports:
- precision, with its 95% Wilson lower bound;
- recall;
- how often hard negatives fooled the reader;
- span exact-match.

Overall, it reports the abstain rate and wrong suggestions per 100 notes. `cutNotes()` grades the same notes cut off at 25%, 50% and 75% of their words, for a reader that suggests while someone is still typing.

**The bar:** at least 19 in 20 right, on at least 60 shown, pooled across held-out notes.

`pnpm --filter affectful eval` checks the sets themselves: every line parses, every id is unique, every area is one of Affectful's, and every phrase appears in its note word for word.

## Before trusting the numbers

The labels were written by model sessions from the guide, one labeller per note. A person should label a random sample from the guide alone first. An area whose agreement (kappa) is under 0.6 stays picker-only, whatever it scores.
