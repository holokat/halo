# Local spam filter

The new model scores an event on the device. The existing nspam v2.4 model still scores authors for borderline replies, eligible Trending posts and non-text notifications. The original assets in `public/nspam` remain intact. See `THIRD_PARTY_NOTICES.md` for the pinned sources. A high score alone does not decide visibility. See `src/lib/halo-spam.ts` for warning protection, promotion signals and coordination checks.

## Reproduce the local run

Run from the Halo checkout. The working directory on this machine is `../work/spam`. Store raw posts outside the app and keep them out of version control. Treat text, links and tags as untrusted data. Use a new output directory for experiments you want to keep separate. Training writes into its data and run directories.

The input snapshot has the upstream `notes.jsonl`, relay samples `public`, `history`, `topics`, `audit`, `extra` and exclusion sets `ranked`, `following`, `threads`, `current`, `current-replies`, `reviewed`, `final-review`, all in JSONL format. The Python trainer uses Python 3.12 with LightGBM 4.7.0, NumPy 2.6.0 and SciPy 1.18.1. On macOS it also needs a discoverable OpenMP runtime. This machine's training environment is recorded in `../work/spam/train.sh`. No Python libraries run in the app.

```sh
D=../work/spam
python3 scripts/spam/dataset.py "$D"
node_modules/.bin/tsx scripts/spam/extract.ts "$D/data/labeled.jsonl" > "$D/run/features.jsonl"
sh "$D/train.sh"
cmp "$D/run/halo-spam-model.json" src/lib/halo-spam-model.json
node_modules/.bin/tsx scripts/spam/replay.ts "$D" labeled current current-replies ranked following threads holdout
node_modules/.bin/tsx scripts/spam/baseline.ts "$D/data/holdout.jsonl" "$D/run/old-holdout.json"
python3 scripts/spam/evaluate.py "$D" holdout
```

The replay uses the bundled model. Compare the candidate first. If it differs, test it in a separate working copy with its matching feature extractor. The labeled replay checks that JavaScript scores agree with Python. The other replays compare on and off with empty personal lists. The author comparison uses up to ten recent notes available in the replay and a 0.85 cutoff. A real account can have different history, trust and manual decisions.

## Refresh the evaluation

The read-only relay scripts use Node's WebSocket and the existing nostr-tools verifier. Use `node scripts/spam/collect.mjs PATH MODE` with a fresh path. The default follows recent public history. The modes `history`, `audit`, `extra`, `fresh`, `check` and `benchmark` sample different historical offsets. The topics script takes a new output path. The two feed samplers take a fresh directory. Relay contents change.

Freeze the model and labels before evaluation. Remove overlap by event ID, keep synthetic rows out of evaluation, and review both normal and promotional posts before viewing scores. Save the context in `data/holdout.jsonl` and the sampled events with `manual` set to 1, 0 or null and a `category` in `data/holdout-review.jsonl`. The evaluation script checks training overlap and reports unresolved cases separately. Repeated campaigns can dominate event-level results. Recheck previously unseen authors and distinct campaigns before increasing coverage or claiming a network-wide detection rate.

## Reproduce the phrase model

The second pass learns repeated phrases and link destinations from the development relay batches. It runs after the warning check and before a short reply is handed to the coordination check. A host match needs supporting words. A strong phrase match can still work after a destination changes. Personal exceptions and the off switch apply to both passes.

From the checkout, use the original labeled table plus the `fresh`, `check`, `benchmark`, `window-review` and `holdout-review` snapshots. The phrase trainer excludes the reviewed events, saved feeds, upstream corpus and evaluation batches from its positive examples. It excludes every token and host seen in the legitimate training rows from its evidence. No author keys are exported.

```sh
D=../work/spam
P="$D/improve"
python3 scripts/spam/campaigns.py "$D" "$P"
node_modules/.bin/tsx scripts/spam/train-phrases.ts "$D" "$P"
cmp "$P/run/spam-phrases.json" src/lib/halo-spam-phrases.json
HALO_SPAM_RESULTS_DIR="$P/run/verified" node_modules/.bin/tsx scripts/spam/replay.ts "$P" paired second
(cd "$D" && PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. python3 improve/summarize.py)
```

The original classifier and its saved comparison scores are in `improve/` on the M2 volume. The `comparison` and `replicate` relay modes use separate offsets. For fresh evaluations, use new output paths and freeze both sets of labels before comparison. Report the results with repeated posts collapsed as well as the per-event recall. Keep ambiguous records separate. The replay measures the event and coordinated-reply checks. It leaves borderline items visible so changes in cached author histories cannot affect the comparison.

## Reproduce the plea model

Loans, investors, prize funds and donation pleas rarely carry a link, so the promotion model lets them through. `src/lib/spam-pleas.ts` is a second, smaller model for them. It runs after the warning check. A note only reaches it when `spam-plea-features.ts` finds a request for money, and the promotion model is left exactly as it was.

`data/pleas.jsonl` has real notes labeled by hand, split by author into `train` and `heldout`. Unclear notes are left out. The rest of the training table is written by `solicitations.py`. No held-out note and no written note is counted in the results.

The labeled notes and a copy of the promotion table are in `../work/spam-pleas` on this machine.

```sh
D=../work/spam-pleas
python3 scripts/spam/pleas.py "$D" table
node_modules/.bin/tsx scripts/spam/extract-pleas.ts "$D/data/plea-table.jsonl" > "$D/run/plea-features.jsonl"
uv run --python 3.12 --with lightgbm --with numpy --with scipy python scripts/spam/pleas.py "$D" train
cmp "$D/run/halo-spam-pleas.json" src/lib/halo-spam-pleas.json
```

Add ordinary notes about the same subjects with every new kind of plea. After training, compare the decisions with the previous version on the relay samples and read every note that changed.
