"""API behaviour in a real browser. usage: python3 test/api.py"""
import sys, os, json, base64, traceback
sys.path.insert(0, os.path.dirname(__file__))
from server import serve
from playwright.sync_api import sync_playwright
from rdkit import Chem, RDLogger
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
    print(('ok    ' if ok else 'FAIL  ') + name + ('' if ok else f'   {str(info)[:300]}'))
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
    J("([t])=>navigator.clipboard.writeText(t)", [mrv]); fr.get_by_test_id('template-0').first.click(); pg.mouse.click(bx['x'] + 500, bx['y'] + 450); J("()=>s.clear()"); pg.keyboard.press('Control+v'); pg.wait_for_timeout(900); pg.mouse.click(bx['x'] + 450, bx['y'] + 300); pg.wait_for_timeout(300)
    smi = J("()=>s.exportStructure('smiles')"); check('keyboard: paste MRV', can(Chem.MolFromSmiles(smi)) == 'Clc1ccccc1', smi); check('mol import listener', J("()=>imp.length") >= 1)
    # --- pasteStructure, display, highlight, buttons, templates
    r = J("async()=>{await s.importStructure('smiles','CCO');await s.pasteStructure('smiles','c1ccccc1');return s.exportStructure('smiles')}"); check('pasteStructure adds', can(Chem.MolFromSmiles(r)) == 'CCO.c1ccccc1', r)
    r = J("async()=>{w.ketcher.editor.undo();return s.exportStructure('smiles')}"); check('pasteStructure is one undo step', can(Chem.MolFromSmiles(r)) == 'CCO', r)
    pg.keyboard.press('Control+v'); pg.wait_for_timeout(600); r = J("async()=>{await s.importStructure('smiles','CCC');return s.exportStructure('smiles')}"); check('import while a paste is pending', r == 'CCC', r)
    r = J("async()=>{try{await s.pasteStructure('smiles','C1CC((');return 'resolved'}catch(e){return [e.message,await s.exportStructure('smiles')]}}"); check('bad paste rejects, drawing kept', r != 'resolved' and r[1] == 'CCC', r)
    r = J("()=>{s.setDisplaySettings({carbonLabelVisible:true,cpkColoring:false,implicitHydrogen:'ALL',backgroundColor:'#eef'});const d=s.getDisplaySettings();s.setDisplaySettings({carbonLabelVisible:false,cpkColoring:true,implicitHydrogen:'TERMINAL_AND_HETERO',backgroundColor:'#ffffff'});return d}")
    check('display settings', r['carbonLabelVisible'] and not r['cpkColoring'] and r['implicitHydrogen'] == 'ALL', r)
    J("()=>s.setHighlight([{indexes:{atoms:['1','2'],bonds:['1-2']},style:{color:'pink',opacity:.6}}])"); check('highlight', J("()=>w.ketcher.editor.highlights.getAll().length") == 1)
    J("()=>{window.clicked=0;s.addButton({name:'Save',toolbar:'N'},()=>clicked++);s.addTemplate({name:'Chlorobenzene',structure:arguments[0]})}" if False else "([t])=>{window.clicked=0;s.addButton({name:'Save',toolbar:'N'},()=>clicked++);s.clear();s.addTemplate({name:'PhCl',structure:t})}", [mrv])
    fr.get_by_role('button', name='Save', exact=True).last.click(); check('addButton handler', J("()=>clicked") == 1); fr.get_by_role('button', name='PhCl').click(); pg.wait_for_timeout(400)
    smi = J("()=>s.exportStructure('smiles')"); check('addTemplate places it', can(Chem.MolFromSmiles(smi)) == 'Clc1ccccc1', smi); pg.screenshot(path='/tmp/api.png')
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
    # --- other origin: refused by default, allowed through origin.js
    pg = ctx.new_page(); pg.goto('http://127.0.0.1:8131/test/other.html'); pg.add_script_tag(url=H + '/dist/chemica.js')
    r = pg.evaluate("async()=>{try{await Chemica.createEditor('denied');return 'allowed'}catch(e){return e.message}}"); check('other origin refused by default', 'not allowed' in r, r)
    ctx.route('**/js/origin.js', lambda x: x.fulfill(body=r"window.domains=/http:\/\/127\.0\.0\.1:8131/gm", content_type='text/javascript'))
    r = pg.evaluate("async()=>{const e=await Chemica.createEditor('sketch');await e.importStructure('smiles','CCO');return [await e.exportStructure('inchikey'),await e.exportStructure('inchikey')]}"); check('other origin allowed by origin.js', all(x.startswith('LFQSC') for x in r), r)
    b.close()
print(f'\n{n - fails}/{n} passed'); sys.exit(1 if fails else 0)
