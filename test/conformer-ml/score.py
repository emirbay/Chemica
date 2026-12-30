"""Reconstruct stereochemistry and align both budgets using identical rules.
Only this step sees experimental coordinates from the validation panel.
"""
from pathlib import Path
from hashlib import sha256
import json,sys,gzip,time
from rdkit import Chem
from align import prepare, compare

d=Path(sys.argv[1])
assert sha256((d/'panel.json').read_bytes()).hexdigest()=='bc6a503695dd28e296ab9f3e64199c302e81beef682338299e626581fdb86d86'
panel=json.loads((d/'panel.json').read_text())
folder=d/'scores'
folder.mkdir(exist_ok=True)
method=(d/'orders/method.sha256').read_text()
source=sha256((d/'references.sdf').read_bytes()).hexdigest()
stamp=sha256((method+source).encode()+Path(__file__).read_bytes()+Path(__file__).with_name('align.py').read_bytes()).hexdigest()
if (folder/'method.sha256').is_file():
    assert stamp==(folder/'method.sha256').read_text(),'Scoring code or inputs changed'
(folder/'method.sha256').write_text(stamp)
refs=Chem.SDMolSupplier(str(d/'references.sdf'),removeHs=False)
assert len(refs)==len(panel)==5000

def evaluate(idx,meta,order):
    cod=meta['cod']
    if 'error' in order:return dict(cod=cod,error=order['error'])
    ref=refs[idx]
    assert ref.GetProp('COD Number')==cod
    ref=prepare(ref)
    assert Chem.MolToSmiles(ref)==meta['smiles']
    xyz=ref.GetConformer().GetPositions()
    with gzip.open(d/'samples'/(cod+'.gz'),'rt') as f: stream=json.load(f)
    candidates={r['attempt']:r for r in stream['candidates']}
    used=set()
    for budget in [order['prior'],order['current']]:
        if budget.get('error'): continue
        assert sorted(budget['energy'])==sorted(budget['diverse'])==sorted(budget['ml'] or budget['diverse'])
        assert len(set(budget['energy']))==budget['kept']
        assert max(budget['energy'])<=budget['attempted']<=budget['limit']
        used.update(budget['energy'])
    errors={}; rmsds={}
    for i in sorted(used):
        try: rmsds[i]=compare(ref,meta['smiles'],xyz,candidates[i])
        except ValueError as e: errors[i]=str(e)
    return dict(cod=cod,rmsds=rmsds,errors=errors)

last=-1;stale=0
while True:
    missing=0
    for i,row in enumerate(panel):
        path=folder/(row['cod']+'.json')
        if path.exists():continue
        order=d/'orders'/path.name
        if not order.exists():
            missing+=1
            continue
        out=evaluate(i,row,json.loads(order.read_text()))
        p=path.with_suffix('.tmp')
        p.write_text(json.dumps(out))
        p.replace(path)
    if missing!=last:print('checked',len(panel)-missing,'/',len(panel),flush=True)
    if not missing or '--watch' not in sys.argv:break
    stale=stale+1 if last==missing else 0
    if stale>60:raise TimeoutError('No new rankings for 5 minutes')
    last=missing
    time.sleep(5)
