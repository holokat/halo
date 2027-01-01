"""Compare predictions by event ID to pre-scored manual/weak labels, including abstentions."""
from collections import Counter
import json
from pathlib import Path
import sys

root = Path(sys.argv[1])
name = sys.argv[2]

def read(path):
    with path.open() as f:
        return [json.loads(line) for line in f if line.strip()]

sample = read(root/'data'/f'{name}-review.jsonl')
pred = {row['id']:row for row in read(root/'run'/f'{name}.result')}
baseline = json.loads((root/'run'/f'old-{name}.json').read_text())
assert len(set(e['id'] for e in sample)) == len(sample)
assert not {e['id'] for e in sample}.intersection(
    e['id'] for e in read(root/'data'/'labeled.jsonl') if e['split']=='train'
)

def old(e):
    return (baseline[e['pubkey']] or 0) >= .85

def event(e):
    return pred[e['id']]['hidden']

def combined(e):
    return event(e) or (pred[e['id']]['decision']=='review' and old(e))

def reply(e):
    return e['kind']==1111 or any(t and t[0]=='e' for t in e['tags'])

def results(rows):
    summary = {}
    for method in (old, event, combined):
        counts = Counter((e['manual'],method(e)) for e in rows)
        tp, fp, fn, tn = [counts[t] for t in [(1,True),(0,True),(1,False),(0,False)]]
        summary[method.__name__] = dict(
            tp=tp, fp=fp, fn=fn, tn=tn, uncertain=counts[None,False]+counts[None,True],
            uncertainHidden=counts[None,True], recall=tp/(tp+fn) if tp+fn else None,
            precision=tp/(tp+fp) if tp+fp else None)
    return summary

subsets = {'all':sample, 'replies':[e for e in sample if reply(e)],
           'standalone':[e for e in sample if not reply(e)]}
for cat in sorted({e['category'] for e in sample if e['manual']==1}):
    subsets[cat] = [e for e in sample if e['category']==cat]
print(json.dumps({k:results(v) for k,v in subsets.items()},indent=2))
