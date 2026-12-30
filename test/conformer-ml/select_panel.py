"""Select the benchmark before evaluating any Chemica predictions. No coordinate optimization."""
import tarfile, hashlib, json, io, re
from pathlib import Path
from collections import Counter
from rdkit import Chem, RDLogger
from rdkit.Chem import rdMolDescriptors
RDLogger.DisableLog('rdApp.*')
import sys
from inputs import prepare
D=Path(sys.argv[1])
audit='--audit' in sys.argv
source=D/('cod-168-174.tar' if audit else 'cod-24-168.tar')
expected='2ae98ca0245d2d7132650829b4b0eadff0f31eb0f5a00c06c4b389ad9b4c8b8d' if audit else '752d9917a20fe8e6d6d3493e50aa7e59c5a1be8d52fe8ca892c45d7eeae4225e'
assert hashlib.sha256(source.read_bytes()).hexdigest()==expected
assert hashlib.sha256((D/'previous.json').read_bytes()).hexdigest()=='8f6abfd95c2ef9d7c9e28650950760ec49129b64e09c345231283ee3fad81f47'
reasons=Counter()
valid=[]
def screen(filename,data):
    if data.count(b'$$$$')!=1: return 'multiple records'
    x=next(Chem.ForwardSDMolSupplier(io.BytesIO(data),removeHs=False),None)
    if x is None or not x.GetConformer().Is3D():return 'SDF parse or missing 3D'
    def prop(k):
        return x.GetProp(k).strip() if x.HasProp(k) else ''
    cod=prop('COD Number')
    if not re.fullmatch('[0-9]{7}',cod) or not prop('DOI').startswith('10.'):return 'missing COD ID or DOI'
    if prop('C1-Problems'):return 'flagged archive issue'
    try:r,w=float(prop('R-factor all')),float(prop('Wavelength'))
    except ValueError:return 'missing diffraction metadata'
    if not (0<r<=.075 and (.70<=w<=.72 or 1.53<=w<=1.55)):return 'diffraction quality or wavelength'
    if len(Chem.GetMolFrags(x))!=1 or any(a.GetFormalCharge() or a.GetNumRadicalElectrons() or a.GetIsotope() for a in x.GetAtoms()):return 'multiple components, charge, radical or isotope'
    if not 6<=x.GetNumHeavyAtoms()<=32 or not any(a.GetSymbol()=='C' for a in x.GetAtoms()) or not all(a.GetSymbol() in 'H C N O F S P Cl Br I'.split() for a in x.GetAtoms()):return 'size or element'
    Chem.RemoveStereochemistry(x)
    Chem.AssignStereochemistryFrom3D(x,replaceExistingTags=True)
    x=Chem.RemoveHs(x)
    if x.GetNumAtoms()!=x.GetNumHeavyAtoms():return 'residual hydrogen'
    key=Chem.MolToInchiKey(x).split('-')[0]
    if key!=Path(filename).stem.split('-')[0]:return 'connectivity key mismatch'
    if any(a.GetSymbol()=='N' and a.GetChiralTag()!=Chem.ChiralType.CHI_UNSPECIFIED for a in x.GetAtoms()):return 'stereogenic N'
    smi=Chem.MolToSmiles(x,isomericSmiles=True)
    m=Chem.MolFromSmiles(smi)
    if not m or Chem.MolToSmiles(m)!=smi:return 'unstable graph'
    if any(c.specified==Chem.StereoSpecified.Unspecified for c in Chem.FindPotentialStereo(x)):return 'unspecified stereo'
    # Very short contacts and extremely long bonds can indicate partial occupancy or disorder.
    distmat=Chem.Get3DDistanceMatrix(x)
    for i in range(x.GetNumAtoms()):
        for j in range(i):
            dist=distmat[i,j]
            if not dist>=1 or (x.GetBondBetweenAtoms(i,j) and dist>2.35):return 'suspect distance'
    valid.append((dict(cod=cod,doi=prop('DOI'),smiles=smi,key=key,atoms=x.GetNumAtoms(),rotors=rdMolDescriptors.CalcNumRotatableBonds(x),r=r,wavelength=w,source=filename),data))
    return 'eligible'
# Take unique molecules in archive order. Separation is by paper and
# connectivity. No outputs from generation or fitting enter selection.
prev=json.loads((D/'previous.json').read_text())
if audit:
    for name in ['panel','torsions']:
        prev.extend(json.loads((D/(name+'.json')).read_text()))
    assert len(prev)==7624
    D=D/'audit'
    D.mkdir(exist_ok=True)
seen={s[k] for s in prev for k in ['key','cod']}
papers={s['doi'].lower() for s in prev}
panel=[];torsions=[]
with source.open('rb') as f, (D/'input.jsonl').open('w') as requests, (D/'references.sdf').open('wb') as refs, (D/'torsions.sdf').open('wb') as tors:
    f.seek(1024 if audit else 2048)
    size=source.stat().st_size
    while f.tell()+512<=size:
        header=f.read(512)
        entry=tarfile.TarInfo.frombuf(header,'utf8','strict')
        if f.tell()+entry.size>size:break
        if entry.isfile() and entry.name.endswith('.sdf'):
            n=len(valid)
            reasons[screen(entry.name,f.read(entry.size))]+=1
            if len(valid)>n:
                item,raw=valid.pop()
                if item['doi'].lower() not in papers and item['key'] not in seen and item['cod'] not in seen:
                    papers.add(item['doi'].lower())
                    seen.update([item['cod'],item['key']])
                    if len(panel)<(100 if audit else 5000):
                        panel.append(item)
                        refs.write(raw)
                        print(json.dumps(prepare(item),separators=(',',':')),file=requests)
                        if audit and len(panel)==100:break
                        if len(panel)%50==0: requests.flush()
                        if len(panel)%500==0:print('reserved',len(panel),flush=True)
                    else:
                        torsions.append(item)
                        tors.write(raw)
        else:f.seek(entry.size,1)
        f.seek((-entry.size)%512,1)
print(reasons,len(panel),len(torsions))
assert (len(panel),len(torsions))==((100,0) if audit else (5000,1974))
for name,items in [('panel',panel),('torsions',torsions)]:
    if not items:continue
    (D/(name+'.json')).write_text(json.dumps(items,indent=2))
    print(name,hashlib.sha256((D/(name+'.json')).read_bytes()).hexdigest())
print('tar',hashlib.sha256(source.read_bytes()).hexdigest())
