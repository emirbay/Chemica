"""Damages valid files at random and checks that the editor either refuses them or still reads the same molecule.
usage: python3 test/fuzz.py <folder with .mol/.mrv files> [number of damaged files]"""
import sys, os, glob, random, re, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from server import serve
from playwright.sync_api import sync_playwright
from rdkit import Chem, RDLogger
RDLogger.DisableLog('rdApp.*'); random.seed(1)
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); N = int(sys.argv[2]) if len(sys.argv) > 2 else 1500
def read(t, f):
    try: m = Chem.MolFromMrvBlock(t) if f == 'mrv' else Chem.MolFromMolBlock(t)
    except Exception: return None
    return Chem.MolToSmiles(m) if m else None
base = []
for s in ('CC(=O)Oc1ccccc1C(=O)O', 'C[C@H](O)[C@@H](N)C(=O)O', 'CC(=O)[O-].[Na+]', '[13CH3]C/C=C/C', 'C[N+](C)(C)CC(=O)[O-]'):
    from rdkit.Chem import AllChem
    m = Chem.MolFromSmiles(s); AllChem.Compute2DCoords(m); base += [('mol', Chem.MolToMolBlock(m)), ('mol', Chem.MolToV3KMolBlock(m)), ('mrv', Chem.MolToMrvBlock(m))]
for p in sys.argv[1].split(','):
    for g in sorted(glob.glob(p + '/*.mrv'))[:60] + sorted(glob.glob(p + '/*.mol'))[:60]:
        t = open(g, errors='replace').read()
        if len(t) < 30000 and 'expected' not in g and '<reaction' not in t: base.append((g[-3:], t))
def hurt(f, t):
    L = t.split('\n'); k = random.choice(['cut', 'dropline', 'dupline', 'swap'] if f == 'mol' else ['cut', 'rename', 'renameattr', 'dropattr', 'droptag'])
    if k == 'cut': return k, t[:random.randrange(len(t) // 5, len(t))]
    i = random.randrange(3, max(4, len(L) - 1))
    if k == 'dropline': return k, '\n'.join(L[:i] + L[i + 1:])
    if k == 'dupline': return k, '\n'.join(L[:i] + [L[i]] + L[i:])
    if k == 'swap':
        j = min(len(L) - 1, i + 1); L[i], L[j] = L[j], L[i]; return k, '\n'.join(L)
    if k == 'rename':
        n = random.choice(re.findall(r'<(\w+)', t)); return k + ' ' + n, re.sub(rf'(</?){n}\b', rf'\1{n}x', t)
    a = random.choice(list(re.finditer(r'\s(\w+)="[^"]*"', t)))
    if k == 'renameattr': return k + ' ' + a[1], t[:a.start(1)] + a[1] + 'x' + t[a.end(1):]
    if k == 'dropattr': return k + ' ' + a[1], t[:a.start()] + t[a.end():]
    a = random.choice(list(re.finditer(r'<(\w+)[^>]*/>', t)) or [a]); return k + ' ' + a[1], t[:a.start()] + t[a.end():]
C = collections.Counter(); bad = collections.defaultdict(list); serve(8250, root)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.goto('http://127.0.0.1:8250/test/host.html'); pg.evaluate("async()=>{window.s=await MarvinJSUtil.getEditor('#sketch')}")
    GO = "async t=>{s.clear();await s.importStructure('smiles','CCO');try{await s.importStructure(null,t)}catch(e){return ['refused',await s.exportStructure('smiles')]}return ['read',s.isEmpty()?'':await s.exportStructure('mol:V3').catch(e=>'ERR')]}"
    ok = []
    for f, t in base:
        r = pg.evaluate(GO, t); w = read(t, f)
        if r[0] == 'read' and w and read(r[1], 'mol') == w: ok.append((f, t, w))
    print(len(ok), 'of', len(base), 'files usable as a starting point')
    for _ in range(N):
        f, t, w = random.choice(ok); k, h = hurt(f, t)
        if h == t: continue
        r = pg.evaluate(GO, h)
        if r[0] == 'refused': C['refused'] += 1; (r[1] in ('CCO', 'OCC', 'C(O)C')) or bad['DRAWING TOUCHED'].append(k); continue
        g = read(r[1], 'mol'); 
        if g == w: C['read, same molecule'] += 1; continue
        raw = lambda t: (lambda m: Chem.MolToSmiles(m) if m else None)(Chem.MolFromMolBlock(t, sanitize=False))
        same = g is not None and g == read(h, f) or f == 'mol' and raw(h) is not None and raw(h) == raw(r[1])  # still a valid file, just of another molecule: nobody can notice
        if not r[1]: bad['CLEARED'].append((k, w)); C['CLEARED'] += 1
        else: C['valid file of another molecule' if same else 'DIFFERENT']  += 1; same or bad['DIFFERENT'].append((f, k, w[:60], str(g)[:60]))
    b.close()
print(dict(C))
for k, v in bad.items():
    print(k, len(v)); [print('   ', x) for x in v[:25]]
sys.exit(1 if bad else 0)
