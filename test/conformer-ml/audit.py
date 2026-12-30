"""Score a separate set of 100 untouched editor inputs. Keep timeouts and failures."""
from pathlib import Path
from hashlib import sha256
import json,sys,csv,gzip
import numpy as np
from rdkit import Chem
from align import prepare,compare

d=Path(sys.argv[1])
assert sha256((d/'panel.json').read_bytes()).hexdigest()=='089349030995f11690475b488af5cf6b78c937b01a0611bc074193d40d569fc1'
panel=json.loads((d/'panel.json').read_text())
refs=Chem.SDMolSupplier(str(d/'references.sdf'),removeHs=False)
assert len(refs)==len(panel)==100
rows=[]
for i,meta in enumerate(panel):
    with gzip.open(d/'browser'/(meta['cod']+'.gz'),'rt') as f:rec=json.load(f)
    row={**meta,'seconds':rec['seconds'],'status':rec.get('error','ok')}
    rows.append(row)
    if 'error' in rec:continue
    assert rec['unchanged']
    m=rec['model']
    assert refs[i].GetProp('COD Number')==meta['cod']
    ref=prepare(refs[i])
    assert Chem.MolToSmiles(ref)==meta['smiles']
    try:
        rmsd=[compare(ref,meta['smiles'],ref.GetConformer().GetPositions(),p) for p in m['conformers']]
    except ValueError as e:
        row['status']=str(e)
        continue
    assert not rec['different']
    row.update(kept=len(rmsd),ml_used=int(m['mlOrder'] is not None),best=min(rmsd))
    for label,idx in [('energy',range(len(rmsd))),('diverse',m['diverseOrder']),('ml',m['mlOrder'] or m['diverseOrder'])]:
        assert sorted(idx)==list(range(len(rmsd)))
        row[label+'_first']=rmsd[idx[0]]
        row[label+'_top3']=min(rmsd[j] for j in idx[:3])

with (d/'molecules.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r)))
    w.writeheader()
    w.writerows(rows)
valid=[r for r in rows if r['status']=='ok']
summary=dict(n=len(rows),valid=len(valid),poses=sum(r['kept'] for r in valid),
    ml_used=sum(r['ml_used'] for r in valid),median_seconds=float(np.median([r['seconds'] for r in rows])),
    failures={r['cod']:r['status'] for r in rows if r['status']!='ok'})
for k in ['energy_first','diverse_first','ml_first','ml_top3','best']:
    x=np.array([r[k] for r in valid])
    summary[k]=dict(mean=float(x.mean()),median=float(np.median(x)),hits1=int((x<=1).sum()))
(d/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
print(summary)
