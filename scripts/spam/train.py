"""Fit on the local labeled table, then export just the features and splits used."""
from collections import Counter
import json, re, sys
from pathlib import Path
import lightgbm as lgb
import numpy as np
from scipy.sparse import csr_matrix

root = Path(sys.argv[1])
out = root / 'run'
records = [json.loads(line) for line in (root/'data'/'labeled.jsonl').open()]
y = np.array([e['y'] for e in records])
weights = np.array([e['weight'] for e in records])
partition = np.array([e['split'] for e in records])
source = np.array([e['source'] for e in records])
train = partition=='train'
valid = partition=='validation'
freq = Counter()
positive, negative = Counter(), Counter()
for row,line in enumerate((out/'features.jsonl').open()):
    if not train[row]: continue
    keys=[k for k,v in json.loads(line)]
    freq.update(keys)
    if not y[row]: negative.update(keys)
    elif source[row] not in ['upstream','synthetic']: positive.update(keys)
# Frequent campaign vocabulary absent from legitimate training notes.
anchors = sorted(k for k,n in positive.items() if k>=128 and n>=8 and not negative[k])
# Repeated first destinations with no occurrences anywhere in negative
# training rows can corroborate a high score. Never block a host by itself.
destinations = Counter()
ordinary_hosts = set()
for row in records:
    if row['split']!='train' or row['source']=='synthetic': continue
    hosts = re.findall(r'https?://([a-z0-9.-]+)(?=[/?#\s]|$)',row['content'][:4096].lower())
    if not row['y']:
        ordinary_hosts.update(hosts)
    elif hosts and row['source']!='upstream':
        destinations[hosts[0]]+=1
shared = {'linktr.ee', 't.me', 'telegra.ph', 'pump.fun', 'x.com', 'youtube.com', 'youtu.be'}
recurring = sorted(h for h,n in destinations.items() if n>=30 and h not in ordinary_hosts|shared)
print('corroborating hosts',recurring)
columns = sorted(k for k,v in freq.items() if v>=8 or k<128)
indices = {k:i for i,k in enumerate(columns)}
json.dump(indices, (out/"columns.json").open("w"))
data, offsets, pos = [], [0], []
for line in (out/'features.jsonl').open():
    for k,v in json.loads(line):
        if k in indices:
            pos.append(indices[k])
            data.append(v)
    offsets.append(len(data))
X=csr_matrix((np.array(data,dtype=np.float32),pos,offsets), shape=(len(y),len(columns)))
print('rows, features, nnz', X.shape, X.nnz)
ds=lgb.Dataset(X[train],label=y[train],weight=weights[train],free_raw_data=False)
params=dict(objective='binary', learning_rate=.085,num_leaves=18,min_data_in_leaf=10, max_depth=7,
            feature_fraction=.72,lambda_l2=.7,num_threads=6,verbosity=-1,seed=27,deterministic=True,force_col_wise=True)
model=lgb.train(params,ds,num_boost_round=150)
model.save_model(str(out/'booster.txt'))
score=model.predict(X)
np.savetxt(out/'scores.txt',score)
print('validation top negatives',np.sort(score[valid & (y==0)])[-10:])
for t in [.5,.8,.9,.95,.98,.99,.995,.999]:
    print(t,'validation',sum(valid & (y==1) & (score>=t)),sum(valid & (y==0) & (score>=t)))
# A high threshold and a safety margin over the strongest validation negative.
cut=max(.95,float(np.max(score[valid & (y==0)])))
cut=round(cut+(1-cut)*.05,8)
print('cut',cut)
for group in sorted(set(source)):
    mask=source==group
    if group=='upstream':mask&=valid
    print(group,sum(mask & (score>=cut) & (y==1)),sum(mask & (y==1)),sum(mask & (score>=cut) & (y==0)),sum(mask & (y==0)))
# Nonnegative child = next node. Negative = -(leaf index + 1).
forest=[]
for tree in model.dump_model()['tree_info']:
    nodes, leaves=[],[]
    def flatten(node):
        if 'leaf_value' in node:
            leaves.append(round(node['leaf_value'],9))
            return -len(leaves)
        assert node['decision_type']=='<=' and node['missing_type']!='Zero'
        index=len(nodes)
        nodes.append(None)
        nodes[index]=[columns[node['split_feature']],node['threshold'],flatten(node['left_child']),flatten(node['right_child'])]
        return index
    flatten(tree['tree_structure'])
    forest.append([nodes,leaves])
with (out/'halo-spam-model.json').open('w') as f:
    json.dump(dict(version=1,threshold=cut,anchors=anchors,recurring=recurring,trees=forest), f,separators=(',',':'))
    f.write('\n')
