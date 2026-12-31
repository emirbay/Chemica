"""Extract 1D measurements as data only from the pinned nmrshiftdb2 SQL and XML snapshots."""
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

archive, out = map(Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)
sql = archive/'nmrshiftdb.sql.gz'
xml = archive/'nmrshiftdb2.xml'


def digest(path):
    h = sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()


assert digest(sql) == '14dd53d9ed5e3546742e6a9bbb5fd9af8217b5fd7c75bc59f273bf097990ffe4'
assert digest(xml) == '2c91baad858a3322f484a1c87d61910af5cf67af5223a6229b78f31f8e2ae96b'
# Read the dump as inert bytes, never execute it. Spectrum IDs are decimal.
header = re.compile(rb"\((\d+),'jcamp','jcamp(?:-dx)?','")
escape = {b'n': b'\n', b'r': b'\r', b't': b'\t', b'0': b'\x00', b'Z': b'\x1a'}
files = {}
records = 0
with gzip.open(sql) as f:
    for line in f:
        if not line.startswith(b'INSERT INTO `SPECTRUM_FILE`'):
            continue
        for m in header.finditer(line):
            records += 1
            sid = m[1].decode()
            end = line.find(b"')", m.end())
            while end >= 0 and line[end-1] == 92:
                end = line.find(b"')", end+2)
            assert end > m.end()
            body = re.sub(rb'\\(.)', lambda t: escape.get(t[1], t[1]), line[m.end():end])
            if not body.startswith(b'##TITLE'):
                print('No initial title',sid,len(body),'bytes', 'first title offset',body.find(b'##TITLE'))
                continue
            if sid in files:
                print('Repeated ID',sid, 'identical bytes',sha256(body).hexdigest()==files[sid])
            files[sid] = sha256(body).hexdigest()
            (out/(sid+'.jdx')).write_bytes(body)
print('JCAMP archive records',records,'files', len(files))
rows = []
with xml.open('rb') as f:
    block = None
    for line in f:
        if line.startswith(b'<spectrum '):
            match = re.search(rb'id="nmrshiftdb(\d+)" moleculeRef="nmrshiftdb(\d+)"', line)
            block = None
            if match and match[1].decode() in files:
                sid, mid = [v.decode() for v in match.groups()]
                block = []
        if block is None:
            continue
        block.append(line)
        if not line.startswith(b'</spectrum>'):
            continue
        text = b''.join(block)
        block = None
        nucleus = re.search(rb'name="nmr:OBSERVENUCLEUS" content="(1H|13C)"', text)
        if not nucleus or b'Program"' in text:
            continue
        peaks = sorted(set(float(p) for p in re.findall(rb'<peak xValue="([^"]+)" xUnits="units:ppm"[^>]*atomRefs="[^"]+"',text)), reverse=True)
        if peaks:
            rows.append(dict(id=sid, molecule=mid, nucleus=nucleus[1].decode(), peaks=peaks, digest=files[sid]))
print('Spectra with assigned positions',Counter(r['nucleus'] for r in rows))
(out/'index.json').write_text(json.dumps(rows, sort_keys=True))

