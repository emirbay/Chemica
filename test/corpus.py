"""Round-trips real .mrv files through the editor and lets RDKit compare before/after.
usage: python3 test/corpus.py <folder with .mrv files>"""
import sys, glob, os, collections
sys.path.insert(0, os.path.dirname(__file__))
from server import serve
from playwright.sync_api import sync_playwright
from rdkit import Chem, RDLogger
from rdkit.Chem import rdChemReactions as R
RDLogger.DisableLog('rdApp.*')
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def canon(m):
    if m is None: return None
    m = Chem.Mol(m)
    for a in m.GetAtoms():
        for k in list(a.GetPropsAsDict()): a.ClearProp(k)
    try: m = Chem.RemoveHs(m)
    except Exception: pass
    return Chem.MolToSmiles(m)
def groups(m): return sorted((str(g.GetGroupType()), len(g.GetAtoms())) for g in m.GetStereoGroups()) if m else None
def mrv(t):
    try: return Chem.MolFromMrvBlock(t)
    except Exception: return None
def rx(t, f):
    try: r = f(t)
    except Exception: return None
    if r is None: return None
    return tuple(tuple(sorted(canon(m) for m in side)) for side in (r.GetReactants(), r.GetProducts()))
files = sorted(f for f in glob.glob(sys.argv[1] + '/*.mrv') if 'expected' not in f)
only = sys.argv[2:] 
srv = serve(8124, root)
res = collections.defaultdict(list)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.goto('http://127.0.0.1:8124/test/host.html')
    pg.evaluate("async()=>{window.s=await MarvinJSUtil.getEditor('#sketch')}")
    for f in files:
        n = os.path.basename(f)
        if only and n not in only: continue
        src = open(f, encoding='utf-8').read()
        isrx = '<reaction' in src
        ref = rx(src, R.ReactionFromMrvBlock) if isrx else mrv(src)
        o = pg.evaluate("""async([src])=>{ s.clear(); const o={};
          try{ await s.importStructure('mrv',src) }catch(e){ return {imp:e.message} }
          try{ o.mrv=await s.exportStructure('mrv'); o.mol=await s.exportStructure('mol:V3') }catch(e){ o.exp=e.message } return o}""", [src])
        if 'imp' in o: res['refused on import'].append((n, o['imp'][:110], 'rdkit reads' if ref else 'rdkit rejects too')); continue
        if 'exp' in o: res['refused on export'].append((n, o['exp'][:110])); continue
        if ref is None: res['accepted, rdkit cannot judge'].append((n,)); continue
        if isrx:
            a, c = rx(o['mrv'], R.ReactionFromMrvBlock), rx(o['mol'], R.ReactionFromRxnBlock); want = ref; ok = a == want
            res['match' if ok else 'MISMATCH'].append((n, str(want)[:150], str(a)[:150]) if not ok else (n,)); continue
        want = canon(ref); a = mrv(o['mrv']); c = Chem.MolFromMolBlock(o['mol'])
        ga, gw = groups(a), groups(ref)
        if canon(a) == want and canon(c) == want: res['match' if ga == gw or not gw else 'STEREO GROUP DIFFERS'].append((n,) if ga == gw or not gw else (n, str(gw), str(ga)))
        else: res['MISMATCH'].append((n, 'want ' + str(want), 'mrv  ' + str(canon(a)), 'mol  ' + str(canon(c))))
    b.close()
for k, v in res.items():
    print(f'== {k}: {len(v)}')
    if k != 'match':
        for x in v: print('  ', '\n       '.join(x))
