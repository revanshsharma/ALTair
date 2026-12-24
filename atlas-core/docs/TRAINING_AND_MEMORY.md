# Memory and future training

This document describes how Atlas keeps what it remembers apart from what it might learn from, and the pipeline planned for training an Atlas model later. The training pipeline is partly built (candidate storage, human review, export). Training itself is not built.

## Two separate things

| | Memory | Training data |
|---|---|---|
| What it is | Things the user asked to remember, or notes the user saved | Example conversations used to teach a model |
| Where it lives | `memory_items` table | `training_candidates` table, then exported files |
| Who decides | The user saves or deletes it | A person reviews and approves each example |
| Used when | Each chat, if memory use is allowed | Only when a model is trained, offline |
| Can be deleted | Yes, through the API | Yes, by rejecting or removing the candidate |

Memory is never written into training files automatically. Training examples are never read back into memory.

## Memory

- Kinds: `preference`, `fact`, `note`.
- Each item can be tagged and can belong to one chat session or to all sessions.
- Items marked `sensitive` are never sent to any model, even when memory use is on.
- Preferences are always included in chat instructions when memory is used. Other items are included when their words overlap the message.
- Each memory write is recorded in the audit log.

## Training candidates

- Off by default. Turned on only by `COLLECT_TRAINING_CANDIDATES=true` in the server configuration. The API cannot switch it on.
- When on, each successful chat turn stores the user message, the reply, the provider, the instruction version and the status `pending`.
- Review: a person sets each candidate to `approved` or `rejected`. Nothing is exported without approval.

## Export

```bash
python -I scripts/export_training.py --database-url "$DATABASE_URL" --out-dir data/exports
```

Writes one file named `atlas_approved_<timestamp>.jsonl`. Each line is:

```json
{"messages": [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}],
 "meta": {"candidate_id": 1, "source_provider": "ollama", "system_prompt_version": "2026-12-24.1", "reviewed_at": "..."}}
```

Only approved candidates are written. Rejected and pending ones are left out. The script prints how many examples it wrote.

## Versioned instructions

The base instructions carry a version string (`SYSTEM_PROMPT_VERSION`). Every chat reply reports the version it used, and every exported example records it. When the instructions change, the version changes too, so training and evaluation can be tied to a known set of instructions.

## Planned pipeline (not built yet)

1. Collect: candidates from real use, with collection switched on.
2. Review: a person approves or rejects each one. A review screen is planned.
3. Clean: remove personal data, secrets and duplicates before training. This step is not built.
4. Split: keep a held-out set of examples for evaluation. Not built.
5. Evaluate: run a fixed set of questions against each model and compare answers. Not built.
6. Train: fine-tune an open model on the approved set, on separate hardware. Not built.
7. Compare and approve: the new model is used only if it beats the current one on the held-out set and a person approves it. Not built.

Readiness today: the data is stored with its source and version, approvals are recorded, and export works. What is missing is the cleaning, the split, the evaluation, and the training step itself.

## Claude and training

Connecting Claude does not train Atlas. Claude is an external provider that answers requests, and it can be used as a development assistant. Its answers enter the training data only in the same way as any other answer: stored as candidates, reviewed, and approved by a person. Nothing is trained from Claude automatically.

## The Atlas model today

The `atlas_custom` provider is a placeholder. It has no trained weights and refuses to answer with a clear "not trained yet" message. It exists so the rest of the system can be built and tested against the same interface that a real model will use.
