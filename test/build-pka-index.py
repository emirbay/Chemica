"""Rebuild the neutral reference graph index after editing src/pka-data.js."""
import json
import subprocess
from pathlib import Path
from rdkit import Chem

root = Path(__file__).resolve().parents[1]
js = "import { references } from './src/pka-data.js'; console.log(JSON.stringify(references))"
rows = json.loads(subprocess.check_output(['node','--input-type=module','-e',js], cwd=root))
index = {}
# Histidine can be drawn with the imidazole proton on either nitrogen.
rows.append(dict(name="Histidine (alternate)", smiles="N[C@@H](Cc1c[nH]cn1)C(=O)O", pKa=[]))
for row in rows:
    mol = Chem.MolFromSmiles(row['smiles'])
    assert mol and row['name'] not in index and row['pKa']==sorted(row['pKa'])
    # Store the atomic number, H count, formal charge and links to previous atoms. Use 4 for aromatic.
    graph = []
    for atom in mol.GetAtoms():
        i = atom.GetIdx()
        links = [[b.GetOtherAtomIdx(i), 4 if b.GetIsAromatic() else int(b.GetBondTypeAsDouble())]
                 for b in atom.GetBonds() if b.GetOtherAtomIdx(i)<i]
        graph.append([atom.GetAtomicNum(), atom.GetTotalNumHs(), atom.GetFormalCharge(), *links])
    index[row['name']] = graph
out = root / 'src/pka-index.json'
out.write_text('{\n' + ',\n'.join('  '+json.dumps(k)+': '+json.dumps(v,separators=(',', ':')) for k,v in index.items())+'\n}\n')
print(len(index), 'reference graphs (includes one histidine alias)')
