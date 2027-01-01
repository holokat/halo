"""Train the small model for strangers asking for money.

pleas.py ROOT table   joins real notes, labeled by hand and split by author, with written ones
pleas.py ROOT train   fits on ROOT/run/plea-features.jsonl and exports halo-spam-pleas.json
"""
import json
import sys
from pathlib import Path

import solicitations

root = Path(sys.argv[1])


def table():
    with (root / 'data' / 'plea-table.jsonl').open('w') as out:
        def emit(e, source, split, y, weight):
            out.write(json.dumps(dict(content=e['content'], tags=e['tags'], source=source, split=split, y=y, weight=weight), ensure_ascii=False) + '\n')
        for line in (root / 'data' / 'pleas.jsonl').open():
            e = json.loads(line)
            emit(e, e['source'], e['split'], e['y'], e['weight'])
        # The ordinary notes of the promotion model. Its spam says nothing about pleas.
        for line in (root / 'data' / 'labeled.jsonl').open():
            e = json.loads(line)
            if not e['y'] and e['source'] != 'synthetic':
                emit(e, e['source'], e['split'], 0, 2)
        for body, tags, y, family in solicitations.examples(8000):
            emit(dict(content=body, tags=tags), 'synthetic', 'train', y, .4 if y else 1)


def train():
    import lightgbm as lgb
    import numpy as np
    from scipy.sparse import csr_matrix
    records, rows = [], []
    for record, line in zip((root / 'data' / 'plea-table.jsonl').open(), (root / 'run' / 'plea-features.jsonl').open()):
        features = json.loads(line)
        if features:
            records.append(json.loads(record))
            rows.append(features)
    y = np.array([e['y'] for e in records])
    weight = np.array([e['weight'] for e in records])
    fit = np.array([e['split'] == 'train' for e in records])
    source = np.array([e['source'] for e in records])
    count = {}
    for features, used in zip(rows, fit):
        if used:
            for key, _ in features:
                count[key] = count.get(key, 0) + 1
    columns = sorted(k for k, n in count.items() if n >= 6)
    index = {k: i for i, k in enumerate(columns)}
    data, at, offsets = [], [], [0]
    for features in rows:
        for key, value in features:
            if key in index:
                at.append(index[key])
                data.append(value)
        offsets.append(len(data))
    X = csr_matrix((np.array(data, dtype=np.float32), at, offsets), shape=(len(y), len(columns)))
    params = dict(objective='binary', learning_rate=.1, num_leaves=12, min_data_in_leaf=8, max_depth=6, feature_fraction=.5,
                  lambda_l2=1, num_threads=6, verbosity=-1, seed=27, deterministic=True, force_col_wise=True)
    model = lgb.train(params, lgb.Dataset(X[fit], label=y[fit], weight=weight[fit]), num_boost_round=110)
    score = model.predict(X)
    for name in sorted(set(source)):
        for part, mask in (('train', fit), ('held out', ~fit)):
            m = mask & (source == name)
            if m.any():
                print(name, part, 'rows', m.sum(), 'spam', y[m].sum(), *(f'>={t}: {int((m & (score >= t) & (y == 1)).sum())}+{int((m & (score >= t) & (y == 0)).sum())}' for t in (.5, .7, .85, .9)))
    forest = []
    for tree in model.dump_model()['tree_info']:
        nodes, leaves = [], []
        def flatten(node):
            if 'leaf_value' in node:
                leaves.append(round(node['leaf_value'], 6))
                return -len(leaves)
            assert node['decision_type'] == '<=' and node['missing_type'] != 'Zero'
            at = len(nodes)
            nodes.append(None)
            nodes[at] = [columns[node['split_feature']], node['threshold'], flatten(node['left_child']), flatten(node['right_child'])]
            return at
        flatten(tree['tree_structure'])
        forest.append([nodes, leaves])
    with (root / 'run' / 'halo-spam-pleas.json').open('w') as f:
        json.dump(dict(version=1, threshold=THRESHOLD, trees=forest), f, separators=(',', ':'))
        f.write('\n')


THRESHOLD = .85

if __name__ == '__main__':
    dict(table=table, train=train)[sys.argv[2]]()
