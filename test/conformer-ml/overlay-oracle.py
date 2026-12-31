"""Independently fit the two P–N rings whose aromaticity differs by toolkit.
Retain every bond order except within the alternating P–N ring. Enumerate all
element-preserving bijections, preserve tetrahedral signs and allow SO(3) only.
"""
from pathlib import Path
import gzip, json, sys
import numpy as np
from rdkit import Chem

root, out = map(Path,sys.argv[1:3])
panel=json.loads((root/'panel.json').read_text())
refs=Chem.SDMolSupplier(str(root/'references.sdf'))
def stereo(m):
    Chem.RemoveStereochemistry(m)
    Chem.AssignStereochemistryFrom3D(m,replaceExistingTags=True)
    return m
def edges(m):
    def kind(b):
        if b.IsInRing() and {b.GetBeginAtom().GetSymbol(),b.GetEndAtom().GetSymbol()}=={'P','N'}:
            return 'PN'
        return b.GetBondTypeAsDouble()
    return {tuple(sorted([b.GetBeginAtomIdx(),b.GetEndAtomIdx()])):kind(b) for b in m.GetBonds()}
def score(m,ref):
    p=m.GetConformer().GetPositions()
    q=ref.GetConformer().GetPositions()
    p-=p.mean(0)
    q-=q.mean(0)
    centers=[[n.GetIdx() for n in a.GetNeighbors()] for a in m.GetAtoms() if a.GetChiralTag()!=Chem.ChiralType.CHI_UNSPECIFIED]
    assert len(centers) in (2,3) and all(len(c)==4 for c in centers)
    def signs(x):
        return np.sign([np.linalg.det(x[c[1:]]-x[c[0]]) for c in centers])
    params=Chem.AdjustQueryParameters.NoAdjustments()
    params.makeBondsGeneric=True
    query=Chem.AdjustQueryProperties(m,params)
    e=edges(m)
    dest=edges(ref)
    best=np.inf
    for match in ref.GetSubstructMatches(query,uniquify=False,maxMatches=10001):
        if {tuple(sorted([match[i],match[j]])):v for (i,j),v in e.items()}!=dest:continue
        y=q[list(match)]
        if not np.array_equal(signs(p),signs(y)):continue
        u,_,vh=np.linalg.svd(p.T@y)
        if np.linalg.det(u@vh)<0:u[:,-1]*=-1
        best=min(best,np.sqrt(np.sum((p@u@vh-y)**2)/len(p)))
    assert np.isfinite(best)
    return float(best)
results={}
for cod in ['4312079','2104368']:
    idx=next(i for i,r in enumerate(panel) if r['cod']==cod)
    ref=stereo(refs[idx])
    assert ref.GetProp('COD Number')==cod
    ids=json.loads((root/'orders'/(cod+'.json')).read_text())['current']['energy']
    with gzip.open(root/'samples'/(cod+'.gz')) as f:
        candidates=json.load(f)['candidates']
    results[cod]={c['attempt']:score(stereo(Chem.MolFromMolBlock(c['molfile'])),ref) for c in candidates if c['attempt'] in ids}
out.mkdir(exist_ok=True,parents=True)
(out/'pn-control.json').write_text(json.dumps(results,indent=2)+'\n')
print(sum(len(v) for v in results.values()),'independent alternate ring comparisons')
