"""Cross-reference numbered SD spectra with CML and SQL snapshots of the same archive."""
from collections import defaultdict, Counter
import gzip
from hashlib import sha256
from importlib import import_module
import json
from pathlib import Path
import re
import sys

prepare = import_module('proton-prepare')
XML = '2c91baad858a3322f484a1c87d61910af5cf67af5223a6229b78f31f8e2ae96b'


def signature(molecule, peaks):
    return molecule, tuple(sorted(round(float(p), 5) for p in peaks))


def cml_spectra(path):
    """Match by molecule and complete ppm multiset, never by CML file order."""
    rows = defaultdict(list)
    digest = sha256()
    record = None
    with path.open('rb') as f:
        for line in f:
            digest.update(line)
            if line.startswith(b'<spectrum '):
                record = []
            if record is None:
                continue
            record.append(line)
            if not line.startswith(b'</spectrum>'):
                continue
            spectrum = b''.join(record).decode('utf8', errors='replace')
            record = None
            if 'name="nmr:OBSERVENUCLEUS" content="1H"' not in spectrum or 'Program"' in spectrum:
                continue
            sid, mid = re.search(r'id="nmrshiftdb(\d+)" moleculeRef="nmrshiftdb(\d+)"', spectrum).groups()
            values = [ppm for ppm, atoms in re.findall(r'<peak xValue="([^"]+)"[^>]*atomRefs="([^"]+)"', spectrum)
                      for _ in atoms.split()]
            rows[signature(mid, values)].append((sid, '<entry ' in spectrum))
    assert digest.hexdigest() == XML
    return rows


SQL = '14dd53d9ed5e3546742e6a9bbb5fd9af8217b5fd7c75bc59f273bf097990ffe4'


def reviewed(path):
    """Read only the metadata tables needed to distinguish measurements from calculations.
    Treat the published dump as inert data. Never execute SQL or import the database.
    """
    with path.open('rb') as raw:
        assert sha256_file(raw) == SQL
    kinds, conditions, links, spectra = {}, {}, defaultdict(set), {}
    quoted = rb"'(?:[^'\\]|\\.)*'"
    # Fields of the pinned MySQL SPECTRUM dump, up to MOLECULE_ID.
    prefix = re.compile(rb"\((\d+)," + quoted + rb",(" + quoted + rb"),'true'," + quoted +
                        rb",-?\d+,\d+,2,(?:NULL|" + quoted + rb")," + quoted + rb",(\d+),")
    with gzip.open(path) as raw:
        for line in raw:
            if line.startswith(b'INSERT INTO `CONDITION_TYPE`'):
                kinds.update(re.findall(rb"\((\d+),'[^']+','([mc])',", line))
            elif line.startswith(b'INSERT INTO `NMR_CONDITION`'):
                conditions.update(re.findall(rb"\((\d+)," + quoted + rb",(\d+),\d+\)", line))
            elif line.startswith(b'INSERT INTO `SPECTRUM`'):
                for sid, values, mid in prefix.findall(line):
                    spectra[sid] = (mid.decode(), values[1:-1].decode('latin1'))
            elif line.startswith(b'INSERT INTO `SPECTRUM_CONDITION`'):
                for sid, cond in re.findall(rb'\((\d+),(\d+)\)', line):
                    if sid in spectra:
                        links[sid].add(conditions.get(cond))
            elif line.startswith(b'CREATE TABLE `SPECTRUM_FILE`'):
                break
    assert kinds[b'4'] == b'c' and all(kinds[k] == b'm' for k in (b'1', b'2', b'3'))
    return {sid.decode(): spectra[sid] for sid, types in links.items()
            if {b'1', b'2', b'3'} <= types and all(kinds.get(t) == b'm' for t in types)}


def sha256_file(handle):
    digest = sha256()
    for chunk in iter(lambda: handle.read(1 << 20), b''):
        digest.update(chunk)
    return digest.hexdigest()


