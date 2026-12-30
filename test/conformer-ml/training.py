"""Extract already measured conformer labels from the two earlier evaluations."""
from pathlib import Path
import csv, gzip, json, sys
from collections import defaultdict

output, dest = map(Path, sys.argv[1:3])
old = output/'Chemica-0.10.0/crystals'
recent = output/'Chemica-0.10.1/crystals'
labels=defaultdict(dict)
samples=[]
for folder,source in [(old,'generated'),(recent,'release'),(recent/'audit','release')]:
    for r in csv.DictReader((folder/'conformers.csv').open()):
        if r.get('version','release')!='release':continue
        assert r.get('status','ok')=='ok'
        rank=int(r.get('rank',r.get('energy_rank')))
        labels[r['cod']][rank]=[float(r['rmsd']),float(r['energy'])]
    for m in json.loads((folder/'panel.json').read_text()):
        saved=json.loads((folder/source/(m['cod']+'.json')).read_text())
        assert saved['unchanged'] and len(saved['rows'])==len(labels[m['cod']])
        for i,r in enumerate(saved['rows'],1):
            rmsd,energy=labels[m['cod']][i]
            assert abs(energy-r['energy'])<1e-5
            r['rmsd']=rmsd
        samples.append(dict(cod=m['cod'],doi=m['doi'].lower(),rows=saved['rows']))
assert len(samples)==650
assert [r['cod'] for r in samples]==[r['cod'] for r in json.loads((dest/'previous.json').read_text())]
with gzip.open(dest/'training.jsonl.gz','wt') as f:
    for s in samples:print(json.dumps(s,separators=(',',':')),file=f)
print(len(samples),'molecules',sum(len(s['rows']) for s in samples),'labeled poses')
