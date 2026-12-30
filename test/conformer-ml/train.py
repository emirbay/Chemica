"""Select a small XGBoost ensemble by grouped CV. Never read benchmark labels."""
from pathlib import Path
import json, hashlib, sys
from collections import defaultdict
import numpy as np
import xgboost as xgb

root=Path(sys.argv[1])
rows=json.loads((root/'training.json').read_text())
features=list(rows[0]['features'])
X=np.array([[r['features'][f] for f in features] for r in rows],dtype=np.float32)
y=np.array([r['rmsd'] for r in rows])
assert np.isfinite(X).all() and np.isfinite(y).all()
by_cod=defaultdict(list)
for i,r in enumerate(rows):by_cod[r['cod']].append(i)
groups=[np.array(g) for g in by_cod.values()]
assert len(groups)==650 and len(y)==4695
# All conformers of a molecule, and all molecules from one paper, stay together.
folds=np.array([int(hashlib.sha256(r['doi'].encode()).hexdigest(),16)%5 for r in rows])
eligible=[g for g in groups if len(g)>1]
def label(method):
    target=np.zeros(len(y))
    for g in eligible:
        if method=='pairwise':
            # Larger relevance means closer to the experimental pose.
            target[g]=np.maximum(0,30-np.rint(10*y[g]))
        else:
            v = y[g] if method=='relative' else np.log(.35+y[g])
            target[g]=np.mean(v)-v
    return target

def fit(method,depth,n,fold=None):
    # Rows are contiguous by molecule. Singletons cannot teach ordering.
    subset=[g for g in eligible if fold is None or folds[g[0]]!=fold]
    indices=np.concatenate(subset)
    opts=dict(nthread=2,seed=102,tree_method='hist',max_depth=depth,
              eta=.07,min_child_weight=12,reg_lambda=6,subsample=.9,
              colsample_bytree=.9,base_score=0.0,objective='reg:squarederror')
    data=xgb.DMatrix(X[indices],label=label(method)[indices],nthread=2)
    if method=='pairwise':
        opts.update(objective='rank:pairwise',lambdarank_pair_method='mean',lambdarank_num_pair_per_sample=4)
        data.set_group([len(g) for g in subset])
    else:
        data.set_weight(np.concatenate([np.full(len(g),6/len(g)) for g in subset]))
    return xgb.train(opts,data,num_boost_round=n)

def metrics(p):
    first=np.array([y[g[np.argmax(p[g])]] for g in groups])
    top3=np.array([np.min(y[g[np.argsort(-p[g],kind='stable')[:3]]]) for g in groups])
    return dict(first_mean=first.mean(),first_median=np.median(first),first_hits=int(sum(first<=1)),
                top3_mean=top3.mean(),top3_hits=int(sum(top3<=1)))

validation={name:metrics(-np.array([r[key] for r in rows])) for name,key in [('energy','rank'),('diverse','diverse')]}
print('Multi-candidate molecules',len(eligible),'training poses',sum(map(len,eligible)),flush=True)
predictions={}
for method in ['relative','log','pairwise']:
    for depth in (2,3):
        for n in (36,80):
            key=f'{method}/{depth}/{n}'
            scores=np.zeros(len(rows))
            for fold in range(5):
                model=fit(method,depth,n,fold)
                scores[folds==fold]=model.inplace_predict(X[folds==fold])
            validation[key]=metrics(scores)
            predictions[key]=scores
            print(key,validation[key],flush=True)
winner=min(predictions,key=lambda k:validation[k]['first_mean'])
method,depth,n=winner.split('/')
model=fit(method,int(depth),int(n))
print('Selected by CV mean first-choice RMSD',winner,'baselines',validation['diverse'],validation['energy'])
model.save_model(root/'xgboost.json')
(root/'training-summary.json').write_text(json.dumps(dict(winner=winner,metrics=validation,
    features=features,molecules=len(groups),eligible=len(eligible),poses=len(rows),
    training_poses=sum(map(len,eligible)),fold_sizes=[int(sum(folds==i)) for i in range(5)],
    xgboost=xgb.__version__),indent=2))
np.savetxt(root/'cv-scores.csv',predictions[winner],delimiter=',')