# Independent BMRB examples stay outside all partitions.
BMRB = {'OKKJLVBELUTLKV', 'LFQSCWFLJHTTHZ', 'BDERNNFJNOPAEC', 'PEDCQBHIVMGVHV', 'WRMNZCZEMHIOCP'}


def agreement(row, values):
    shifts = defaultdict(set)
    for entry in filter(None, values.split('|')):
        parts = entry.split(';')
        if len(parts) != 3 or not parts[2].isdigit():
            return False
        shifts[int(parts[2]) + 1].add(round(float(parts[0]), 5))
    return all(shifts[int(atom)] == {round(x, 5) for x in expected}
               for atom, expected in row['sites'].items())


def expand(base, candidates, links, records, out):
    counts = Counter()
    known = {key for r in base for key in (r['key'], r['graph'], r['id'])} | BMRB
    eligible = []
    baseline = {(r['id'], r['spectrum']) for r in base}
    temperatures = {}
    for r in candidates:
        if (r['id'], r['spectrum']) in baseline and r['temperature'] is not None:
            temperatures[f"{r['id']}/{r['spectrum']}"] = r['temperature']
        if any(r[k] in known for k in ('key', 'graph', 'id')):
            continue
        # Partial rows must supply experimental conditions and method. Only
        # the explicitly assigned parent sites from these rows enter the index.
        if not r['complete'] and not (r['documented'] and r['evidence']):
            continue
        matches = links.get(signature(r['id'], r['peaks']), [])
        if len(matches) != 1:
            continue
        sid, literature = matches[0]
        old = records.get(sid)
        if not old or old[0] != r['id'] or not agreement(r, old[1]):
            continue
        counts['corroborated'] += 1
        r.update(sid=sid, literature=literature)
        del r['peaks']
        eligible.append(r)
    # Collapse connected sets across either graph representation, keeping
    # the most fully documented spectrum per structure.
    parent = {}

    def root(k):
        while parent.setdefault(k, k) != k:
            k = parent[k]
        return k

    for row in eligible:
        parent[root('graph:' + row['graph'])] = root(row['key'])
    groups = defaultdict(list)
    for row in eligible:
        groups[root(row['key'])].append(row)
    rows = [min(group, key=lambda r: (not r['complete'], not r['documented'], not r['evidence'],
                                     not r['literature'], r['id'], r['spectrum'])) for group in groups.values()]
    rows.sort(key=lambda r: sha256(('chemica-091-' + r['key']).encode()).digest())
    # Lock a fresh complete-structure evaluation before generating the index.
    fresh = [r for r in rows if r['complete']][:300]
    assert len(fresh) == 300
    reserved = {r['key'] for r in fresh}
    supplement = [r for r in rows if r['key'] not in reserved]
    audit = dict(xml=XML, sql=SQL, counts=counts)
    for name, subset in [('additional', supplement), ('fresh', fresh)]:
        raw = ''.join(json.dumps(r, separators=(',', ':')) + '\n' for r in subset).encode()
        (out / (name + '.jsonl')).write_bytes(raw)
        audit[name] = dict(count=len(subset), partial=sum(not r['complete'] for r in subset),
                           sites=sum(len(r['sites']) for r in subset),
                           known=sum(r['documented'] for r in subset), sha256=sha256(raw).hexdigest())
    print(json.dumps(audit, indent=2))
    audit['temperatures'] = temperatures
    (out / 'supplement.json').write_text(json.dumps(audit, indent=2) + '\n')


if __name__ == '__main__':
    sd, cml, sql, folder = map(Path, sys.argv[1:])
    base = []
    for name in ('train', 'calibration', 'test'):
        base.extend(map(json.loads, (folder / (name + '.jsonl')).read_text().splitlines()))
    raw = gzip.open(sd, 'rb').read() if sd.suffix == '.gz' else sd.read_bytes()
    assert sha256(raw).hexdigest() == prepare.SOURCE
    pool = prepare.extract(raw.decode('latin1').replace('\r', ''), Counter(), candidates=True)
    expand(base, pool, cml_spectra(cml), reviewed(sql), folder)
