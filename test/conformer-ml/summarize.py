"""Aggregate only complete experiments. A failed prediction counts as a miss.
Optionally compare a frozen run against the later stereo-guard replay.
"""
from pathlib import Path
from hashlib import sha256
from collections import Counter
import csv, json, sys
import numpy as np

root=Path(sys.argv[1])
replay='--replay' in sys.argv
output=root/('release' if replay else 'original')
output.mkdir(exist_ok=True)
load=lambda path: json.loads(path.read_text())
panel=load(root/'panel.json')
assert len(panel)==5000
assert sha256((root/'panel.json').read_bytes()).hexdigest()=='bc6a503695dd28e296ab9f3e64199c302e81beef682338299e626581fdb86d86'
affected=set()
if replay:
    affected={json.loads(line)['cod'] for line in (root/'post/input.jsonl').read_text().splitlines()}
    assert len(affected)==271
    assert affected<={r['cod'] for r in panel}
labels=['prior','energy','diverse','ml']
metrics=['first','top3','top5','best']
records=[]; comparisons=[]; pose_rows=[]; changes=[]
def result(folder,cod):
    name=cod+'.json'
    order=load(folder/'orders'/name)
    score=load(folder/'scores'/name)
    if folder==root and (root/'rescore/scores'/name).exists():
        # Verification-only reruns for atom map enumeration, never optimization.
        assert order==load(root/'rescore/orders'/name)
        assert (root/'samples'/(cod+'.gz')).read_bytes()==(root/'rescore/samples'/(cod+'.gz')).read_bytes()
        assert score['errors'] and all('mapping count' in e for e in score['errors'].values())
        score=load(root/'rescore/scores'/name)
    assert order['cod']==score['cod']==cod
    return order,score

def read_budget(r,which,order,score):
    key='prior' if which=='prior' else 'current'
    budget=order.get(key,{})
    r[which+'_status']=score.get('error') or budget.get('error') or 'ok'
    if r[which+'_status']!='ok':return
    r[which+'_limit']=budget['limit']
    r[which+'_attempted']=budget['attempted']
    r[which+'_kept']=budget['kept']
    if which=='ml':r['ml_used']=int(budget['ml'] is not None)
    ids=budget['diverse'] if which=='prior' else budget[which] or budget['diverse']
    errors=sorted({score['errors'][str(k)] for k in ids if str(k) in score['errors']})
    if errors:
        r[which+'_status']=' / '.join(errors)
        return
    y=[score['rmsds'][str(k)] for k in ids]
    assert np.isfinite(y).all() and len(y)==len(set(ids))==budget['kept'] and min(y)>=0
    for metric,value in zip(metrics,[y[0],min(y[:3]),min(y[:5]),min(y)]):r[which+'_'+metric]=value
    if which in ('prior','ml'):
        for n,k in enumerate(ids):
            pose_rows.append(dict(cod=r['cod'],method=which,attempt=k,display_rank=n+1,
                energy_rank=budget['energy'].index(k)+1,diverse_rank=budget['diverse'].index(k)+1,rmsd=y[n]))

for meta in panel:
    cod=meta['cod']
    order,score=result(root,cod)
    after,check=result(root/'post',cod) if cod in affected else (order,score)
    if cod in affected and (order!=after or score!=check):changes.append(cod)
    row={**meta,'ocl_rotors':after.get('rotors'),'stereo_replay':int(cod in affected)}
    read_budget(row,'prior',order,score)
    for label in labels[1:]:read_budget(row,label,after,check)
    if 'ml_best' in row:
        assert row['energy_best']==row['diverse_best']==row['ml_best']
    row['paired']=int('prior_best' in row and 'ml_best' in row)
    if row['paired']:row['delta_first']=row['ml_first']-row['prior_first']
    records.append(row)

def save_csv(path,rows):
    with path.open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for row in rows for k in row)))
        w.writeheader()
        w.writerows(rows)
save_csv(output/'molecules.csv',records)
save_csv(output/'poses.csv',pose_rows)

def summarize(rows,label):
    valid=[r for r in rows if r[label+'_status']=='ok']
    obj=dict(n=len(rows),valid=len(valid),errors=dict(Counter(r[label+'_status'] for r in rows if r[label+'_status']!='ok')),
             kept=sum(r[label+'_kept'] for r in valid),attempted=sum(r[label+'_attempted'] for r in valid))
    if not valid:return obj
    for metric in metrics:
        x=np.array([r[label+'_'+metric] for r in valid])
        obj[metric]=dict(mean=float(x.mean()),median=float(np.median(x)),p90=float(np.quantile(x,.9)),
            hits05=int((x<=.5).sum()),hits1=int((x<=1).sum()),hits2=int((x<=2).sum()))
    return obj

def table(rows):return {k:summarize(rows,k) for k in labels}
paired=[r for r in records if r['paired']]
rng=np.random.default_rng(102)
def diff(a,b,metric):
    x,y=np.array([[r[a+'_'+metric],r[b+'_'+metric]] for r in paired]).T
    data=np.stack([y-x,100*((y<=1).astype(int)-(x<=1).astype(int))],axis=1)
    boot=np.concatenate([data[rng.integers(len(paired),size=(100,len(paired)))].mean(axis=1) for _ in range(50)])
    low,high=np.quantile(boot,[.025,.975],axis=0)
    return dict(rmsd_change=float(data[:,0].mean()),ci=[float(low[0]),float(high[0])],
        point_change=float(data[:,1].mean()),point_ci=[float(low[1]),float(high[1])],
        closer=int((y<x-1e-6).sum()),farther=int((y>x+1e-6).sum()),ties=int((abs(y-x)<=1e-6).sum()),
        gained=int(((x>1)&(y<=1)).sum()),lost=int(((x<=1)&(y>1)).sum()))

summary=dict(n=len(records),paired_n=len(paired),replayed=len(affected),changed=changes,
    ml_used=sum(r.get('ml_used',0) for r in records if r['ml_status']=='ok'),
    expanded=sum(r['ml_limit']>r['prior_limit'] for r in paired),
    all=table(records),paired=table(paired),by_rotors={},delta={})
for low,high in [(0,2),(3,5),(6,100)]:
    rows=[r for r in paired if low<=r['rotors']<=high]
    summary['by_rotors'][str(low)]=table(rows)
for a,b in [('prior','ml'),('diverse','ml'),('prior','diverse')]:
    summary['delta'][a+'-'+b]={k:diff(a,b,k) for k in metrics}
(output/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
print('Paired',len(paired),'of',len(records),' | replay',len(affected),'changed',changes)
for k,v in summary['paired'].items():
    print(k,v['kept'],'retained',[(m,round(v[m]['mean'],5),v[m]['hits1']) for m in metrics])
for k in ['prior','ml']:print('Failures',k,summary['all'][k]['errors'])
