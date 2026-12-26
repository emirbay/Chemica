"""API behaviour in a real browser. usage: python3 test/api.py"""
import sys, os, json, math, base64, traceback
sys.path.insert(0, os.path.dirname(__file__))
from server import serve
from playwright.sync_api import sync_playwright
from rdkit import Chem, RDLogger
from rdkit.Chem import rdMolDescriptors, Crippen, Descriptors
RDLogger.DisableLog('rdApp.*')
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
serve(8130, root); serve(8131, root)
H = 'http://127.0.0.1:8130'
can = lambda m: Chem.MolToSmiles(m) if m else None
fails = 0; n = 0
def check(name, ok, info=''):
    global fails, n
    n += 1
    if not ok: fails += 1
    print(('ok    ' if ok else 'FAIL  ') + name + ('' if ok else f'   {str(info)[:1500]}'))
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1100, 'height': 720}); ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(H + '/test/host.html')
    pg.evaluate("""async()=>{window.s=await MarvinJSUtil.getEditor('#sketch');window.w=document.getElementById('sketch').contentWindow;
      window.ev={molchange:0,selectionchange:0,undo:0,redo:0};for(const k in ev)s.on(k,()=>ev[k]++)}""")
    J = pg.evaluate
    # --- acceptance molecules from the plan, through every exchange format
    mols = {'aspirin': 'CC(=O)Oc1ccccc1C(=O)O', 'sodium acetate': 'CC(=O)[O-].[Na+]', 'lactic R': 'C[C@@H](O)C(=O)O', 'lactic S': 'C[C@H](O)C(=O)O',
            'E-butene': 'C/C=C/C', 'Z-butene': 'C/C=C\\C', '13C ethanol': '[13CH3]CO', 'radical': '[CH2]C', 'caffeine': 'Cn1cnc2c1c(=O)n(C)c(=O)n2C',
            'penicillin G': 'CC1(C)S[C@@H]2[C@H](NC(=O)Cc3ccccc3)C(=O)N2[C@H]1C(=O)O', 'cholesterol': 'C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C',
            'nitro': 'O=[N+]([O-])c1ccccc1', 'D2O': '[2H]O[2H]'}
    readers = {'mol': Chem.MolFromMolBlock, 'mol:V3': Chem.MolFromMolBlock, 'mrv': Chem.MolFromMrvBlock, 'smiles': Chem.MolFromSmiles, 'cxsmiles': Chem.MolFromSmiles, 'inchi': Chem.MolFromInchi, 'cdxml': lambda t: None}
    for name, smi in mols.items():
        want = can(Chem.MolFromSmiles(smi)); bad = []
        J("([t])=>s.importStructure('smiles',t)", [smi])
        for f in ('mol', 'mol:V3', 'mrv', 'smiles', 'cxsmiles', 'inchi'):
            t = J("([f])=>s.exportStructure(f)", [f])
            if f == 'inchi':
                if t != Chem.MolToInchi(Chem.MolFromSmiles(smi)): bad.append((f, t))
                continue
            if can(readers[f](t)) != want: bad.append((f, can(readers[f](t)), want))
            t2 = J("async([f,t])=>{s.clear();await s.importStructure(f.split(':')[0],t);return s.exportStructure('mol')}", [f, t])  # save and reopen
            if can(Chem.MolFromMolBlock(t2)) != want: bad.append((f + ' reopened', can(Chem.MolFromMolBlock(t2)), want))
            J("([t])=>s.importStructure('smiles',t)", [smi])
        J("()=>s.clean2d()"); t = J("()=>s.exportStructure('mol')")
        if can(Chem.MolFromMolBlock(t)) != want: bad.append(('clean2d', can(Chem.MolFromMolBlock(t))))
        check('round trip: ' + name, not bad, bad)
    # wedge without chiral flag must stay as drawn
    m = Chem.MolFromSmiles('C[C@@H](O)C(=O)O'); from rdkit.Chem import AllChem; AllChem.Compute2DCoords(m)
    for flag in (0, 1):
        m.SetIntProp('_MolFileChiralFlag', flag); mb = Chem.MolToMolBlock(m)
        o = J("async([t])=>{await s.importStructure('mol',t);return [await s.exportStructure('smiles'),await s.exportStructure('mrv'),await s.exportStructure('cxsmiles'),await s.exportStructure('mol')]}", [mb])
        check(f'chiral flag {flag}: stereo stays, no racemic label', can(Chem.MolFromSmiles(o[0])) == can(m) and 'mrvStereoGroup="and' not in o[1] and '&' not in o[2], o)
    for g, tag in (('&1:1', 'and1'), ('o1:1', 'or1')):
        o = J("async([t])=>{await s.importStructure('cxsmiles',t);return s.exportStructure('mrv')}", [f'C[C@@H](O)C(=O)O |{g}|'])
        o2 = J("async([t])=>{await s.importStructure('mrv',t);return s.exportStructure('mrv')}", [o])
        check(f'enhanced stereo {tag} kept through MRV', f'mrvStereoGroup="{tag}"' in o and f'mrvStereoGroup="{tag}"' in o2, o[-600:])
    # --- reactions
    r = J("""async()=>{await s.importStructure('smiles','CC(=O)O.OCC>[H+]>CC(=O)OCC.O');const o={};for(const f of ['rxn','rxn:V3','mrv','smiles','mol'])o[f]=await s.exportStructure(f);return o}""")
    from rdkit.Chem import rdChemReactions as R
    q = R.ReactionFromMrvBlock(r['mrv']); q2 = R.ReactionFromRxnBlock(r['rxn:V3']); q3 = R.ReactionFromRxnBlock(r['rxn'])
    sides = lambda q: tuple(sorted(can(x) for x in q.GetReactants())), tuple()
    f = lambda q: (sorted(can(x) for x in q.GetReactants()), sorted(can(x) for x in q.GetProducts()))
    want = (['CC(=O)O', 'CCO'], ['CCOC(C)=O', 'O'])
    check('reaction: MRV roles', f(q) == want and q.GetNumAgentTemplates() == 1, (f(q), q.GetNumAgentTemplates()))
    check('reaction: RXN V3000 roles', f(q2) == want, f(q2)); check('reaction: RXN V2000 roles', f(q3) == want, f(q3))
    check('reaction: "mol" returns RXN', r['mol'].startswith('$RXN'), r['mol'][:60]); check('reaction: SMILES', r['smiles'].count('>') == 2, r['smiles'])
    r2 = J("async([a])=>{const o=[];for(const [f,t] of a){s.clear();await s.importStructure(f,t);o.push(await s.exportStructure('mrv'))}return o}", [[['rxn', r['rxn']], ['rxn', r['rxn:V3']], ['mrv', r['mrv']]]])
    check('reaction: reopened RXN/MRV keep roles', all(f(R.ReactionFromMrvBlock(t)) == want for t in r2), [f(R.ReactionFromMrvBlock(t)) for t in r2])
    maps = J("async()=>{await s.importStructure('smiles','[CH3:1][OH:2]>>[CH2:1]=[O:2]');return s.exportStructure('mrv')}"); check('reaction: atom maps', maps.count('mrvMap="1"') == 2 and maps.count('mrvMap="2"') == 2, maps[-700:])
    # --- errors reject and leave the drawing alone
    J("()=>s.importStructure('smiles','CCO')")
    for fmt, t in (('smiles', 'C1CC(('), ('mol', 'garbage\n\n\n  1  1 V2000\nxx'), ('mrv', '<cml><MDocument>'), ('mrv', 'nope'), ('name', 'aspirin'), (None, 'M  V30 broken V3000')):
        e = J("async([f,t])=>{try{await s.importStructure(f,t);return 'resolved'}catch(x){return ['rejected',x.message]}}", [fmt, t])
        k = J("()=>s.exportStructure('smiles')"); check(f'bad {fmt} import rejects, drawing kept', e != 'resolved' and can(Chem.MolFromSmiles(k)) == 'CCO', (e, k))
    # --- damaged files must never look like empty ones
    good = {f: J("([f])=>s.exportStructure(f)", [f]) for f in ('mol', 'mol:V3', 'mrv')}; L = good['mol'].split('\n')
    ch = lambda i, t: '\n'.join(L[:i] + [t] + L[i + 1:]); at = '<atomArray><atom id="a1" elementType="C" x2="0" y2="0"/></atomArray>'; D = '<cml><MDocument>%s</MDocument></cml>'; S = D % '<MChemicalStruct>%s</MChemicalStruct>'
    damaged = {'zero counts': ch(3, '  0  0' + L[3][6:]), 'blank counts': ch(3, '      ' + L[3][6:]), 'text counts': ch(3, 'abcdef' + L[3][6:]), 'too few atoms declared': ch(3, '  2' + L[3][3:]), 'too few bonds declared': ch(3, L[3][:3] + '  1' + L[3][6:]),
      'MRV without struct': D % f'<molecule>{at}</molecule>', 'MRV molecul': S % f'<molecul>{at}</molecul>', 'MRV atomArr': S % '<molecule><atomArr><atom id="a1" elementType="C"/></atomArr></molecule>', 'MRV second molecule damaged': S % f'<molecule>{at}</molecule><molecule><atomArr atomID="a1" elementType="C"/></molecule>', 'MRV reactants': S % f'<reaction><reactants><molecule>{at}</molecule></reactants></reaction>'}
    for f in good:
        t = good[f].rstrip(); body = t.split('\n')
        cuts = [t[:k] for k in range(len(t) // 3, len(t) - 6, 23)] if f == 'mrv' else ['\n'.join(body[:k]) for k in range(4, len(body))]
        for k, c in enumerate(cuts): damaged[f'{f} cut {k}'] = c
    bad = []
    for k, t in damaged.items():
        r = J("async([f,t])=>{let r='accepted';try{await s.importStructure(f,t)}catch(e){r='rejected'}const d=await s.exportStructure('smiles');if(d!=='CCO'&&d!=='OCC'&&d!=='C(O)C'){await s.importStructure('smiles','CCO');return r+' '+d}return r}", [None, t])
        if r != 'rejected': bad.append((k, r))
    check(f'{len(damaged)} damaged files rejected, drawing kept', not bad, bad)
    # --- stereo groups
    for g in ('&1:1', 'o1:1'):
        r = J("async([t])=>{await s.importStructure('cxsmiles',t);const o={};for(const f of ['mol','smiles','sdf','inchi','mol:V3','mrv','cxsmiles','cdxml'])o[f]=s.getExportWarnings(f).length;await s.exportStructure('mol');o.note=!!w.document.querySelector('.chemica-notice');await s.importStructure('smiles','CCO');await new Promise(r=>setTimeout(r,50));o.gone=!w.document.querySelector('.chemica-notice');o.plain=s.getExportWarnings('mol').length;return o}", [f'C[C@@H](O)C(=O)O |{g}|'])
        check(f'stereo {g}: warns only where it is lost', [r[k] for k in ('mol', 'smiles', 'sdf', 'inchi', 'mol:V3', 'mrv', 'cxsmiles', 'cdxml')] == [1, 1, 1, 1, 0, 0, 0, 0] and r['note'] and r['gone'] and r['plain'] == 0, r)
    # --- SDF: properties stay, salts stay together
    def rec(smi, props):
        m = Chem.MolFromSmiles(smi); AllChem.Compute2DCoords(m); return Chem.MolToMolBlock(m) + ''.join(f'>  <{k}>\n{v}\n\n' for k, v in props) + '$$$$\n'
    def recs(t):
        sup = Chem.SDMolSupplier(); sup.SetData(t); return [(can(m), {k: m.GetProp(k) for k in m.GetPropNames()}) if m else None for m in sup]
    P1 = [('ID', 'X-1'), ('Purity', '98.5'), ('Note', 'line 1\nline <2> & "q" \u017e')]; salt = can(Chem.MolFromSmiles('CC(=O)[O-].[Na+]'))
    sdf = {'one record': [('CCO', P1)], 'salt': [('CC(=O)[O-].[Na+]', P1)], 'three records, one a salt': [('CCO', P1), ('CC(=O)[O-].[Na+]', [('ID', 'X-2')]), ('CCN', [])], 'same properties twice': [('CCO', [('V', 'A')]), ('CCN', [('V', 'A')])], 'no properties': [('CCO', []), ('CCN', [])]}
    RT = "async([t,f])=>{await s.importStructure(f,t);const a=await s.exportStructure('sdf');await s.clean2d();return [a,await s.exportStructure('sdf'),await s.exportStructure('ket')]}"
    for name, rs in sdf.items():
        t = ''.join(rec(*r) for r in rs); want = [(can(Chem.MolFromSmiles(a)), dict(b)) for a, b in rs]
        r = J(RT, [t, 'sdf']); r2 = J(RT, [t.replace('\n', '\r\n'), None]); check('SDF: ' + name, recs(r[0]) == want and recs(r[1]) == want and recs(r2[0]) == want and 'chemica:' not in r[0] + r[1], [recs(r[0]), recs(r[1]), recs(r2[0])])
    J("()=>s.importStructure('smiles','CC(=O)[O-].[Na+]')"); r = J("()=>s.exportStructure('sdf')"); check('SDF: drawn salt is one record', recs(r) == [(salt, {})], recs(r))
    r = J("async([t])=>{await s.importStructure('sdf',t);await s.importStructure('smiles','CCN');const a=await s.exportStructure('sdf');await s.importStructure('sdf',t);s.clear();await s.importStructure('smiles','CCN');return a+await s.exportStructure('sdf')}", [rec('CCO', P1)]); check('SDF: properties go with their molecule', recs(r) == [('CCN', {})] * 2, recs(r))
    a3 = Chem.AddHs(Chem.MolFromSmiles('C[C@H](O)C(=O)O')); AllChem.EmbedMolecule(a3, randomSeed=3); a3 = Chem.RemoveHs(a3); r = J(RT, [Chem.MolToMolBlock(a3) + '>  <ID>\n3D\n\n$$$$\n', 'sdf']); check('SDF: 3D record keeps stereo and properties', recs(r[0]) == [(can(a3), {'ID': '3D'})], recs(r[0]))
    J("()=>s.importStructure('smiles','CCO')")
    r = [J("async([t])=>{await s.importStructure('sdf',t);const k=await s.exportStructure('ket');s.clear();await s.importStructure('ket',k);const a=await s.exportStructure('sdf');await s.pasteStructure('sdf',t);return a+'#####'+await s.exportStructure('sdf')}", [''.join(rec(*x) for x in rs)]).split('#####') for rs in sdf.values()]
    check('SDF: records survive KET, and pasting a second file', all(recs(a[0]) == [(can(Chem.MolFromSmiles(x)), dict(y)) for x, y in rs] and (len(recs(a[1])) == 2 * len(rs) or len(rs) == 1) for a, rs in zip(r, sdf.values())), r)
    J("()=>s.importStructure('smiles','CCO')")
    # --- damaged MRV
    S1 = '<molecule><atomArray atomID="a1" elementType="N" x2="0" y2="0"/></molecule>'
    dm = {'columns without ids': S % '<molecule><atomArray elementType="C O" x2="0 1.5" y2="0 0"/></molecule>', 'bonds without atoms': S % '<molecule><bondArray><bond atomRefs2="a1 a2" order="1"/></bondArray></molecule>', 'bond to a missing atom': S % '<molecule><atomArray atomID="a1" elementType="N" x2="0" y2="0"/><bondArray><bond atomRefs2="a1 a2" order="1"/></bondArray></molecule>', 'unknown child': D % '<Molecules><x/></Molecules>', 'atoms on molecule': S % '<molecule atomID="a1" elementType="C"/>', 'loose text': S % '<molecule><atomArray>a1 C 0 0</atomArray></molecule>', 'reaction columns': S % '<reaction><arrow/><reactantList><molecule><atomArray elementType="C"/></molecule></reactantList></reaction>', 'one of two damaged': S % (S1 + '<molecule><atomArray elementType="C" x2="3" y2="0"/></molecule>'), 'no element': S % '<molecule><atomArray><atom id="a1" x2="0" y2="0"/></atomArray></molecule>', 'only text': D % '<MTextBox id="o1"><Field name="text">hi</Field></MTextBox>', 'same id twice': S % '<molecule><atomArray atomID="a1 a1" elementType="C N" x2="0 1" y2="0 0"/></molecule>'}
    bad = [(k, r) for k, t in dm.items() for r in [J("async([t])=>{try{await s.importStructure('mrv',t);return 'accepted'}catch(e){return await s.exportStructure('smiles')}}", [t])] if r not in ('CCO', 'OCC', 'C(O)C')]; check('MRV: damaged files rejected, drawing kept', not bad, bad)
    # --- V3000 atoms and bonds in any order, with gaps in the numbers
    import random; random.seed(2); bad = []
    for smi in ('CC(=O)[O-].[Na+]', 'C[C@H](O)[C@@H](N)C(=O)O', 'C[N+](C)(C)C/C=C/[13CH3]'):
        m = Chem.MolFromSmiles(smi); AllChem.Compute2DCoords(m); T = Chem.MolToV3KMolBlock(m)
        import re as _r
        sec = lambda n: _r.search(rf'(?<=BEGIN {n}\n)(.*?)(?=M  V30 END {n})', T, _r.S)
        A = [x[7:].split(' ', 1) for x in sec('ATOM')[0].strip().split('\n')]; B = [x[7:].split(' ') for x in sec('BOND')[0].strip().split('\n')]
        num = dict(zip([a[0] for a in A], map(str, random.sample(range(1, 90), len(A))))); random.shuffle(A); random.shuffle(B)
        a2 = ''.join(f'M  V30 {num[i]} {r}\n' for i, r in A); b2 = ''.join(f'M  V30 {77 - k} {x[1]} {num[x[2]]} {num[x[3]]}' + ''.join(' ' + y for y in x[4:]) + '\n' for k, x in enumerate(B))
        h = T.replace(sec('ATOM')[0], a2).replace(sec('BOND')[0], b2)
        for t in (h, h + '>  <ID>\nx\n\n$$$$\n'):
            g = J("async([t])=>{await s.importStructure(null,t);return await s.exportStructure('mol')}", [t]); (can(Chem.MolFromMolBlock(g)) == can(m) == can(Chem.MolFromMolBlock(h))) or bad.append((smi, can(Chem.MolFromMolBlock(g))))
    check('MOL V3000: atom numbers are respected', not bad, bad)
    # --- 3D files with AND/OR groups
    bad = []
    for smi, cx in (('C[C@H](O)C(=O)O', '&1:1'), ('C[C@H](O)[C@@H](N)C(=O)O', 'o1:1,&1:3'), ('C[C@H](O)[C@@H](N)C(=O)O', '&1:1,3'), ('OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O', '&1:2,4,6,8,10'), ('[2H][C@H](O)[C@@H](F)Cl', 'o2:1,&1:3'), ('[13CH3][C@H](F)[13C@@H](O)Cl', 'a:1,&1:3')):
        ref = Chem.MolFromSmiles(f'{smi} |{cx}|'); m3 = Chem.AddHs(ref); AllChem.EmbedMolecule(m3, randomSeed=5); m3 = Chem.RemoveHs(m3); q = Chem.Mol(m3); Chem.CanonicalizeEnhancedStereo(q); want = Chem.MolToCXSmiles(q, Chem.SmilesWriteParams(), Chem.CXSmilesFields.CX_ENHANCEDSTEREO)
        t = J("async([t])=>{await s.importStructure('mol',t);return await s.exportStructure('mol:V3')}", [Chem.MolToV3KMolBlock(m3)]); g = Chem.MolFromMolBlock(t); norm = lambda x: Chem.MolToCXSmiles(x, Chem.SmilesWriteParams(), Chem.CXSmilesFields.CX_ENHANCEDSTEREO)
        def key(x):
            x = Chem.Mol(x); [a.SetAtomMapNum(0) for a in x.GetAtoms()]; kinds = {a.GetIdx(): str(gr.GetGroupType()).split('_')[-1] for gr in x.GetStereoGroups() for a in gr.GetAtoms()}; [x.GetAtomWithIdx(i).SetAtomMapNum(1 if k == 'AND' else 2) for i, k in kinds.items() if k in ('AND', 'OR')]; return Chem.MolToSmiles(x), sorted((str(gr.GetGroupType()), len(gr.GetAtoms())) for gr in x.GetStereoGroups() if 'ABS' not in str(gr.GetGroupType()))
        if key(g) != key(m3): bad.append((smi, cx, key(m3), key(g)))
    check('3D: AND/OR groups and configuration kept', not bad, bad); J("()=>s.importStructure('smiles','CCO')")
    # --- double bonds without a stated geometry stay open; stated ones and rings keep theirs
    key = lambda m: Chem.MolToInchiKey(m) if m else None
    rd = {'mol': Chem.MolFromMolBlock, 'mol:V3': Chem.MolFromMolBlock, 'sdf': lambda t: Chem.MolFromMolBlock(t.split('$$$$')[0]), 'mrv': Chem.MolFromMrvBlock, 'smiles': Chem.MolFromSmiles, 'cxsmiles': Chem.MolFromSmiles, 'inchi': Chem.MolFromInchi}
    EZ = """async([f,t])=>{const r={};await s.importStructure(f,t);const same=async n=>{r[n]=await s.exportStructure('inchikey')};await same('key');for(const f of ['mol','mol:V3','sdf','mrv','smiles','cxsmiles','inchi'])r[f]=await s.exportStructure(f);
      for(const f of ['mol','mol:V3','sdf','mrv','cxsmiles','ket','inchi','cdxml','cml']){const x=await s.exportStructure(f);await s.importStructure(f.split(':')[0],x);await same(f+' reopened')}await s.clean2d();await same('clean2d');return r}"""
    cases = ['CC=CC', 'CC=NC', 'FC=CCl', 'C/C=C/C', 'C/C=C\\C', 'C/C=C/C=CC', 'CC=CC=CC', 'CN=NC', 'CC=NO', 'C/C=N\\O', 'c1ccccc1C=Cc1ccccc1', 'C1=CC=CC=C1C=CC', 'CC(C)=CC[C@H](F)Cl', 'CC1CCC(=CC)CC1', 'C1CCC(=CC)CC1', 'C1CC=CCC1', 'C1CCCCCC=CC1', 'C1/C=C/CCCCCCCCC1', 'C1/C=C\\CCCCCCCCC1', 'F/C=C1/CCCC(Cl)C1', 'CC=C=CC', 'CC=C=C=CC', 'CC=CC.[Na+].[Cl-]', 'C%10CCCCCC=CC%10']
    bad = []
    for smi in cases:
        want = key(Chem.MolFromSmiles(smi)); r = J(EZ, ['smiles', smi])
        bad += [(smi, f, v) for f, v in r.items() if (key(rd[f](v)) if f in rd else v) != want and not ('C1/C=C' in smi and f == 'smiles')]
    check(f'double bonds: {len(cases)} molecules keep or leave open their geometry in every format', not bad, bad)
    nowhere = Chem.MolToMolBlock(Chem.MolFromSmiles('CC=CC')); v3 = Chem.MolToV3KMolBlock(Chem.MolFromSmiles('CC=CC')); cmlz = '<?xml version="1.0"?><cml><molecule><atomArray>' + ''.join(f'<atom id="a{i}" elementType="C"/>' for i in range(4)) + '</atomArray><bondArray><bond atomRefs2="a0 a1" order="1"/><bond atomRefs2="a1 a2" order="2"/><bond atomRefs2="a2 a3" order="1"/></bondArray></molecule></cml>'
    want = key(Chem.MolFromSmiles('CC=CC')); r = J("async(l)=>{const o=[];for(const [f,t] of l){await s.importStructure(f,t);await s.clean2d();o.push(await s.exportStructure('inchikey'))}return o}", [['mol', nowhere], ['mol', v3], ['cml', cmlz], ['inchi', 'InChI=1S/C4H8/c1-3-4-2/h3-4H,1-2H3']])
    check('double bonds: files without coordinates', r == [want] * 4, r)
    r = J("async()=>{const o=[];for(const t of ['CC=CC>>CC=NC','CC=CC.O>[Pd]>C/C=C/C.CC=NC']){await s.importStructure('smiles',t);o.push(await s.exportStructure('smiles'));for(const f of ['rxn','rxn:V3','mrv']){await s.importStructure(f.split(':')[0],await s.exportStructure(f));o.push(await s.exportStructure('smiles'))}}return o}")
    check('double bonds: reactions', r == ['CC=CC>>CC=NC'] * 4 + ['CC=CC.O>[Pd]>C/C=C/C.CC=NC'] * 4, r)
    # wavy and crossed bonds mean "unknown", not a stereocenter
    def bonds(els, xy, bs): return '\n  t\n\n%3d%3d  0  0  0  0  0  0  0  0999 V2000\n' % (len(els), len(bs)) + ''.join('%10.4f%10.4f%10.4f %-3s 0  0\n' % (*p, 0, e) for e, p in zip(els, xy)) + ''.join('%3d%3d%3d%3d\n' % q for q in bs) + 'M  END\n'
    zz = [(0, 0), (.87, .5), (1.73, 0), (2.6, .5)]
    r = J("async(l)=>{const o=[];for(const t of l){await s.importStructure('mol',t);o.push([await s.exportStructure('smiles'),await s.exportStructure('inchikey'),await s.exportStructure('mol:V3')])}return o}", [bonds('CCON', [(0, 0), (.87, .5), (.87, 1.5), (1.73, 0)], [(2, 1, 1, 0), (2, 3, 1, 4), (2, 4, 1, 0)]), bonds('CCCC', zz, [(1, 2, 1, 0), (2, 3, 2, 3), (3, 4, 1, 0)]), bonds('CCCC', zz, [(2, 1, 1, 4), (2, 3, 2, 0), (3, 4, 1, 0)])])
    check('wavy and crossed bonds stay unknown', all('@' not in x[0] and '/' not in x[0] and x[1] == key(Chem.MolFromSmiles(q)) and 'STEABS' not in x[2] for x, q in zip(r, ['CC(N)O', 'CC=CC', 'CC=CC'])), r)
    r = J("async()=>{const o=[];for(const t of ['C1/C=C/CCCCCCCCC1','CC=CC','C1CC=CCC1']){await s.importStructure('smiles',t);o.push((await s.getExportWarnings('smiles')).length,(await s.getExportWarnings('cxsmiles')).length)}return o}"); check('SMILES warns about cis/trans in large rings', r == [1, 0, 0, 0, 0, 0], r)
    J("()=>s.importStructure('smiles','CCO')")
    # --- aromatic rings with a hydrogen on nitrogen, in every format other programs read
    cases = ['c1cc[nH]c1', 'c1c[nH]cn1', 'c1ccc2[nH]ccc2c1', 'c1ccc2[nH]cnc2c1', 'c1nnn[nH]1', 'O=c1cc[nH]cc1', 'O=c1[nH]cnc2ccccc12', 'N=c1scc[nH]1', 'O=c1cc[nH]c(=O)[nH]1', 'c1cc[nH]c1*', 'c1cc[nH]c1.*', 'C[n+]1cc[nH]c1', 'c1c[nH+]c[nH]1', 'c1cc[pH]c1', '[cH-]1cccc1.[Na+]', 'CC=Cc1c[nH]c([C@H](F)Cl)n1', 'c1ccncc1.c1cc[nH]c1', 'C1=CC=CC=C1c1ccc[nH]1']; bad = []
    for smi in cases:
        want = key(Chem.MolFromSmiles(smi)); J("t=>s.importStructure('smiles',t)", smi)
        bad += [(smi, f) for f in ('mol', 'mol:V3', 'sdf', 'mrv') if key(rd[f](J("f=>s.exportStructure(f)", f))) != want]
    r = J("async()=>{const o=[];for(const t of ['c1ccncc1','c1ccccc1']){await s.importStructure('smiles',t);o.push(/^ +1 +2 +4 /m.test(await s.exportStructure('mol')))}await s.importStructure('smiles','O=c1cc[nH]cc1');await s.dearomatize();o.push(await s.exportStructure('smiles'));return o}")
    check(f'aromatic N-H: {len(cases)} molecules readable in MOL, SDF and MRV', not bad, bad); check('aromatic N-H: other rings stay as drawn, dearomatize works with C=O', r[:2] == [True, True] and 'c' not in r[2] and key(Chem.MolFromSmiles(r[2])) == key(Chem.MolFromSmiles('O=c1cc[nH]cc1')), r)
    # --- pictures refuse what the editor refuses
    import random as _r; _r.seed(7); good = [J("async t=>{await s.importStructure('smiles',t[0]);return s.exportStructure(t[1])}", q) for q in (['CCCl', 'mol'], ['c1cc[nH]c1', 'mol:V3'], ['C[C@H](N)C(=O)O', 'mrv'])] + ['CC(=O)Oc1ccccc1C(=O)O']; dmg = [good[0].replace('  3  2  0', '  3  1  0'), good[0].replace('  2  3  1', '  2  9  1'), 'CC(=O)Oc1ccccc1C(=O', 'CC[N', '<cml/>', good[2].replace('y2="-', 'y2="-99999', 1)]
    for t in good:
        for _ in range(40):
            i = _r.randrange(len(t)); dmg.append([t[:i], t[:i] + _r.choice('0129 (Cx<') + t[i + 1:], '\n'.join(q for j, q in enumerate(t.split('\n')) if j != i % (t.count('\n') + 1))][_r.randrange(3)])
    dmg = [t for t in dmg if t.strip()]; r = J("async l=>{const m=await MarvinJSUtil.getPackage('sketch'),x=new m.ImageExporter({imageType:'image/svg'}),o=[];for(const t of l)o.push([await s.importStructure(null,t).then(()=>1,e=>e.message),await x.render(t).then(()=>1,e=>e.message)]);return o}", dmg)
    bad = [(t[-200:], q) for t, q in zip(dmg, r) if (q[0] == 1) != (q[1] == 1)]; check(f'pictures: {len(dmg)} damaged files treated as in the editor', not bad and [q[1] == 1 for q in r[:4]] == [False] * 4, (len(bad), bad[:2]))
    J("()=>s.importStructure('smiles','CCO')"); T0 = good[0].split('\n'); T1 = [*T0[:4], T0[4][:63] + '  9' + T0[4][66:], *T0[5:]]; T2 = [*T0[:7], '  1  2  0  0', *T0[8:]]
    r = J("async l=>{const o=[];for(const t of l){o.push(await s.importStructure('mol',t).then(()=>'accepted',e=>e.message),await s.exportStructure('smiles'))}await s.importStructure('smiles','CCN');o.push(await s.exportStructure('smiles'));return o}", ['\n'.join(T1), '\n'.join(T2)])
    check('a file with values that cannot be drawn is refused and breaks nothing', 'damaged' in r[0] and 'damaged' in r[2] and r[1] == r[3] == 'CCO' and r[4] == 'CCN', r)
    # --- atom map numbers: 3D, SMILES, isotopes and stereo groups next to them
    def num(q):
        m = Chem.MolFromSmiles(q)
        for a in m.GetAtoms(): a.SetAtomMapNum(a.GetIdx() + 1)
        return Chem.MolToSmiles(m)
    def solid(m, v3=False): h = Chem.AddHs(m); AllChem.EmbedMolecule(h, randomSeed=11); h = Chem.RemoveHs(h); return Chem.MolToV3KMolBlock(h) if v3 else Chem.MolToMolBlock(h)
    cases = [num(q) for q in ('CC(C)[C@H](N)C(=O)O', 'CC(C)O', 'O[C@H](C(=O)O)[C@@H](O)C(=O)O', 'C[C@H]1CC[C@@H](C)CC1', 'C/C=C\\\\C(C)C', 'CC(C)(C)c1c[nH]cn1', 'C[N+](C)(C)CC(=O)[O-]', '[13CH3][C@@H](F)Cl')] + ['C[C@H]([OH:7])C(C)C', 'CC[CH2:2]O']; bad = []
    for q in cases:
        m = Chem.MolFromSmiles(q); want = can(m)
        for n_, t in (('smiles', q), ('3D', solid(m)), ('3D V3000', solid(m, True))):
            if n_ != 'smiles': x = Chem.MolFromMolBlock(t); Chem.AssignStereochemistryFrom3D(x); chiral = {a.GetAtomMapNum() or -a.GetIdx() - 1 for a in m.GetAtoms() if a.GetChiralTag()}; [a.SetChiralTag(Chem.ChiralType.CHI_UNSPECIFIED) for a in x.GetAtoms() if (a.GetAtomMapNum() or -a.GetIdx() - 1) not in chiral]; want = can(x)  # numbers make equal groups differ: that is no stereocenter, but 3D does show the sides of a double bond
            r = J("async t=>{await s.importStructure(null,t);return [await s.exportStructure('smiles'),await s.exportStructure('mol'),await s.exportStructure('mrv')]}", t)
            bad += [(q, n_, i, can(f(x)), x[:120]) for i, (f, x) in enumerate(zip((Chem.MolFromSmiles, Chem.MolFromMolBlock, Chem.MolFromMrvBlock), r)) if can(Chem.MolFromSmiles(can(f(x)) or '')) != can(Chem.MolFromSmiles(want))]
    check(f'atom maps: {len(cases)} molecules from SMILES and 3D', not bad, [q[1:] for q in bad])
    r = J("async l=>{const o=[];for(const t of l){await s.importStructure('mol',t);o.push(await s.exportStructure('smiles'))}return o}", [solid(Chem.MolFromSmiles(q), v) for q in ('CC=CCl', '[CH3:1][CH:2]=[CH:3]Cl', 'C/C=C/Cl') for v in (False, True)]); check('3D: a double bond marked "either" stays open, others follow the coordinates', ['/' in x for x in r] == [False] * 4 + [True] * 2, r)
    # equal groups told apart by their numbers: on the same sides as in the 3D file?
    def sides(t): x = Chem.MolFromMolBlock(t); i = {a.GetAtomMapNum(): a.GetIdx() for a in x.GetAtoms()}; return abs(rdMolTransforms.GetDihedralDeg(x.GetConformer(), *[i[k] for k in (3, 4, 5, 6)])) < 90
    from rdkit.Chem import rdMolTransforms; import re as _re2; r = []
    for q in ('C1CCC(=C(C)C)CC1', 'CCCC(=C(C)C)CC'):
        t = _re2.sub(r'(?m)^([ \d]{6}  2)  3', r'\1  0', solid(Chem.MolFromSmiles(num(q)))); o = J("async t=>{await s.importStructure('mol',t);return s.exportStructure('mol')}", t); r.append(sides(t) == sides(o))
    check('atom maps: sides of a double bond as in 3D', all(r), r)
    m = Chem.MolFromSmiles('[CH3:1][C@H:2]([OH:3])[CH:4]([CH3:5])[CH3:6] |&1:1|'); t = solid(m, True); r = J("async t=>{await s.importStructure('mol',t);return s.exportStructure('cxsmiles')}", t); check('atom maps: with a racemic centre in 3D', 'STERAC' in t and '&1' in r and r.count('@') == 1 and all(f':{i}]' in r for i in range(1, 7)), (r, 'STERAC' in t))
    # --- SDF: separator missing or damaged; records of separate files
    A, B = [J("async t=>{await s.importStructure('smiles',t);return s.exportStructure('mol')}", q) for q in ('CCO', 'CCN')]; P = '>  <SRC>\nlab\n\n$$$$\n'
    r = J("async l=>{const o=[];for(const t of l)o.push(await s.importStructure(null,t).then(()=>s.exportStructure('sdf'),e=>e.message));return o}", [A + B, A + '>  <ID>\n1\n\n' + B + P, A + '$$$\n' + B + '$$$$\n', A + '$$$$\n' + B, A + '>  <NOTE>\nM  END is only text here\n\n$$$$\n'])
    check('SDF: a missing separator is an error, never a lost molecule', all('$$$$" line' in x for x in r[:3]) and r[3].count('$$$$') == 2 and 'only text' in r[4], r)
    r = J("async([a,b,c])=>{const o=[];await s.importStructure('sdf',a);o.push(await s.exportStructure('sdf'));await s.pasteStructure('sdf',b);o.push(await s.exportStructure('sdf'));await s.importStructure('sdf',a);await s.pasteStructure('smiles','[Na+]');o.push(await s.exportStructure('sdf'));return o}", [A + P, B + P, ''])
    check('SDF: files with equal properties stay separate records', [x.count('$$$$') for x in r] == [1, 2, 1] and r[1].count('>  <SRC>\nlab') == 2 and 'chemica' not in ''.join(r), r)
    # --- damaged charges
    q = J("async()=>{await s.importStructure('smiles','C[N+](C)(C)C');return [await s.exportStructure('mrv'),await s.exportStructure('mol'),await s.exportStructure('mol:V3')]}"); g = 'formalCharge="1"'
    r = J("async l=>{const o=[];for(const t of l)o.push(await s.importStructure(null,t).then(()=>s.exportStructure('smiles'),()=>'refused'));return o}", [q[0].replace(g, x) for x in ('formalCharge=""', 'formalCharge="1x"', 'formalCharge="0x1"', 'formalCharg="1"', 'formalcharge="1"')] + [q[1].replace('CHG  1   2   1', 'CHG  1   2   x'), q[1].replace('CHG  1   2   1', 'CHG  1   2'), q[1].replace('CHG  1   2   1', 'CHG  1   9   1'), q[2].replace('CHG=1', 'CHG=x'), *q])
    check('a damaged charge is refused in MRV and MOL', g in q[0] and r[:9] == ['refused'] * 9 and all('N+' in x for x in r[9:]), r); J("()=>s.importStructure('smiles','CCO')")
    # --- Check Structure: every kind of finding, nothing on good structures, numbering, button
    CK = "async l=>{const o=[];for(const t of l){await s.importStructure(null,t);o.push(await s.validateStructure())}return o}"
    codes = lambda r: sorted({(k[0].upper(), f['code'], *f['atoms']) for k in ('errors', 'warnings') for f in r[k]}); xyz = lambda els, xy, bs: bonds(els, xy, bs)
    wrong = {'CC(C)(C)(C)C': [('E', 'INVALID_VALENCE', 2)], 'CN(C)(C)C': [('E', 'INVALID_VALENCE', 2)], 'c1cncc1': [('E', 'INVALID_AROMATICITY', 3)], 'c1cccc1': [('E', 'INVALID_AROMATICITY', 1, 2, 3, 4, 5)], 'c1ccc1': [('W', 'QUESTIONABLE_AROMATICITY', 1, 2, 3, 4)],
      '[CH3:1][CH2:1]O': [('E', 'DUPLICATE_ATOM_MAP', 1, 2)], '[CH3:1][CH2:1]Br>>[CH3:1]O': [('E', 'DUPLICATE_ATOM_MAP', 1, 2)], 'C[CH2+]': [('W', 'UNUSUAL_CHARGE', 2)], 'CC(F)O': [('W', 'UNDEFINED_STEREOCENTER', 2)], 'CC=CC': [('W', 'UNDEFINED_DOUBLE_BOND', 2, 3)], 'C1CCC2CCCCC2C1': [('W', 'UNDEFINED_STEREOCENTER', 4), ('W', 'UNDEFINED_STEREOCENTER', 9)],
      'C[C@H](C)O': [('W', 'WEDGE_WITHOUT_STEREOCENTER', 2)], 'CCO.CCC': [('W', 'DISCONNECTED_FRAGMENT', 4, 5, 6)], 'C[NH3+].O': [('W', 'UNBALANCED_CHARGE', 2)], '[CH3]': [('W', 'RADICAL', 1)], '*CC': [('W', 'QUERY_FEATURE', 1)],
      xyz('CCCC', [(0, 0), (.87, .5), (1.73, 0), (1.74, .05)], [(1, 2, 1, 0), (2, 3, 1, 0), (1, 4, 1, 0)]): [('W', 'OVERLAPPING_ATOMS', 3, 4)], xyz('CCCC', [(0, 0), (1, 1), (1, 0), (0, 1)], [(1, 2, 1, 0), (3, 4, 1, 0), ]): [('W', 'DISCONNECTED_FRAGMENT', 3, 4), ('W', 'OVERLAPPING_BONDS', 1, 2, 3, 4)]}
    r = J(CK, list(wrong)); bad = [(k[-60:], codes(x), v) for (k, v), x in zip(wrong.items(), r) if codes(x) != v or x['valid'] != (v[0][0] != 'E')]; check(f'check: {len(wrong)} faulty structures', not bad, bad)
    good_ = ['CCO', 'c1ccccc1', 'c1cc[nH]c1', 'O=c1cc[nH]cc1', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C', 'CC(=O)[O-].[Na+]', 'C[C@H](N)C(=O)O', 'C/C=C/C', 'C[N+](=O)[O-]', '[C-]#[O+]', 'CC[N+](C)(C)C.[Cl-]', 'CN(C)CC', 'CS(=O)(=O)c1ccccc1', 'CCOc1cc(CN2CCC(Nc3nc4ccccc4o3)CC2)ccc1OC', 'CCN.OC(=O)/C=C\\\\C(=O)O', 'CC1CCNCC1', '[CH3:1]Br>>[CH3:1]O', 'C[n+]1ccccc1.[I-]', 'OP(=O)(O)O', 'F[P-](F)(F)(F)(F)F.[K+]', 'c1cc[o+]cc1.[Cl-]', 'C1C2CC3CC1CC(C2)C3', 'NC12CC3CC(CC(C3)C1)C2', 'C1CC2CCC1C2']
    r = J(CK, good_); bad = [(q, codes(x)) for q, x in zip(good_, r) if codes(x) or not x['valid']]; check(f'check: nothing to report on {len(good_)} good structures', not bad, bad)
    r = J("""async()=>{const o={};s.clear();o.empty=await s.validateStructure();await s.importStructure('smiles','CC(C)(C)(C)CC(F)O');o.plain=await s.validateStructure();const H=()=>w.ketcher.editor.highlights.getAll().map(h=>[h.highlight.color,h.highlight.atoms.length].join());o.quiet=[H().length,!!w.document.querySelector('.chemica-check')];
      let events=0;const count=()=>events++;s.on('molchange',count);s.setHighlight([{indexes:{atoms:'1'},style:{color:'#00ff00'}}]);const text=await s.exportStructure('ket');w.document.querySelector('[data-testid="Check Structure button"]').click();await new Promise(r=>setTimeout(r,400));o.shown=H();o.lines=[...w.document.querySelectorAll('.chemica-check-item')].map(x=>x.innerText.split('\\n')[0]);o.dialog=!!w.document.querySelector('[role=dialog]');
      w.document.querySelector('.chemica-check-item').click();o.picked=s.getSelection().atoms;o.same=text===(await s.exportStructure('ket')).replace(/,\\s*"selected":\\s*true/g,'');o.events=events;await s.importStructure('smiles','CCO');await new Promise(r=>setTimeout(r,400));o.fixed=[w.document.querySelector('.chemica-check strong').textContent,H().length];w.document.querySelector('.chemica-check-close').click();o.closed=!w.document.querySelector('.chemica-check');s.setHighlight([]);s.off('molchange',count);
      await s.importStructure('cxsmiles','C[C@@H](O)C(=O)O |&1:1|');o.export=[(await s.validateStructure({format:'mol'})).warnings.map(x=>x.code),(await s.validateStructure({format:'mrv'})).warnings.length];o.bad=await s.validateStructure({format:'xyz'}).catch(e=>e.message);return o}""")
    check('check: result as documented', r['empty'] == {'valid': True, 'errors': [], 'warnings': []} and r['plain']['errors'] == [{'atom': 2, 'atoms': [2], 'bonds': [], 'code': 'INVALID_VALENCE', 'message': 'Carbon (atom 2) has five bonds, which is not possible.'}] and not r['plain']['valid'] and r['quiet'] == [0, False], r)
    check('check: button marks atoms, lists findings, follows the drawing', len(r['shown']) == 3 and r['lines'] == ['Error', 'Warning'] and not r['dialog'] and r['picked'] == '2' and r['same'] and r['events'] == 0 and 'no problems' in r['fixed'][0] and r['fixed'][1] <= 1 and r['closed'], r); check('check: says what a format would lose', r['export'] == [['EXPORT_INFORMATION_LOST'], 0] and 'not supported' in r['bad'], r)
    # --- import warnings are shown to the user, not only in the console
    J("()=>s.importStructure('smiles','CCO')"); note = "()=>w.document.querySelector('.chemica-notice')?.textContent||''"; q = J("()=>s.exportStructure('mrv')").replace('</MDocument>', '<MTextBox id="o1"><Field name="text"><![CDATA[x]]></Field></MTextBox></MDocument>')
    r = J("async t=>{await s.importStructure('mrv',t);await new Promise(r=>setTimeout(r,200));const a=w.document.querySelector('.chemica-notice')?.textContent||'';const v=await s.validateStructure();await s.importStructure('smiles','CC');await new Promise(r=>setTimeout(r,200));return [a,v,w.document.querySelector('.chemica-notice')?.textContent||'',(await s.validateStructure()).warnings.length]}", q)
    check('import warning: shown under the drawing and in the check', 'Text boxes' in r[0] and [f['code'] for f in r[1]['warnings']] == ['IMPORT_INFORMATION_LOST'] and r[1]['valid'] and r[2] == '' and r[3] == 0, r)
    J("()=>s.clear()"); fr0 = pg.frame_locator('#sketch'); open('/tmp/box.mrv', 'w').write(q); fr0.locator('[data-testid=open-file-button]:visible').first.click(); fr0.locator('input[type=file]').first.set_input_files('/tmp/box.mrv'); fr0.get_by_role('button', name='Open as New Project').click(); pg.wait_for_timeout(900)
    r = [J(note), J("async()=>(await s.validateStructure()).warnings.map(x=>x.code)"), J("()=>s.exportStructure('smiles')")]; check('import warning: also for Open from File', 'Text boxes' in r[0] and r[1] == ['IMPORT_INFORMATION_LOST'] and r[2], r)
    # --- molecular properties
    r = J("async()=>{await s.importStructure('smiles','CC(=O)Oc1ccccc1C(=O)O');return s.getProperties()}")
    aspirin = {'formula': 'C9H8O4', 'molecularWeight': 180.159, 'exactMass': 180.04226, 'hBondDonors': 1, 'hBondAcceptors': 3, 'charge': 0, 'rotatableBonds': 2}
    check('properties: aspirin', all(r[k] == v for k, v in aspirin.items()) and abs(r['logP'] - 1.3101) < .01 and abs(r['tpsa'] - 63.6) < .01, r)
    ELECTRON = 0.000548579909
    def want(q):
        m = Chem.MolFromSmiles(q)
        return dict(formula=rdMolDescriptors.CalcMolFormula(m, separateIsotopes=True, abbreviateHIsotopes=True), molecularWeight=Descriptors.MolWt(m), exactMass=Descriptors.ExactMolWt(m) - ELECTRON * Chem.GetFormalCharge(m),
                    charge=Chem.GetFormalCharge(m), hBondDonors=rdMolDescriptors.CalcNumHBD(m), hBondAcceptors=rdMolDescriptors.CalcNumHBA(m), rotatableBonds=rdMolDescriptors.CalcNumRotatableBonds(m),
                    logP=Crippen.MolLogP(m), tpsa=rdMolDescriptors.CalcTPSA(m), molarRefractivity=Crippen.MolMR(m), heavyAtoms=m.GetNumHeavyAtoms(), rings=rdMolDescriptors.CalcNumRings(m),
                    aromaticRings=rdMolDescriptors.CalcNumAromaticRings(m), fractionCsp3=rdMolDescriptors.CalcFractionCSP3(m))
    tol = {'molecularWeight': .05, 'exactMass': .0005, 'logP': .006, 'tpsa': .006, 'molarRefractivity': .006, 'fractionCsp3': .006}
    mols = ['CC(=O)Oc1ccccc1C(=O)O', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C', 'CC(C)Cc1ccc(cc1)C(C)C(=O)O', 'c1cc[nH]c1', 'c1ccccc1', 'c1ccc2[nH]ccc2c1', 'O=c1cc[nH]cc1', 'C1CCOC1', 'CC(=O)[O-].[Na+]', 'C[N+](C)(C)CC(=O)[O-]',
            'CC1(C)SC2C(NC(=O)Cc3ccccc3)C(=O)N2C1C(=O)O', 'C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C', 'OCC1OC(O)C(O)C(O)C1O', 'c1ccc(cc1)S(=O)(=O)N', 'CCOC(=O)c1ccccc1',
            'FC(F)(F)c1ccccc1', '[13CH3]CO', 'CN=C=O', 'N#Cc1ccccc1', 'OP(=O)(O)O', 'C1CCC2CCCCC2C1', 'c1ccc2c(c1)ccc3ccccc32', 'CSCC[C@H](N)C(=O)O', 'Clc1ccccc1Cl', '[Na+].[Cl-]', 'C(C(=O)O)N', 'c1ccc(cc1)c1ccccc1', 'CCCCCCCC', 'O']
    got = J("async l=>{const o=[];for(const t of l){await s.importStructure('smiles',t);o.push(await s.getProperties().catch(e=>e.message))}return o}", mols); bad = []
    for q, mine in zip(mols, got):
        w = want(q)
        bad += [(q, k, mine.get(k), w[k]) for k in w if (abs(mine[k] - w[k]) > tol[k] if k in tol else mine[k] != w[k])] if isinstance(mine, dict) else [(q, mine)]
    check(f'properties: {len(mols)} molecules against RDKit', not bad, bad[:4])
    r = J("""async l=>{const o={};s.clear();o.empty=await s.getProperties();for(const [n,t] of [['rxn','CC>>CO'],['rgroup','*CC'],['query','[#6]C=CC']]){await s.importStructure(t==='[#6]C=CC'?'smarts':'smiles',t);o[n]=await s.getProperties().then(()=>'calculated',e=>e.message)}
      await s.importStructure('mol',l[0]);o.plain=(await s.getProperties()).formula;return o}""", [bonds('CC', [(0, 0), (1.3, 0)], [(1, 2, 1, 0)])])
    check('properties: empty, reactions, R-groups and queries', r['empty'] is None and 'not for reactions' in r['rxn'] and 'R-groups' in r['rgroup'] and 'query' in r['query'] and r['plain'] == 'C2H6', r)
    r = J("""async()=>{const o={};const text=()=>w.document.querySelector('.chemica-properties')?.innerText.replace(/\\s+/g,' ')||'';
      await s.importStructure('smiles','CCO');o.before=text();w.document.querySelector('[data-testid="Calculated Values button"]').click();await new Promise(r=>setTimeout(r,500));o.open=text();o.shown=s.propertiesShown();
      await s.importStructure('smiles','CCN');await new Promise(r=>setTimeout(r,500));o.changed=text();await s.importStructure('smiles','CC>>CO');await new Promise(r=>setTimeout(r,500));o.rxn=text();
      w.document.querySelector('[data-testid="Calculated Values button"]').click();await new Promise(r=>setTimeout(r,300));o.closed=[text(),s.propertiesShown()];o.dialog=!!w.document.querySelector('[role=dialog]');
      await s.showProperties();await new Promise(r=>setTimeout(r,400));o.api=text();await s.showProperties(false);o.off=text();await s.importStructure('smiles','CCO');return o}""")
    check('properties: panel opens with the button, follows the drawing, closes', 'C2H6O' in r['open'].replace(' ', '') and not r['before'] and r['shown'] and 'C2H7N' in r['changed'].replace(' ', '') and 'not for reactions' in r['rxn'] and r['closed'] == ['', False] and not r['dialog'] and r['api'] and not r['off'], r)
    # --- the pointer must hit what is drawn, whatever else is on the page
    J("()=>s.importStructure('smiles','OCCCCCN')"); pg.wait_for_timeout(500)
    def hits_atom():
        where = J("""()=>{const t=[...w.document.querySelectorAll('text')].filter(x=>x.textContent.trim()==='O')[0];
            if(!t) return null;const r=t.getBoundingClientRect();const f=document.getElementById('sketch').getBoundingClientRect();
            return {x:f.x+r.x+r.width/2,y:f.y+r.y+r.height/2}}""")
        if not where: return 'not drawn'
        pg.mouse.click(where['x'], where['y']); pg.wait_for_timeout(250)
        picked = J("()=>s.getSelection()"); J("()=>s.setSelection(null)")
        return picked['atoms']
    r = [hits_atom()]
    J("()=>s.showProperties()"); pg.wait_for_timeout(900); r.append(hits_atom())
    J("()=>s.showProperties(false)"); J("()=>s.showCheck()"); pg.wait_for_timeout(900); r.append(hits_atom())
    J("()=>s.hideCheck()"); pg.wait_for_timeout(500)
    pg.evaluate("()=>{document.getElementById('sketch').style.height='480px'}"); pg.wait_for_timeout(800); r.append(hits_atom())
    pg.evaluate("()=>{document.getElementById('sketch').style.height='650px'}"); pg.wait_for_timeout(800); r.append(hits_atom())
    check('clicking hits the atom under the pointer, whatever is below the drawing', r == ['1'] * 5, r)
    # --- dative (coordination) bonds use up no valence; a metal's count is only a warning
    ring = [(1.5 * math.cos(i * math.pi / 3), 1.5 * math.sin(i * math.pi / 3)) for i in range(6)]
    cases = {'H3N-BH3': bonds(['N', 'B'], [(0, 0), (1.2, 0)], [(1, 2, 9, 0)]),
             'ammine complex': bonds(['Co'] + ['N'] * 6, [(0, 0)] + ring, [(1, i + 2, 9, 0) for i in range(6)]),
             'hydrogen bond': bonds(['O', 'O'], [(0, 0), (2, 0)], [(1, 2, 10, 0)])}
    r = J("async l=>{const o=[];for(const t of l){await s.importStructure('mol',t);const v=await s.validateStructure();o.push([v.errors.map(e=>e.code),v.warnings.map(e=>e.code),await s.exportStructure('smiles').catch(()=>'-')])}return o}", list(cases.values()))
    bad = [(n, x) for n, x in zip(cases, r) if x[0]]
    check('dative and hydrogen bonds are not counted as bonds to the atom', not bad and all('UNUSUAL_VALENCE' not in x[1] for x in r[:1]), (bad, r))
    r2 = J("async t=>{await s.importStructure('mol',t);const v=await s.validateStructure();return [v.errors.map(e=>e.code),v.warnings.filter(w=>w.code==='UNUSUAL_VALENCE').map(w=>w.message)]}", bonds(['Co'] + ['N'] * 6, [(0, 0)] + ring, [(1, i + 2, 9, 0) for i in range(6)] + [(2, 3, 1, 0)]))
    check('a metal with an odd number of bonds is a warning, not an error', not r2[0] and (not r2[1] or 'dative' in r2[1][0]), r2)
    # --- toolbars, shortcuts and keyboards
    BTN = "()=>[...w.document.querySelectorAll('[data-testid$=-toolbar] button')].filter(e=>e.offsetParent).map(e=>e.dataset.testid)"
    full = J(BTN); seen = {}
    for lay in ('simple', 'education', 'reaction', 'markush', 'search', 'basicSearch', 'reporting', 'standard'):
        J("l=>s.setDisplaySettings({toolbars:l})", lay); pg.wait_for_timeout(300); seen[lay] = set(J(BTN))
    check('toolbars: every layout hides what it should', seen['standard'] == set(full) and not seen['simple'] & {'reaction-plus', 'reaction-map', 'rgroup-label', 'sgroup', 'any-atom', 'text'}
          and {'bonds', 'erase', 'C-button', 'open-file-button', 'template-0'} <= seen['simple'] and 'reaction-plus' in seen['education'] and 'reaction-map' in seen['reaction'] - seen['education']
          and 'rgroup-label' in seen['markush'] - seen['basicSearch'] and 'any-atom' in seen['basicSearch'] and 'text' in seen['reporting'], {k: sorted(set(full) - v) for k, v in seen.items()})
    r = J("""async()=>{const z=ms=>new Promise(r=>setTimeout(r,ms)),B=%s,o={};const warned=[];const old=w.console.warn;w.console.warn=(...a)=>warned.push(a.join(' '));
      await s.importStructure('smiles','CCO');await z(300);const before={...ev};s.setDisplaySettings({hiddenButtons:'file, sgroup;nonsense'});await z(300);o.list=B();o.quiet=ev.molchange===before.molchange&&ev.selectionchange===before.selectionchange;
      s.setDisplaySettings({cpkColoring:true});await z(300);o.kept=B().length===o.list.length;o.get=s.getDisplaySettings();s.setDisplaySettings({toolbars:'nothing',hiddenButtons:[]});await z(300);o.all=B().length;o.warned=warned;w.console.warn=old;
      s.setDisplaySettings({toolbars:'standard'});return o}""" % BTN)
    check('toolbars: single buttons and groups can be hidden, without events, and stay hidden', not {'open-file-button', 'save-file-button', 'sgroup'} & set(r['list']) and len(r['list']) == len(full) - 3 and r['quiet'] and r['kept']
          and r['get']['hiddenButtons'] == ['file', 'sgroup', 'nonsense'] and r['all'] == len(full) and any('"nonsense"' in x for x in r['warned']) and any('"nothing"' in x for x in r['warned']), r)
    fb = pg.locator('#sketch').bounding_box(); fr = pg.frame_locator('#sketch'); TOOL = "()=>JSON.stringify(w.currentState.actionState.activeTool)"
    pg.wait_for_timeout(300); fr.get_by_test_id('sgroup').click(); had = J(TOOL); J("()=>s.setDisplaySettings({toolbars:'simple'})"); pg.wait_for_timeout(500); left = J(TOOL)
    pg.mouse.click(fb['x'] + 300, fb['y'] + 500); pg.keyboard.press('ControlOrMeta+g'); pg.wait_for_timeout(150); still = J(TOOL); J("()=>s.setDisplaySettings({toolbars:'standard'})"); pg.wait_for_timeout(300)
    pg.keyboard.press('ControlOrMeta+g'); pg.wait_for_timeout(150); again = J(TOOL); pg.keyboard.press('Escape')
    check('toolbars: a hidden tool is put away and its shortcut is off', 'sgroup' in had and '"select"' in left and '"select"' in still and 'sgroup' in again, (had, left, still, again))
    J("async()=>{await s.importStructure('smiles','CCO');s.setDisplaySettings({toolbars:'reporting'})}"); pg.wait_for_timeout(300); fr.get_by_test_id('template-0').click(); pg.mouse.click(fb['x'] + 250, fb['y'] + 480); pg.wait_for_timeout(300)
    drawn = J("()=>w.ketcher.editor.struct().atoms.size"); J("()=>s.setDisplaySettings({toolbars:'standard',viewOnly:true})"); pg.wait_for_timeout(300); view = J("()=>w.ketcher.editor.options().viewOnlyMode"); J("()=>s.setDisplaySettings({viewOnly:false})")
    check('toolbars: "reporting" can be drawn in, "viewOnly" cannot', drawn == 9 and view is True and J("()=>w.ketcher.editor.options().viewOnlyMode") is False, (drawn, view))
    KEY = """async l=>{const o=[],t=w.document.querySelector('[data-cliparea]');for(const [key,code,m] of l){await s.importStructure('smiles','CCO');await s.importStructure('smiles','CCN');
      t.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));t.dispatchEvent(new w.KeyboardEvent('keydown',{key,code,bubbles:true,cancelable:true,...m}));await new Promise(r=>setTimeout(r,250));
      o.push([await s.exportStructure('smiles'),JSON.stringify(w.currentState.actionState.activeTool)]);await new Promise(r=>setTimeout(r,1300))}return o}"""
    r = J(KEY, [['z', 'KeyZ', {'metaKey' if sys.platform == 'darwin' else 'ctrlKey': True}], ['z', 'KeyY', {'metaKey' if sys.platform == 'darwin' else 'ctrlKey': True}], ['-', 'Slash', {}], ['-', 'Minus', {}], ["'", 'Minus', {}], ['+', 'BracketRight', {}], ['1', 'Digit1', {'shiftKey': True}], ['a', 'KeyQ', {}]])
    check('keyboard: undo, charges, digits and letters go by what is printed on the key', r[0][0] == 'CCO' and r[1][0] == 'CCO' and '"charge","opts":-1' in r[2][1] and '"charge","opts":-1' in r[3][1] and 'select' in r[4][1] and '"charge","opts":1' in r[5][1] and '"bond"' in r[6][1] and '"A"' in r[7][1], r)
    pages = len(ctx.pages); pg.mouse.click(fb['x'] + 300, fb['y'] + 500); pg.keyboard.press('?'); pg.wait_for_timeout(200); text = fr.locator('.chemica-keys').inner_text(); pg.keyboard.press('c'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    gone = fr.locator('.chemica-keys').count() == 0; J("()=>s.setDisplaySettings({toolbars:'simple'})"); pg.wait_for_timeout(300); fr.locator('[data-testid=help-button]:visible').click(); pg.wait_for_timeout(200)
    small = fr.locator('.chemica-keys').inner_text(); fr.locator('.chemica-keys button').click(); pg.wait_for_timeout(100); J("()=>s.setDisplaySettings({toolbars:'standard'})"); pg.wait_for_timeout(300)
    check('shortcut list: opens with ? and Help, without hidden tools, and opens no other page', 'R-group tools' in text and gone and 'R-group' not in small and 'Undo' in small and len(ctx.pages) == pages and fr.locator('.chemica-keys').count() == 0, (gone, small[:200]))
    # the list against the source of the engine
    import re
    src = open(root + '/node_modules/ketcher-react/dist/index.js').read().split('\n'); engine = {}
    for i, l in enumerate(src):
        m = re.match(r"\s*shortcut: (\[?['\"].*),$", l)
        if not m or i < 1300: continue
        k = next((x for x in (re.match(r"\s*(?:'([\w-]+)'|\[?([\w$]+)\]?): \{$", src[j]) for j in range(i, i - 12, -1)) if x), None)
        if k: engine[(k[1] or k[2]).replace('CREATE_MONOMER_TOOL_NAME', 'create-monomer')] = re.findall(r"'([^']+)'", m[1])
    cuts = lambda name: dict((a or b, c) for a, b, c in re.findall(r"(?:'(.)'|(\w+)): '([^']+)'", re.search(r'const ' + name + r' = \{(.*?)\};', '\n'.join(src), re.S)[1]))
    engine.update({f'atom-{k.lower()}': [v] for k, v in cuts('atomCuts').items()}); engine.update({f'bond-{k}': [v] for k, v in cuts('bondCuts').items()})
    ours = {}
    for keys, tid in re.findall(r"\['([^']+)', '[^']*', '([\w-]+)'", open(root + '/src/keyboard.js').read()): ours.setdefault(tid, []).append(keys.replace('\\u2212', 'Minus'))
    norm = lambda k: k.lower().replace('mod++', 'mod+equal').replace('shift+/', '?'); low = lambda l: {norm(k) if k != '+' else 'equal' for k in l}
    wrong = {k: (v, engine.get(k)) for k, v in ours.items() if not low(v) <= low(engine.get(k, []))}
    unlisted = set(engine) - set(ours) - {'select-lasso', 'select-structure', 'select-fragment', 'rgroup-fragment', 'rgroup-attpoints', 'bond-up', 'bond-down', 'bond-updown', 'bond-crossed', 'select-descriptors', 'atom-a', 'atom-q', 'atom-r', 'atom-k', 'atom-m', 'atom-x', 'atom-*'}
    check('shortcut list matches the engine', len(ours) > 45 and not wrong and not unlisted, (len(ours), wrong, unlisted))
    r = J("""async()=>{const z=ms=>new Promise(r=>setTimeout(r,ms)),out=[];const mk=async f=>{const d=document.createElement('div');d.style.cssText='width:900px;height:600px';document.body.append(d);await f(d);await z(300);
      const x=d.querySelector('iframe').contentDocument;out.push([...x.querySelectorAll('[data-testid$=-toolbar] button')].filter(e=>e.offsetParent).map(e=>e.dataset.testid));d.remove()};
      await mk(d=>Chemica.createEditor(d,'/dist/',{toolbars:'simple',hiddenButtons:['open']}));
      await mk(async d=>{d.innerHTML='<chemica-editor base="/dist/" toolbars="reaction" hidden-buttons="save"></chemica-editor>';await d.firstChild.ready});
      await mk(async d=>{d.innerHTML='<iframe src="/dist/editor.html" data-toolbars="simple" width="900" height="600"></iframe>';await Chemica.getEditor(d.firstChild)});
      await mk(async d=>{const e=await Chemica.createEditor(d,'/dist/');await e.setDisplaySettings({toolbars:'simple'});const p=document.createElement('p');document.body.append(p);d.append(p);p.append(d.querySelector('iframe'));await e.isEmpty()});return out}""")
    check('toolbars: createEditor, <chemica-editor>, data-toolbars, and after moving the editor', 'sgroup' not in r[0] and 'open-file-button' not in r[0] and 'save-file-button' in r[0] and 'reaction-map' in r[1] and 'sgroup' not in r[1] and 'save-file-button' not in r[1]
          and 'sgroup' not in r[2] and 'bonds' in r[2] and 'sgroup' not in r[3] and 'bonds' in r[3], r)
    # --- valences that only look impossible: metals, their neighbours, boron cages
    ring6 = [(1.5 * math.cos(i * math.pi / 3), 1.5 * math.sin(i * math.pi / 3)) for i in range(6)]
    hard = {'boron cluster': (bonds(['B'] * 7, [(0, 0)] + ring6, [(1, i + 2, 1, 0) for i in range(6)]), 'cluster'),
            'carbon on a metal': (bonds(['C', 'Fe', 'C', 'C', 'C', 'C'], [(0, 0)] + ring6[:5], [(1, i + 2, 1, 0) for i in range(5)]), 'metal'),
            'carbon with five carbons': (bonds(['C'] * 6, [(0, 0)] + ring6[:5], [(1, i + 2, 1, 0) for i in range(5)]), None),
            'oxygen with a triple bond': (bonds(['O', 'C'], [(0, 0), (1.5, 0)], [(1, 2, 3, 0)]), None)}
    r = J("async l=>{const o=[];for(const t of l){await s.importStructure('mol',t);const v=await s.validateStructure();o.push([v.errors.map(x=>x.message),v.warnings.filter(x=>x.code==='UNUSUAL_VALENCE').map(x=>x.message)])}return o}", [t for t, _ in hard.values()])
    bad = [(n, x) for (n, (_, word)), x in zip(hard.items(), r) if (not x[0] and len(x[1]) == 1 and word in x[1][0]) != bool(word)]
    check('valence: a warning for metals and boron cages, an error for a real mistake', not bad, (bad, r))
    # --- a 3D file with coordination bonds is kept as it is, not redrawn flat
    solid = lambda els, xyz, bs: '\n  t\n\n%3d%3d  0  0  0  0  0  0  0  0999 V2000\n' % (len(els), len(bs)) + ''.join('%10.4f%10.4f%10.4f %-3s 0  0\n' % (*p, e) for e, p in zip(els, xyz)) + ''.join('%3d%3d%3d%3d\n' % q for q in bs) + 'M  END\n'
    r = J("""async t=>{await s.importStructure('mol',t);const st=w.ketcher.editor.struct();const kinds={};
      [...st.bonds.values()].forEach(b=>{kinds[b.type]=(kinds[b.type]||0)+1});const v=await s.validateStructure();
      return {kinds,z:[...st.atoms.values()].filter(a=>Math.abs(a.pp.z)>1e-6).length,atoms:st.atoms.size,
              lost:v.warnings.filter(x=>x.code==='IMPORT_INFORMATION_LOST').map(x=>x.message),
              threeD:v.warnings.some(x=>x.code==='THREE_D_COORDINATES'),errors:v.errors.length}}""",
          solid(['N', 'B', 'C'], [(0, 0, .7), (0, 1.6, -.4), (1.4, -.8, 1.1)], [(1, 2, 9, 0), (1, 3, 1, 0)]))
    check('3D file with coordination bonds opens, keeps them, and says it is a projection', r['kinds'] == {'1': 1, '9': 1} and r['z'] == 3 and not r['errors'] and r['threeD'] and any('projection' in m for m in r['lost']), r)
    # --- deuterium and tritium are hydrogen, not query atoms
    r = J("async t=>{await s.importStructure('mol',t);return [await s.getProperties(),await s.exportStructure('smiles')]}",
          bonds(['D', 'O', 'D'], [(0, 0), (1.3, .75), (2.6, 0)], [(1, 2, 1, 0), (2, 3, 1, 0)]))
    check('heavy water is a compound, not a query', r[0]['formula'] == 'D2O' and abs(r[0]['molecularWeight'] - 20.027) < .01 and r[1] == '[2H]O[2H]', r)
    # --- a structure with 3D coordinates is a projection: no wedges, and bonds cross
    r = J("""async()=>{await s.importStructure('smiles','C[C@H](N)C(=O)O');const k=JSON.parse(await s.exportStructure('ket'));
      k.mol0.atoms.forEach((a,i)=>{a.location[2]=(i%2?1:-1)*0.7});k.mol0.bonds.forEach(b=>{delete b.stereo});
      await s.importStructure('ket',JSON.stringify(k));const v=await s.validateStructure();
      const flat=await s.importStructure('smiles','CC(N)C(=O)O').then(()=>s.validateStructure());
      return [v.warnings.map(w=>w.code),flat.warnings.map(w=>w.code)]}""")
    check('3D coordinates: said once, and no wedge or crossing warnings', r[0] == ['THREE_D_COORDINATES'] and 'UNDEFINED_STEREOCENTER' in r[1], r)
    # --- moving the editor in the page
    pm = ctx.new_page(); pm.goto(H + '/test/other.html'); pm.add_script_tag(url=H + '/dist/chemica.js')
    r = pm.evaluate("""async()=>{document.body.innerHTML='<div id=A style="height:400px"></div><div id=B style="height:400px"></div>';const el=document.createElement('chemica-editor');A.append(el);const e=await el.ready;let n=0,b=0;const wait=t=>new Promise(r=>setTimeout(r,t));
      el.addEventListener('molchange',()=>n++);await e.addButton({name:'Mine',toolbar:'N'},()=>b++);await e.setDisplaySettings({carbonLabelVisible:true});await e.importStructure('cxsmiles','C[C@@H](O)C(=O)O |&1:1|');await wait(200);const o={before:[n,await e.exportStructure('cxsmiles')]};n=0;
      B.append(el);o.after=await e.exportStructure('cxsmiles');await wait(300);o.quiet=n;o.setting=(await e.getDisplaySettings()).carbonLabelVisible;await e.importStructure('smiles','CCN');await wait(200);o.events=n;[...el.querySelector('iframe').contentDocument.querySelectorAll('.chemica-bar button')].forEach(x=>x.click());await wait(100);o.button=b;
      const p=e.importStructure('smiles','CCCO');A.append(el);await p;o.during=await e.exportStructure('smiles');B.append(el);A.append(el);o.twice=await e.exportStructure('smiles');await e.clear();await wait(200);B.append(el);o.empty=await e.isEmpty();el.remove();try{await e.isEmpty();o.gone='answered'}catch(x){o.gone='rejected'}B.append(el);o.back=await e.isEmpty();return o}""")
    check('move: drawing with stereo groups restored, no false event', r['before'][1] == r['after'] and '&1' in r['after'] and r['quiet'] == 0, r); check('move: settings, events and buttons go on', r['setting'] and r['events'] == 1 and r['button'] == 1, r)
    check('move: during an import, twice, empty, removed and put back', len(r['during']) == 4 and r['twice'] == r['during'] and r['empty'] and r['gone'] == 'rejected' and r['back'], r); pm.close()
    # --- clear() wins over work already started
    r = J("async()=>{const o=[];for(const f of [()=>s.importStructure('smiles','CCO'),()=>s.pasteStructure('smiles','CCO'),()=>s.clean2d(),()=>s.aromatize()]){for(const d of [0,1,5,20]){await s.importStructure('smiles','C1=CC=CC=C1');const p=f();if(d)await new Promise(r=>setTimeout(r,d));s.clear();await p.catch(()=>{});o.push(s.isEmpty())}}return o}")
    check('clear() cancels running work', all(r), r)
    r = J("async()=>{s.importStructure('smiles','CCC');s.clear();const p=s.importStructure('smiles','CCO');await p;return s.exportStructure('inchikey')}"); check('import after clear() still loads', r.startswith('LFQSC'), r); J("()=>s.importStructure('smiles','CCO')")
    e = J("async()=>{try{await s.exportStructure('xyz');return 0}catch(x){return x.message}}"); check('unknown export format rejects', 'not supported' in str(e), e)
    # --- empty canvas
    r = J("async()=>{s.clear();const o={e:s.isEmpty()};for(const f of ['mol','smiles','mrv','cxsmiles','inchi'])o[f]=await s.exportStructure(f);await s.importStructure('mrv',o.mrv);await s.importStructure('mol',o.mol);o.e2=s.isEmpty();return o}")
    check('empty canvas exports and re-imports', r['e'] and r['e2'] and r['smiles'] == '' and '  0  0' in r['mol'], r)
    # --- parallel calls do not mix results
    r = J("async()=>{await s.importStructure('smiles','CCO');return Promise.all(['smiles','inchikey','mol','smiles','inchi'].map(f=>s.exportStructure(f)))}")
    check('parallel exports', r[0] == r[3] and r[1].startswith('LFQSCWFLJHTTHZ') and 'V2000' in r[2] and r[4].startswith('InChI='), r)
    # --- events, undo, selection
    J("()=>{for(const k in ev)ev[k]=0}"); J("()=>s.importStructure('smiles','CCO')"); pg.wait_for_timeout(100); check('molchange on import', J("()=>ev.molchange") >= 1)
    J("()=>s.setSelection({atoms:'1,2',bonds:'1-2'})"); pg.wait_for_timeout(50)
    sel = J("()=>s.getSelection()"); check('selection round trip', sel == {'atoms': '1,2', 'bonds': '1-2'}, sel); check('selectionchange event', J("()=>ev.selectionchange") >= 1)
    J("()=>w.ketcher.editor.undo()"); pg.wait_for_timeout(50); check('undo event', J("()=>ev.undo") == 1); J("()=>w.ketcher.editor.redo()"); pg.wait_for_timeout(50); check('redo event', J("()=>ev.redo") == 1)
    check('undo after display change still works', J("async()=>{await s.importStructure('smiles','CCC');s.setDisplaySettings({carbonLabelVisible:true});await s.importStructure('smiles','CCN');w.ketcher.editor.undo();return s.exportStructure('smiles')}") == 'CCC')
    # --- draw with the mouse
    fr = pg.frame_locator('#sketch'); J("()=>s.clear()"); pg.wait_for_timeout(50); J("()=>{for(const k in ev)ev[k]=0}")
    fr.get_by_test_id('template-0').first.click(); bx = pg.locator('#sketch').bounding_box(); pg.mouse.click(bx['x'] + 450, bx['y'] + 300); pg.wait_for_timeout(200)
    smi = J("()=>s.exportStructure('smiles')"); check('mouse: draw benzene from toolbar', can(Chem.MolFromSmiles(smi)) == 'c1ccccc1', smi); check('mouse: molchange fires once', J("()=>ev.molchange") == 1, J("()=>ev"))
    # --- paste MRV into the editor window
    mrv = J("async()=>{await s.importStructure('smiles','Clc1ccccc1');const m=await s.exportStructure('mrv');s.clear();window.imp=[];s.addMolImportListener(t=>imp.push(t));return m}")
    J("([t])=>navigator.clipboard.writeText(t)", [mrv]); fr.get_by_test_id('template-0').first.click(); pg.mouse.click(bx['x'] + 500, bx['y'] + 450); J("()=>s.clear()"); pg.keyboard.press('ControlOrMeta+v'); pg.wait_for_timeout(900); pg.mouse.click(bx['x'] + 450, bx['y'] + 300); pg.wait_for_timeout(300)
    smi = J("()=>s.exportStructure('smiles')"); check('keyboard: paste MRV', can(Chem.MolFromSmiles(smi)) == 'Clc1ccccc1', smi); check('mol import listener', J("()=>imp.length") >= 1)
    # --- pasteStructure, display, highlight, buttons, templates
    r = J("async()=>{await s.importStructure('smiles','CCO');await s.pasteStructure('smiles','c1ccccc1');return s.exportStructure('smiles')}"); check('pasteStructure adds', can(Chem.MolFromSmiles(r)) == 'CCO.c1ccccc1', r)
    r = J("async()=>{w.ketcher.editor.undo();return s.exportStructure('smiles')}"); check('pasteStructure is one undo step', can(Chem.MolFromSmiles(r)) == 'CCO', r)
    pg.keyboard.press('ControlOrMeta+v'); pg.wait_for_timeout(600); r = J("async()=>{await s.importStructure('smiles','CCC');return s.exportStructure('smiles')}"); check('import while a paste is pending', r == 'CCC', r)
    r = J("async()=>{try{await s.pasteStructure('smiles','C1CC((');return 'resolved'}catch(e){return [e.message,await s.exportStructure('smiles')]}}"); check('bad paste rejects, drawing kept', r != 'resolved' and r[1] == 'CCC', r)
    r = J("()=>{s.setDisplaySettings({carbonLabelVisible:true,cpkColoring:false,implicitHydrogen:'ALL',backgroundColor:'#eef'});const d=s.getDisplaySettings();s.setDisplaySettings({carbonLabelVisible:false,cpkColoring:true,implicitHydrogen:'TERMINAL_AND_HETERO',backgroundColor:'#ffffff'});return d}")
    check('display settings', r['carbonLabelVisible'] and not r['cpkColoring'] and r['implicitHydrogen'] == 'ALL', r)
    J("()=>s.setHighlight([{indexes:{atoms:['1','2'],bonds:['1-2']},style:{color:'pink',opacity:.6}}])"); check('highlight', J("()=>w.ketcher.editor.highlights.getAll().length") == 1)
    J("()=>{window.clicked=0;s.addButton({name:'Save',toolbar:'N'},()=>clicked++);s.addTemplate({name:'Chlorobenzene',structure:arguments[0]})}" if False else "([t])=>{window.clicked=0;s.addButton({name:'Save',toolbar:'N'},()=>clicked++);s.clear();s.addTemplate({name:'PhCl',structure:t})}", [mrv])
    fr.get_by_role('button', name='Save', exact=True).last.click(); check('addButton handler', J("()=>clicked") == 1); fr.get_by_role('button', name='PhCl').click(); pg.wait_for_timeout(400)
    smi = J("()=>s.exportStructure('smiles')"); check('addTemplate places it', can(Chem.MolFromSmiles(smi)) == 'Clc1ccccc1', smi); pg.screenshot(path='/tmp/api.png')
    # --- the editor's own buttons
    m = Chem.MolFromSmiles('CC(=O)Oc1ccccc1C(=O)O'); AllChem.Compute2DCoords(m); G = Chem.MolToMolBlock(m).split('\n'); e = G.index('M  END'); V = Chem.MolToV3KMolBlock(m).split('\n')
    ui = {'good.mol': (G, 1), 'good3.mol': (V, 1), 'good.mrv': (Chem.MolToMrvBlock(m).split('\n'), 1), 'bond count.mol': (G[:3] + [G[3][:3] + ' 12' + G[3][6:]] + G[4:], 0), 'cut bonds.mol': (G[:e - 4], 0), 'cut atoms.mol': (G[:9], 0), 'zero.mol': (G[:3] + ['  0  0' + G[3][6:]] + G[4:], 0), 'cut3.mol': (V[:-6], 0), 'damaged.mrv': (dm['one of two damaged'].split('\n'), 0)}
    pg.keyboard.press('Escape'); bad = []; want = can(m)
    for name, (l, ok) in ui.items():
        for how in ('open', 'drop', 'paste'):
            J("()=>s.importStructure('smiles','CCO')"); text = '\n'.join(l)
            if how == 'open':
                fr.locator('[data-testid=open-file-button]:visible').first.click(); fr.locator('input[type=file]').first.set_input_files({'name': name, 'mimeType': 'text/plain', 'buffer': text.encode()}); pg.wait_for_timeout(500); fr.get_by_role('button', name='Open as New Project').click(); pg.wait_for_timeout(500)
            elif how == 'drop':
                fr.locator('[data-testid=open-file-button]:visible').first.click(); fr.locator('input[type=file]').first.wait_for(state='attached')
                J("([n,t])=>{const d=new w.DataTransfer();d.items.add(new w.File([t],n));const c=w.document.querySelector('input[type=file]').parentElement;for(const k of ['dragenter','dragover','drop'])c.dispatchEvent(new w.DragEvent(k,{dataTransfer:d,bubbles:true,cancelable:true}))}", [name, text]); pg.wait_for_timeout(500); fr.get_by_role('button', name='Add to Canvas').click(); pg.wait_for_timeout(600)
            else:
                J("t=>navigator.clipboard.writeText(t)", text); pg.keyboard.press('ControlOrMeta+v'); pg.wait_for_timeout(600)
            if how != 'open': pg.mouse.click(bx['x'] + 760, bx['y'] + 420); pg.wait_for_timeout(200)
            t = J("()=>s.exportStructure('smiles')"); got = can(Chem.MolFromSmiles(t)); err = J("()=>w.document.querySelector('.chemica-error')?.textContent||''")
            exp = ({want} if how == 'open' else {can(Chem.MolFromSmiles('CCO.CC(=O)Oc1ccccc1C(=O)O'))}) if ok else {'CCO'}
            if got not in exp or bool(err) == bool(ok): bad.append((name, how, got, err))
            for _ in range(2): pg.keyboard.press('Escape')
            for x in ('Close', 'Cancel'):
                if fr.get_by_role('button', name=x, exact=True).count(): fr.get_by_role('button', name=x, exact=True).first.click(); pg.wait_for_timeout(100)
    check(f'buttons: {len(ui)} files by open, drop and paste', not bad, bad)
    J("()=>s.importStructure('cxsmiles','C[C@@H](O)C(=O)O |&1:1|')"); pg.wait_for_timeout(200); fr.locator('[data-testid=save-file-button]:visible').first.click(); pg.wait_for_timeout(900); note = J("()=>w.document.querySelector('.chemica-notice')?.textContent||''"); fmt = J("()=>w.document.querySelector('[data-testid=file-format-list]')?.textContent||''"); pg.screenshot(path='/tmp/save.png')
    check('buttons: Save dialog warns about stereo', 'racemic' in note or 'Ket' in fmt, (note, fmt)); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    J("()=>s.importStructure('smiles','CCO')")
    # --- images
    r = J("async()=>[await s.exportStructure('png',{width:300,height:200}),await s.exportStructure('jpeg',{width:120,height:90,'background-color':'red'}),await s.exportStructure('svg',{width:300,height:200})]")
    import struct as st
    png = base64.b64decode(r[0].split(',')[1]); check('png size', r[0].startswith('data:image/png') and st.unpack('>II', png[16:24]) == (300, 200)); check('jpeg data URI', r[1].startswith('data:image/jpeg')); check('svg source', r[2].lstrip().startswith('<svg') and 'width="300"' in r[2], r[2][:200])
    open('/tmp/x.png', 'wb').write(png); open('/tmp/x.jpg', 'wb').write(base64.b64decode(r[1].split(',')[1]))
    r = J("async([t])=>{const m=await MarvinJSUtil.getPackage('sketch');return Promise.all([new m.ImageExporter({imageType:'image/png',settings:{width:100,height:80}}).render(t),new m.ImageExporter({imageType:'image/svg',inputFormat:'smiles'}).render('CCO')])}", [mrv])
    check('ImageExporter', r[0].startswith('data:image/png') and '<svg' in r[1][:300]); check('no page errors', not errs, errs)
    # --- div host, custom element
    pg = ctx.new_page(); pg.goto(H + '/test/other.html'); pg.add_script_tag(url=H + '/dist/js/client/client.js')
    r = pg.evaluate("async()=>{const e=await ChemaxonMarvinJs.createEditor('sketch');window.c=0;await e.on('molchange',()=>c++);await e.importStructure('smiles','CCO');const o=[await e.exportStructure('smiles'),await e.isEmpty(),(await e.getDisplaySettings()).cpkColoring];await new Promise(r=>setTimeout(r,200));let x;try{await e.importStructure('smiles','C1((')}catch(z){x=z.message}const q=e.importStructure('smiles','CCC'),cl=e.clear();await q;await cl;if(!await e.isEmpty())throw Error('clear lost');return [...o,c>0,x]}")
    check('createEditor in a <div>', r[0] in ('CCO', 'OCC', 'C(O)C') and r[1] is False and r[2] is True and r[3] and r[4], r)
    r = pg.evaluate("async()=>{const e=document.createElement('chemica-editor');document.body.append(e);await e.ready;await e.setStructure('c1ccccc1');return [await e.getStructure('smiles'),e.clientHeight]}"); check('<chemica-editor>', 'c' in r[0] and r[1] > 300, r)
    # --- moved at once after a change: the change must not be lost
    r = pg.evaluate("""async()=>{document.body.innerHTML='<div id=A style="height:400px"></div><div id=B style="height:400px"></div>';const el=document.createElement('chemica-editor');A.append(el);const e=await el.ready;const o=[];let to=B;const mv=()=>{to.append(el);to=to===B?A:B};const wait=t=>new Promise(r=>setTimeout(r,t));
      for(const f of [()=>e.importStructure('smiles','CCN'),()=>e.clear(),()=>e.pasteStructure('smiles','O'),()=>{e.importStructure('smiles','CCN')},()=>{e.clear()}]){await e.importStructure('smiles','CCC');await wait(300);await f();mv();o.push(await e.exportStructure('smiles'))}
      await e.importStructure('smiles','c1ccccc1');await wait(300);await e.dearomatize();mv();o.push(/=/.test(await e.exportStructure('smiles')));
      let once;const moved=new Promise(r=>{once=r});await e.importStructure('smiles','CCC');await wait(300);let armed=true;await e.on('molchange',()=>{if(armed){armed=false;mv();once()}});e.importStructure('smiles','CCCl');await moved;o.push(await e.exportStructure('smiles'));return o}""")
    check('move: right after replacing, clearing, pasting, or in an event', r == ['CCN', '', 'CCC.O', 'CCN', '', True, 'CCCl'], r)
    # --- the engine dies or hangs
    pw = ctx.new_page(); pw.add_init_script("const N=Worker;window.made=[];window.Worker=function(...a){const x=new N(...a);made.push(x);return x}"); pw.goto(H + '/test/host.html')
    r = pw.evaluate("""async()=>{const s=await MarvinJSUtil.getEditor('#sketch'),w=document.getElementById('sketch').contentWindow;await s.importStructure('smiles','CCO');const last=()=>w.made.at(-1),o=[];
      let p=s.exportStructure('smiles');await new Promise(r=>setTimeout(r,0));last().onerror(new ErrorEvent('error'));o.push(await p);
      last().terminate();const t=Date.now();o.push(await s.exportStructure('smiles').then(()=>'answered',e=>e.message),Date.now()-t<40000,await s.exportStructure('smiles'),w.made.length);
      for(let i=0;i<2500;i++)await w.ketcher.structService.convert({struct:'CCO',output_format:'chemical/x-daylight-smiles'});o.push(w.made.length);return o}""")
    check('engine: restarted after a crash or a hang, and lasts', r[0] == 'CCO' and 'too long' in r[1] and r[2] and r[3] == 'CCO' and r[4] == r[5] == 3, r); pw.close()
    # --- every way to include the library
    EL = '<chemica-editor id="structure"></chemica-editor>'; USE = "createEditor('s').then(async e=>{await e.importStructure('smiles','CCO');window.r=await e.exportStructure('inchikey')},e=>window.r=e.message)"; DIV = '<div id="s" style="height:400px"></div>'
    ways = {'plan example: <script type=module> and <chemica-editor>': '<script type="module" src="/dist/chemica.js"></script>' + EL, 'chemica.mjs and <chemica-editor>': '<script type="module" src="/dist/chemica.mjs"></script>' + EL,
      'classic script and <chemica-editor>': '<script src="/dist/chemica.js"></script>' + EL, 'module with ?v=1': '<script type="module" src="/dist/chemica.js?v=1"></script>' + EL,
      "import from chemica.mjs": DIV + '<script type="module">import {createEditor} from "/dist/chemica.mjs";' + USE + '</script>', 'dynamic import of chemica.js': DIV + '<script type="module">await import("/dist/chemica.js");Chemica.' + USE + '</script>',
      'module js/client/client.js': DIV + '<script type="module" src="/dist/js/client/client.js"></script><script type="module">ChemaxonMarvinJs.' + USE + '</script>'}
    import re as _re
    ctx.route('**/app/pages/way.html*', lambda x: x.fulfill(body='<!DOCTYPE html>' + ways[W[0]], content_type='text/html')); W = [None]
    ctx.route('**/bundle/app.js', lambda x: x.fulfill(body=open(root + '/dist/chemica.mjs').read(), content_type='text/javascript'))
    ways['bundled copy without folder'] = DIV + '<script type="module">import {createEditor} from "/bundle/app.js";' + USE + '</script>'; ways['bundled copy with folder'] = DIV + '<script type="module">import {createEditor} from "/bundle/app.js";' + USE.replace("('s')", "('s','/dist/')") + '</script>'
    for name in ways:
        W[0] = name; pg = ctx.new_page(); pg.goto(H + '/app/pages/way.html')
        if EL in ways[name]: r = pg.evaluate("async()=>{const e=document.getElementById('structure');await customElements.whenDefined('chemica-editor');const got=new Promise(r=>e.addEventListener('molchange',()=>r(true),{once:true}));try{await e.ready;await e.setStructure('CCO');await got;return await (await e.ready).exportStructure('inchikey')}catch(x){return x.message}}")
        else: pg.wait_for_function('window.r', timeout=60000); r = pg.evaluate('window.r')
        check('include: ' + name, ('not found in' in r and 'createEditor(element' in r) if name.endswith('without folder') else r.startswith('LFQSC'), r); pg.close()
    # --- other origin: refused by default, allowed through origin.js
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8131/test/other.html'); pg.add_script_tag(url=H + '/dist/chemica.js')
    r = pg.evaluate("async()=>{try{await Chemica.createEditor('denied');return 'allowed'}catch(e){return e.message}}"); check('other origin refused by default', 'not allowed' in r, r)
    ctx2 = b.new_context(); ctx2.route('**/js/origin.js', lambda x: x.fulfill(body=r"window.domains=/http:\/\/127\.0\.0\.1:8131/gm", content_type='text/javascript')); pg = ctx2.new_page(); pg.goto('http://127.0.0.1:8131/test/other.html'); pg.add_script_tag(url=H + '/dist/chemica.js')
    r = pg.evaluate("async()=>{const e=await Chemica.createEditor('sketch');await e.importStructure('smiles','CCO');return [await e.exportStructure('inchikey'),await e.exportStructure('inchikey')]}"); check('other origin allowed by origin.js', all(x.startswith('LFQSC') for x in r), r)
    b.close()
print(f'\n{n - fails}/{n} passed'); sys.exit(1 if fails else 0)
