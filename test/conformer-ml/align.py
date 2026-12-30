# Shared reference and browser verification, independent of the JS worker.
import json
import numpy as np
from rdkit import Chem
from rdkit.Chem import rdMolAlign

def prepare(m):
    if m is None or not m.GetConformer().Is3D():raise ValueError('Invalid 3D MOL')
    Chem.RemoveStereochemistry(m)
    Chem.AssignStereochemistryFrom3D(m,replaceExistingTags=True)
    return Chem.RemoveHs(m)

def best_large_map(ref,probe,xyz,maps):
    # Avoid constructing millions of Python (index, index) tuples for
    # molecules with many equivalent terminal groups. Evaluate all maps.
    pos=probe.GetConformer().GetPositions()
    A=pos-pos.mean(0)
    B=xyz-xyz.mean(0)
    best=-np.inf
    for start in range(0,len(maps),4096):
        block=np.array(maps[start:start+4096],dtype=np.int32)
        cov=A.T@B[block]
        sv=np.linalg.svd(cov,compute_uv=False)
        sv[np.linalg.det(cov)<0,-1]*=-1
        score=sv.sum(axis=1)
        i=np.argmax(score)
        if score[i]>best:
            best=score[i]
            chosen=maps[start+i]
    expected=np.sqrt(max(0,(np.sum(A*A)+np.sum(B*B)-2*best)/len(A)))
    return [chosen],expected

def compare(ref,smiles,xyz,pose):
    probe=prepare(Chem.MolFromMolBlock(pose['molfile'],removeHs=False))
    if Chem.MolToSmiles(probe)!=smiles:raise ValueError('Connectivity or stereochemistry mismatch')
    maps=ref.GetSubstructMatches(probe,uniquify=False,useChirality=True,maxMatches=250001)
    if not maps:
        # Some alternating P=N rings have equivalent Kekulé forms which
        # RDKit's substructure matcher does not consider interchangeable.
        # Both molecules already gave the identical isomeric SMILES. Translate
        # the automorphisms of that graph back into the two MOL atom orders.
        assert Chem.MolToSmiles(ref)==Chem.MolToSmiles(probe)==smiles
        ro=json.loads(ref.GetProp('_smilesAtomOutputOrder'))
        po=json.loads(probe.GetProp('_smilesAtomOutputOrder'))
        base=Chem.MolFromSmiles(smiles)
        auto=base.GetSubstructMatches(base,uniquify=False,useChirality=True,maxMatches=250001)
        maps=[]
        for perm in auto:
            mapped=[None]*len(ro)
            for i,j in enumerate(perm):mapped[po[i]]=ro[j]
            assert sorted(mapped)==list(range(len(ro)))
            for i,j in enumerate(mapped):
                assert probe.GetAtomWithIdx(i).GetAtomicNum()==ref.GetAtomWithIdx(j).GetAtomicNum()
            for bond in probe.GetBonds():
                assert ref.GetBondBetweenAtoms(mapped[bond.GetBeginAtomIdx()],mapped[bond.GetEndAtomIdx()]) is not None
            maps.append(mapped)
    if not 0<len(maps)<=250000: raise ValueError('Atom mapping count outside 1–250000')
    expected=None
    if len(maps)>10000:maps,expected=best_large_map(ref,probe,xyz,maps)
    rmsd,T,match=rdMolAlign.GetBestAlignmentTransform(probe,ref,map=[list(enumerate(m)) for m in maps],reflect=False)
    if expected is not None:assert abs(expected-rmsd)<1e-5
    assert np.linalg.det(T[:3,:3])>0.999999 and len(match)==len(xyz)
    moved=probe.GetConformer().GetPositions()@T[:3,:3].T+T[:3,3]
    ordered=np.zeros_like(moved)
    for i,j in match:ordered[j]=moved[i]
    # Independent proper-rotation fit with the selected correspondence.
    A=ordered-ordered.mean(0)
    B=xyz-xyz.mean(0)
    U,S,Vt=np.linalg.svd(A.T@B)
    U[:,-1]*=np.linalg.det(U@Vt)
    actual=np.sqrt(np.sum((A@U@Vt-B)**2)/len(A))
    assert abs(actual-rmsd)<1e-5 and abs(np.sqrt(np.sum((ordered-xyz)**2)/len(A))-rmsd)<1e-5
    return float(rmsd)
