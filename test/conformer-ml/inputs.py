"""Make mapped 2D worker inputs from isomeric SMILES. Never read reference coordinates."""
from pathlib import Path
import json,sys
from rdkit import Chem
from rdkit.Chem import rdDepictor

def prepare(meta):
    m=Chem.MolFromSmiles(meta['smiles'])
    rdDepictor.Compute2DCoords(m)
    Chem.Kekulize(m,clearAromaticFlags=True)
    for a in m.GetAtoms():a.SetAtomMapNum(a.GetIdx()+1)
    return dict(cod=meta['cod'],molfile=Chem.MolToMolBlock(m,kekulize=False),
        labels=[a.GetSymbol() for a in m.GetAtoms()],
        charges=[a.GetFormalCharge() for a in m.GetAtoms()],
        isotopes=[a.GetIsotope() for a in m.GetAtoms()],
        maps=[0]*m.GetNumAtoms(),open=False,
        expectedBonds=[[b.GetBeginAtomIdx(),b.GetEndAtomIdx(),int(b.GetBondTypeAsDouble())] for b in m.GetBonds()])

if __name__=='__main__':
    root=Path(sys.argv[1])
    records=json.loads((root/'panel.json').read_text())
    with (root/'input.jsonl').open('w') as f:
        for m in records:print(json.dumps(prepare(m),separators=(',',':')),file=f)
