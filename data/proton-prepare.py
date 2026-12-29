"""Extract condition-documented 1H assignments from nmrshiftdb2. See test/proton-0.9.0.md."""
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

from rdkit import Chem, RDLogger, rdBase

SOURCE = '0e86688360e23c88ccf0eb82a1251315fa57ec6f5b376dc8886f3311793a0afe'
RDLogger.DisableLog('rdApp.*')


def metadata(fields, name, number):
    hit = re.search(r'(?:^| )' + number + r':(.*?)(?= [0-9]+:|$)', fields.get(name, ''))
    return hit[1].strip() if hit else ''


def assignments(mol, spectrum, partial=False):
    target = {a.GetIdx(): a.GetTotalNumHs(includeNeighbors=True) for a in mol.GetAtoms()
              if a.GetAtomicNum() == 6 and a.GetTotalNumHs(includeNeighbors=True)}
    rows = defaultdict(list)
    for entry in filter(None, spectrum.split('|')):
        ppm, _, pos = entry.split(';')
        if not pos.isdigit() or int(pos) >= mol.GetNumAtoms() or not -5 <= float(ppm) <= 20:
            return
        atom = mol.GetAtomWithIdx(int(pos))
        if atom.GetAtomicNum() == 1:
            if atom.GetDegree() != 1:
                return
            atom = atom.GetNeighbors()[0]
        if not atom.GetTotalNumHs(includeNeighbors=True):
            return
        if atom.GetAtomicNum() == 6:
            rows[atom.GetIdx()].append(float(ppm))
    if not rows or not set(rows) <= set(target) or (not partial and set(rows) != set(target)):
        return
    for pos, values in rows.items():
        if len(values) not in (1, target[pos]) or (target[pos] == 3 and len(set(values)) > 1):
            return
    return {i + 1: sorted(set(rows[i])) for i in sorted(rows)}


def extract(text, counts, *, candidates=False):
    for record in text.split('$$$$\n'):
        if '<Spectrum 1H ' not in record:
            continue
        fields = dict(re.findall(r'^> <([^>]+)>\n([^\n]*)', record, re.M))
        spectra = [(k.split()[-1], v) for k, v in fields.items() if k.startswith('Spectrum 1H ')]
        counts['protonFields'] += len(spectra)
        if re.search(r'<[^>]*Program>', record, re.I) or 'V2000' not in record.split('\n')[3]:
            continue
        key = fields.get('INChI key', '').split('-')[0]
        if not re.fullmatch('[A-Z]{14}', key):
            continue
        for ix, values in spectra:
            method = metadata(fields, 'Assignment Method', ix)
            if re.search(r'predict|calculat|simulat|ACD/Labs|HOSE', method, re.I):
                continue
            solvent = metadata(fields, 'Solvent', ix)
            field = metadata(fields, 'Field Strength [MHz]', ix)
            documented = (solvent not in ('', 'Unreported', 'Unknown') and
                          bool(re.fullmatch(r'[\d.]+', field)) and float(field) > 0)
            if not documented and not candidates:
                continue
            counts['documented'] += 1
            block = record[:record.index('M  END') + 6] + '\n'
            mol = Chem.MolFromMolBlock(block, removeHs=False)
            if not mol or not 2 <= mol.GetNumHeavyAtoms() <= 40 or len(Chem.GetMolFrags(mol)) != 1:
                continue
            if any(a.GetIsotope() or a.GetFormalCharge() or a.GetNumRadicalElectrons()
                   or a.GetSymbol() not in 'H C N O F P S Cl Br I Si'.split() for a in mol.GetAtoms()):
                continue
            if Chem.MolToInchiKey(mol)[:14] != key:
                continue
            sites = assignments(mol, values, partial=candidates)
            if not sites:
                continue
            counts['complete'] += 1
            evidence = bool(re.search(r'1D shift|1H|COSY|HSQC|HMQC|HMBC|NOESY|ROESY|DEPT|NMR', method, re.I))
            # Rebuild from the source graph with original one-based atom maps.
            # This avoids depending on the MOL parser's ordering of explicit H.
            graph = Chem.MolToSmiles(Chem.RemoveHs(mol), isomericSmiles=False)
            for a in mol.GetAtoms():
                a.SetAtomMapNum(a.GetIdx() + 1)
            row = dict(key=key, graph=graph, id=fields['nmrshiftdb2 ID'], spectrum=int(ix),
                       solvent=solvent, field=float(field) if documented else None, method=method,
                       evidence=evidence, sites=sites, molfile=Chem.MolToMolBlock(mol))
            if candidates:
                # Keep incomplete conditions in the audit without treating
                # them as eligible for a solvent-specific median.
                temp = metadata(fields, 'Temperature [K]', ix)
                def positive(value):
                    return float(value) if re.fullmatch(r'\d+(?:\.\d+)?', value) and float(value) > 0 else None
                row.update(documented=documented, complete=bool(assignments(mol, values)),
                           solvent=None if solvent in ('', 'Unreported', 'Unknown') else solvent,
                           field=positive(field), temperature=positive(temp),
                           peaks=sorted(float(v.split(';')[0]) for v in values.split('|') if v))
            yield row


def partition(rows):
    parent = {}

    def root(key):
        while parent.setdefault(key, key) != key:
            key = parent[key]
        return key

    for row in rows:
        parent[root('graph:' + row['graph'])] = root(row['key'])
    groups = defaultdict(list)
    for row in rows:
        groups[root(row['key'])].append(row)
    chosen = [min(group, key=lambda r: (not r['evidence'], r['id'], r['spectrum'])) for group in groups.values()]
    chosen.sort(key=lambda r: sha256(('chemica-protons-v1-' + r['key']).encode()).digest())
    # Reserve reproducible, method-documented panels. The remaining records
    # with documented solvent and field are eligible for training only.
    measured = [r for r in chosen if r['evidence']]
    size = min(len(measured) // 3, len(chosen) // 10)
    assert size > 0
    test, calibration = measured[:size], measured[size:2*size]
    reserved = {r['key'] for r in test + calibration}
    return dict(train=[r for r in chosen if r['key'] not in reserved], calibration=calibration, test=test)


if __name__ == '__main__':
    path, out = map(Path, sys.argv[1:])
    out.mkdir(exist_ok=True, parents=True)
    raw = gzip.open(path, 'rb').read() if path.suffix == '.gz' else path.read_bytes()
    if sha256(raw).hexdigest() != SOURCE:
        raise ValueError('Wrong SD source version')
    counts = Counter()
    splits = partition(list(extract(raw.decode('latin1').replace('\r', ''), counts)))
    info = dict(source=SOURCE, rdkit=rdBase.rdkitVersion, counts=counts, splits={})
    for name, rows in splits.items():
        data = ''.join(json.dumps(row, separators=(',', ':')) + '\n' for row in rows).encode()
        (out / (name + '.jsonl')).write_bytes(data)
        info['splits'][name] = dict(count=len(rows), method=sum(r['evidence'] for r in rows),
                                     sites=sum(len(r['sites']) for r in rows), sha256=sha256(data).hexdigest())
    (out / 'manifest.json').write_text(json.dumps(info, indent=2) + '\n')
    print(json.dumps(info, indent=2))
