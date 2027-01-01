from collections import Counter
import json, sys
from pathlib import Path
import numpy as np
import lightgbm as lgb
from scipy.sparse import csr_matrix

root=Path(sys.argv[1])/'run'
model=lgb.Booster(model_file=str(root/'booster.txt'))
indices=json.load((root/'columns.json').open())
for name in sys.argv[2:]:
    data, offsets, pos=[],[0],[]
    for line in (root/(name+'.features')).open():
        for k,v in json.loads(line):
            if str(k) in indices:
                pos.append(indices[str(k)])
                data.append(v)
        offsets.append(len(data))
    X=csr_matrix((np.array(data,dtype=np.float32),pos,offsets),shape=(len(offsets)-1,len(indices)))
    np.savetxt(root/(name+'.scores'),model.predict(X))
