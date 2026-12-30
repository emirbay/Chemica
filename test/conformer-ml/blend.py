"""Calibrate a compromise between ranking and diversity on held-out folds only."""
from pathlib import Path
import json,sys
from collections import defaultdict
import numpy as np

d=Path(sys.argv[1])
records=json.loads((d/'training.json').read_text())
scores=np.loadtxt(d/'cv-scores.csv')
groups=defaultdict(list)
for i,r in enumerate(records):groups[r['cod']].append(i)
def parts(idx):
    fields=[records[i]['features'] for i in idx]
    prior=np.array([f['energy']+1.5*f['meanDistance']-.75*f['radius'] for f in fields])
    return prior,scores[idx],np.array([records[i]['distance'] for i in idx]),np.array([records[i]['rmsd'] for i in idx])
data=[parts(ii) for ii in groups.values()]

def evaluate(alpha,beta):
    first=[]; best=[]
    for cost,raw,dist,y in data:
        # Subtract the minimum so the coefficient has a consistent interpretation.
        score=raw-alpha*(cost-cost.min())
        selected=[]
        limit=min(len(y),3)
        for i in range(limit):
            x=score if i==0 else score+beta*np.min(dist[:,selected],axis=1)
            if i:x[selected]=-np.inf
            selected.append(np.argmax(x))
        first.append(y[selected[0]])
        best.append(min(y[selected]))
    return dict(alpha=alpha,beta=beta,first=float(np.mean(first)),hits=int(sum(v<=1 for v in first)),
        top3=float(np.mean(best)),top3_hits=int(sum(v<=1 for v in best)))
grid=[evaluate(a,b) for a in [0,.05,.1,.2,.4,.8,1.6] for b in [0,.25,.5,1,1.5,2,3]]
winner=min(grid,key=lambda x:x['first']+.5*x['top3'])
(d/'blend.json').write_text(json.dumps(dict(winner=winner,grid=grid),indent=2))
for a in sorted({r['alpha'] for r in grid}):print(min((r for r in grid if r['alpha']==a),key=lambda r:r['top3']))
print('winner',winner)
