"""Check the shipped web worker and 3D exports independently using RDKit."""
import csv
import io
import math
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from rdkit import Chem
from rdkit.Chem import rdMolTransforms, rdMolAlign
from server import serve
from overlay import overlay

ROOT = Path(__file__).resolve().parents[1]
OUT = next((Path(arg) for arg in sys.argv[1:] if not arg.startswith('--')), None)
if OUT:
    OUT.mkdir(parents=True, exist_ok=True)

# Configuration is intentionally open only on the last two drawings.
SAMPLES = [
    'C', 'CC', 'C=C', 'C#C', 'CCC', 'CCCC', 'CCCCC', 'CCCCCC', 'CC(C)C', 'CC(C)(C)C',
    'CCO', '[H]OCC', '[13CH3]CO', '[2H]C(Cl)(Cl)Cl', 'CCl', 'CBr', 'CI', 'FC(F)(F)F',
    'CC(=O)C', 'CC(=O)O', 'CCOC(C)=O', 'CC#N', 'C#CC', 'CC#CC', 'CCC#N', 'COC', 'OCCO', 'CNC', 'CNC(=O)C',
    'CS', 'CS(=O)(=O)C', 'C1CC1', 'C1CCC1', 'C1CCCC1', 'C1CCCCC1', 'C1COCCO1',
    'c1ccccc1', 'c1ccncc1', 'c1ccc2ccccc2c1', 'Oc1ccccc1', 'c1ccccc1-c2ccccc2',
    'CC(=O)Oc1ccccc1C(=O)O', 'CN1C(=O)N(C)c2ncn(C)c2C1=O', 'CC(=O)Nc1ccc(O)cc1',
    'CC(=O)[O-]', 'CCC[NH3+]', '[NH3+]CC(=O)[O-]', 'C[N+](C)(C)C', 'C[N+](=O)[O-]',
    'C[C@H](O)C(=O)O', 'C[C@@H](O)C(=O)O', 'F[C@@](Cl)(Br)I', 'F[C@](Cl)(Br)I',
    'C[C@@H](Cl)[C@H](O)C', 'C[C@H](Cl)[C@H](O)C', 'N[C@@H](Cc1cnc[nH]1)C(=O)O',
    'C[C@H](O)[C@H](O)C', 'C[C@H](O)[C@@H](O)C', 'N[C@@H](C)C(=O)O',
    'C/C=C/C', r'C/C=C\C', 'F/C=C/F', r'F/C=C\F', 'COC(=O)/C=C/C(=O)OC',
    r'COC(=O)/C=C\C(=O)OC', 'C/C=C/[C@H](Cl)C', r'C/C=C\[C@@H](Cl)C',
    'OC[C@H]1O[C@H](O)[C@@H](O)[C@H](O)[C@@H]1O', 'OC[C@H]1O[C@@H](O)[C@@H](O)[C@H](O)[C@@H]1O',
    'N[C@@H](CC(=O)O)C(=O)O', 'N[C@@H](CS)C(=O)O', 'N[C@@H](CC1=CC=CC=C1)C(=O)O',
    'O=C(O)[C@@H]1CCCN1', '[13CH3][C@H](F)[13C@@H](O)Cl', 'O=C([18OH])C', '[15NH3+]CC(=O)[O-]',
    'CC(C)Cc1ccc([C@H](C)C(=O)O)cc1', 'CC(C)Cc1ccc([C@@H](C)C(=O)O)cc1',
    'CC(C)Cc1ccc(C(C)C(=O)O)cc1', 'CC=CC',
]
OPEN = set(SAMPLES[-2:])
audit = []


def check_structure(smiles, result):
    expected = Chem.MolFromSmiles(smiles)
    assert expected is not None
    expected_h = Chem.AddHs(expected)
    assert result['forceField'] == 'MMFF94' and result['energyUnit'] == 'kcal/mol'
    assert len(result['atoms']) == expected_h.GetNumAtoms(), smiles
    assert len(result['bonds']) == expected_h.GetNumBonds(), smiles
    ids = sorted(a['editorId'] for a in result['atoms'] if a['editorId'])
    assert ids == list(range(1, len(ids)+1))
    if smiles == '[H]OCC':
        assert len(ids) == 4
    if smiles in OPEN:
        assert any('Unspecified' in s for s in result['warnings'])
        Chem.RemoveStereochemistry(expected)
    else:
        assert not any('Unspecified' in s for s in result['warnings']), (smiles, result['warnings'])
    rows = result['conformers']
    assert 1 <= len(rows) <= result['attempted'] <= 20
    assert [r['energy'] for r in rows] == sorted(r['energy'] for r in rows)
    reference = None
    accepted = []
    table = Chem.GetPeriodicTable()
    for rank, row in enumerate(rows, 1):
        assert math.isfinite(row['energy'])
        assert abs(row['relativeEnergy'] - (row['energy'] - rows[0]['energy'])) < 1e-7
        mol = Chem.MolFromMolBlock(row['molfile'], removeHs=False)
        assert mol is not None and mol.GetConformer().Is3D(), smiles
        assert mol.GetNumAtoms() == expected_h.GetNumAtoms()
        assert mol.GetNumBonds() == expected_h.GetNumBonds()
        conf = mol.GetConformer()
        for i, atom in enumerate(mol.GetAtoms()):
            record = result['atoms'][i]
            assert (atom.GetSymbol(),atom.GetFormalCharge(),atom.GetIsotope()) == (record['element'],record['charge'],record['isotope'])
            assert not atom.GetAtomMapNum(), 'Temporary atom maps leaked'
            assert math.dist(list(conf.GetAtomPosition(i)), row['coordinates'][i]) < 1e-6
        # Discard any supplied annotations and recover stereo from coordinates.
        Chem.RemoveStereochemistry(mol)
        Chem.AssignStereochemistryFrom3D(mol, replaceExistingTags=True)
        heavy = Chem.RemoveHs(mol)
        iso = Chem.MolToSmiles(heavy)
        if reference is None:
            reference = iso
        assert reference == iso, ('Mixed stereoisomers', smiles, iso, reference)
        if smiles in OPEN:
            Chem.RemoveStereochemistry(heavy)
        assert Chem.MolToSmiles(heavy) == Chem.MolToSmiles(expected), (smiles, iso)
        order = [(k,k) for k in range(heavy.GetNumAtoms())]
        for other in accepted:
            # Align a copy. Original coordinates stay intact for all checks.
            rmsd = rdMolAlign.AlignMol(Chem.Mol(heavy), other, atomMap=order)
            assert rmsd >= 0.299, (smiles, rmsd)
        accepted.append(heavy)
        lengths = []
        for b in result['bonds']:
            i,j = b['a'],b['b']
            assert mol.GetBondBetweenAtoms(i,j) is not None
            distance = rdMolTransforms.GetBondLength(conf, i, j)
            radii = sum(table.GetRcovalent(mol.GetAtomWithIdx(k).GetAtomicNum()) for k in (i,j))
            assert 0.70*radii < distance < 1.32*radii, (smiles, distance, radii)
            lengths.append(distance)
        for i in range(mol.GetNumAtoms()):
            for j in range(i):
                if not mol.GetBondBetweenAtoms(i,j):
                    assert rdMolTransforms.GetBondLength(conf,i,j) > 1.1, (smiles, i, j)
        if smiles == 'C':
            assert abs(rdMolTransforms.GetAngleDeg(conf,1,0,2) - 109.47) < 1
        if smiles == 'C#C':
            assert rdMolTransforms.GetAngleDeg(conf,2,0,1) > 178
        if smiles == 'CC#N':
            assert rdMolTransforms.GetAngleDeg(conf,0,1,2) > 178
            assert 1.10 < rdMolTransforms.GetBondLength(conf,1,2) < 1.21
        if smiles == 'c1ccccc1':
            assert all(1.36 < d < 1.43 for d in lengths[:6])
            assert abs(rdMolTransforms.GetDihedralDeg(conf,0,1,2,3)) < 1
        if smiles == 'CCCC':
            phi = abs(rdMolTransforms.GetDihedralDeg(conf,0,1,2,3))
            assert phi > 170 if rank == 1 else 50 < phi < 80
        if smiles == 'CCO':
            assert 1.47 < rdMolTransforms.GetBondLength(conf,0,1) < 1.57
            assert 1.36 < rdMolTransforms.GetBondLength(conf,1,2) < 1.48
        audit.append((smiles,rank,iso,len(lengths),min(lengths),max(lengths),row['energy'],row['relativeEnergy']))
    if smiles == 'CCCC':
        assert len(rows) == 3
    return len(rows)

def geometry(page):
    js = page.evaluate
    js("async()=>{window.e=await Chemica.createEditor('sketch')}")
    assert js('()=>e.generateConformers()') is None
    for opts in [{'maxConformers': 0}, {'maxConformers': 51}, {'maxConformers': 1.5}, {'optimize': False}, {'forceField':'UFF'}]:
        assert js('opts=>e.generateConformers(opts).then(()=>false,()=>true)', opts)
    for s in ['CCO>>CC=O', '*CO', 'C[CH2]', 'C[SiH3]', 'O', 'C'*81]:
        assert js("""async s=>{await e.importStructure('smiles',s);
            return e.generateConformers().then(()=>false,()=>true)}""", s), s
    assert js("""async()=>{await e.importStructure('cxsmiles','C[C@@H](O)C(=O)O |&1:1|');
        return e.generateConformers().then(()=>false,err=>err.message.includes('AND/OR'))}""")
    mapped = js("""async()=>{await e.importStructure('smiles','[CH3:8][CH2:12][OH:3]');
        return (await e.generateConformers({maxConformers:1})).conformers[0].molfile}""")
    assert [a.GetAtomMapNum() for a in Chem.MolFromMolBlock(mapped).GetAtoms()] == [8,12,3]
    for smiles in ['[Na+].CC(=O)[O-]', 'CC.[Cl-]', 'CCO.CCCC', 'C[C@H](O)C(=O)[O-].[K+]',
                   'CCO.O', '[Na+].[Cl-]', '[Gd+3].CC(=O)[O-]', '[13CH3:7]C.[Na+:6].[Cl-]']:
        layout = js("""async s=>{await e.importStructure('smiles',s);
            const before=await e.exportStructure('ket');
            const result=await e.generateConformers({maxConformers:3});
            if (before!==await e.exportStructure('ket')) throw Error('Fragments changed');
            return result}""",smiles)
        assert layout['source']=='fragments' and len(layout['fragments'])==smiles.count('.')+1
        assert layout['forceField'] is None and layout['conformers'][0]['energy'] is None
        assert any('arbitrary' in w for w in layout['warnings'])
        if 'Gd' in smiles:
            assert any('coordination' in w for w in layout['warnings'])
        actual=Chem.MolFromMolBlock(layout['conformers'][0]['molfile'],removeHs=False)
        assert actual and Chem.MolToSmiles(Chem.RemoveHs(actual))==Chem.MolToSmiles(Chem.MolFromSmiles(smiles)),smiles
        ids=sorted(a['editorId'] for a in layout['atoms'] if a['editorId'])
        assert ids==list(range(1,len(ids)+1))
        for idx,a in enumerate(layout['atoms']):
            for j,b in enumerate(layout['atoms'][:idx]):
                if a['fragment']!=b['fragment']:
                    assert rdMolTransforms.GetBondLength(actual.GetConformer(),idx,j)>=3.999
    assert js("""async()=>{await e.importStructure('smiles','C[Mg]Br');
        return e.generateConformers().then(()=>false,err=>err.message.includes('coordination'))}""")
    for smi,limit in [('CCCCCCCCCC',50), ('CCCCCCCC',32), ('CCCCCC',20), ('CCCC',10)]:
        r=js("""async s=>{await e.importStructure('smiles',s);return e.generateConformers()}""",smi)
        assert r['maxConformers']==limit and r['attempted']<=limit
        assert sorted(r['diverseOrder'])==list(range(len(r['conformers'])))
        if limit>10:
            assert r['attempted']>10
            assert sorted(r['mlOrder'])==list(range(len(r['conformers'])))
            assert r['rankingReason'] is None
        else:
            assert r['mlOrder'] is None and '6–40' in r['rankingReason']
    for smi in ['[13CH3]CCCCCC', 'CCCCCC(=O)[O-]']:
        r=js("""async s=>{await e.importStructure('smiles',s);return e.generateConformers({maxConformers:6})}""",smi)
        assert len(r['conformers'])>1 and r['mlOrder'] is None
        assert 'isotope' in r['rankingReason']
    print('Disconnected fragments, maps, isotopes, metal warnings, adaptive sampling and ordering passed',flush=True)
    for smiles in ['O=[S@@]1N=C(c2ccccc2)Nc2ccccc21', 'O=[S@]1N=C(c2ccccc2)Nc2ccccc21',
                   # Opposite handedness in symmetric fused rings (COD 2201022).
                   'CC[C@]12[C@H]3C(=O)N(C)C(=O)N(C)[C@@]3(CC)[C@H]1C(=O)N(C)C(=O)N2C',
                   'CC[C@@]12[C@@H]3C(=O)N(C)C(=O)N(C)[C@]3(CC)[C@@H]1C(=O)N(C)C(=O)N2C',
                   'O=C(Oc1ccc(Br)cc1)c1ccccc1', 'CC1=C(P(=O)(c2ccccc2)c2ccccc2)[C@H]2c3ccccc3[C@@H]1c1ccccc12']:
        output=js("""async s=>{await e.importStructure('smiles',s);
            return (await e.generateConformers({maxConformers:3})).conformers}""",smiles)
        assert output
        for row in output:
            mol=Chem.MolFromMolBlock(row['molfile'],removeHs=False)
            Chem.RemoveStereochemistry(mol)
            Chem.AssignStereochemistryFrom3D(mol,replaceExistingTags=True)
            assert Chem.MolToSmiles(Chem.RemoveHs(mol))==Chem.MolToSmiles(Chem.MolFromSmiles(smiles)),smiles
    print('Symmetric ring enantiomers, sulfur double-bond wedges in both configurations, empty torsion search and bridged geometry passed',flush=True)
    failures = []
    total = rejected = attempts = 0
    for s in SAMPLES:
        data = js("""async s=>{
          await e.importStructure('smiles',s);
          const before=await e.exportStructure('ket');
          const maxConformers=s==='CCCCCC'?20:5;
          const r=await e.generateConformers({maxConformers}).catch(ex=>({error:ex.message}));
          if(before!==await e.exportStructure('ket'))throw Error('Drawing modified');
          return r;
        }""", s)
        try:
            assert 'error' not in data, data.get('error')
            total += check_structure(s, data)
            rejected += data['rejected']
            attempts += data['attempted']
        except Exception as exc:
            import traceback
            failures.append((s,traceback.extract_tb(exc.__traceback__)[-1].lineno,repr(exc)))
            print('FAIL',failures[-1],flush=True)
    if OUT:
        with (OUT/'geometry.csv').open('w', newline='') as f:
            w=csv.writer(f)
            w.writerow(['input_smiles','rank','stereo_from_xyz','bonds','shortest_bond_A','longest_bond_A','energy_kcal_mol','relative_kcal_mol'])
            w.writerows(audit)
    assert not failures, failures
    print(len(SAMPLES),'drawings,',attempts,'sampled,',rejected,'rejected,',total,'unique conformers and',sum(r[3] for r in audit),'bonds verified',flush=True)

def viewer(page, url, requests):
    page.goto(url+'/demo/index.html#ionization')
    page.locator('#analysis #view').wait_for()
    assert not any('/conformers/' in r for r in requests)
    page.route('**/conformers/resources.json',lambda route:route.fulfill(status=503,body=''),times=1)
    page.locator('#tab-3d').click()
    panel = page.locator('#panel-3d')
    panel.get_by_text('Cannot load conformers/resources.json',exact=False).wait_for()
    panel.locator('#retry').click()
    buttons = panel.locator('#list button')
    buttons.first.wait_for()
    assert panel.locator('#rank').input_value()=='ml'
    assert 'XGBoost' in panel.locator('#rankNote').inner_text()
    assert panel.locator('#limit option[value="50"]').count()==1
    panel.locator('#rank').select_option('diverse')
    assert 'XGBoost' not in panel.locator('#rankNote').inner_text()
    panel.locator('#rank').select_option('energy')
    assert page.url.endswith('#3d') and buttons.count() == 2
    assert not any('/nmr/' in r for r in requests)
    canvas = panel.locator('canvas')
    def pixels():
        page.wait_for_timeout(100)
        return canvas.evaluate("c=>c.toDataURL()")
    first = pixels()
    assert len(first) > 5000
    if OUT:
        page.screenshot(path=OUT/'viewer.png')
    buttons.nth(1).click()
    assert buttons.nth(1).get_attribute('aria-pressed') == 'true'
    assert pixels() != first
    for ext in ('mol','sdf'):
        with page.expect_download() as pending:
            panel.locator('#'+ext).click()
        blob = Path(pending.value.path()).read_bytes()
        assert pending.value.suggested_filename == 'chemica-3d.'+ext
        if ext == 'mol':
            current = Chem.MolFromMolBlock(blob.decode(), removeHs=False)
        else:
            all_rows = list(Chem.ForwardSDMolSupplier(io.BytesIO(blob),removeHs=False))
            assert len(all_rows) == buttons.count()
            assert sorted(m.GetIntProp('ML_DIVERSITY_RANK') for m in all_rows)==[1,2]
            assert all_rows[0].GetDoubleProp('RELATIVE_KCAL_MOL') == 0
            assert all_rows[1].GetDoubleProp('RELATIVE_KCAL_MOL') > 0
            assert current.GetConformer().GetPositions().tolist() == all_rows[1].GetConformer().GetPositions().tolist()
    buttons.first.click()
    assert pixels() == first
    panel.locator('#style').select_option('space')
    assert pixels() != first
    panel.locator('#style').select_option('ball')
    panel.locator('#hydrogens').uncheck()
    assert pixels() != first
    assert panel.locator('#target option').count() == 14
    panel.locator('#hydrogens').check()
    assert pixels() == first
    canvas.press('ArrowLeft')
    assert pixels() != first
    panel.locator('#reset').click()
    assert pixels() == first
    box=canvas.bounding_box()
    x,y = box['x']+box['width']/2,box['y']+box['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+60,y-15,steps=5)
    page.mouse.up()
    assert pixels() != first
    panel.locator('#reset').click()
    panel.locator('#in').click()
    assert pixels() != first
    panel.locator('#out').click()
    assert pixels() == first
    # Pick a red oxygen in the rendered model. Verify actual editor selection.
    pos=canvas.evaluate("""c=>{
      const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      const red=i=>p[i]>125 && p[i+1]<0.35*p[i] && p[i+2]<0.38*p[i];
      for(let j=0;j<p.length;j+=4) if(red(j) && red(j+32) && red(j-32) &&
          red(j+32*c.width) && red(j-32*c.width))
        return [(j/4%c.width)*c.clientWidth/c.width,Math.floor(j/4/c.width)*c.clientHeight/c.height];
    }""")
    box=canvas.bounding_box()
    page.mouse.click(box['x']+pos[0],box['y']+pos[1])
    assert panel.locator('#reading').inner_text().startswith('O '), (pos,box,panel.locator('#reading').inner_text())
    page.wait_for_function("""()=>document.querySelector('#drawing iframe').contentWindow.ketcher.editor.selection()?.atoms?.length===1""")
    page.evaluate("""()=>document.querySelector('#drawing iframe').contentWindow.ketcher.editor.selection({atoms:[0,1]})""")
    panel.get_by_text('C 1 – C 2', exact=True).wait_for()
    target = panel.locator('#target')
    for mode,n in [('Distance',2),('Angle',3)]:
        panel.get_by_role('button',name=mode,exact=True).click()
        for i in range(n):
            target.select_option(str(i))
        value=float(panel.locator('#reading[data-value]').get_attribute('data-value'))
        conf=all_rows[0].GetConformer()
        expected=rdMolTransforms.GetBondLength(conf,0,1) if n==2 else rdMolTransforms.GetAngleDeg(conf,0,1,2)
        assert abs(value-expected)<1e-6,(value,expected)
    for width in (1024,768,390,320):
        page.set_viewport_size({'width':width,'height':850})
        page.wait_for_timeout(120)
        assert page.locator('[role=tablist]').evaluate('el=>el.scrollWidth<=el.clientWidth')
        assert panel.locator('#content').evaluate('el=>el.scrollWidth<=el.clientWidth')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if OUT:
        page.locator('aside').screenshot(path=OUT/'mobile.png')
    panel.locator('#rank').select_option('ml')
    page.locator('#examples').select_option(label='Octane')
    panel.get_by_text('Auto · 32',exact=True).wait_for(state='attached')
    assert 'XGBoost' in panel.locator('#rankNote').inner_text()
    with page.expect_download() as pending:
        panel.locator('#sdf').click()
    ranked=list(Chem.ForwardSDMolSupplier(io.BytesIO(Path(pending.value.path()).read_bytes())))
    assert len(ranked)>2
    by_ml=sorted(range(len(ranked)),key=lambda i:ranked[i].GetIntProp('ML_DIVERSITY_RANK'))
    assert [int(b.get_attribute('data-index')) for b in buttons.all()]==by_ml
    if OUT:
        page.locator('aside').screenshot(path=OUT/'ml-mobile.png')
        page.set_viewport_size({'width':1440,'height':1080})
        page.screenshot(path=OUT/'ml-viewer.png')
        page.set_viewport_size({'width':320,'height':850})
    panel.locator('#limit').select_option('1')
    panel.get_by_text('1 kept of 1').wait_for()
    assert panel.locator('#rank').is_disabled()
    page.locator('#examples').select_option(label='Sodium acetate')
    panel.get_by_text('Spacing and orientation are arbitrary',exact=False).wait_for()
    assert canvas.is_visible() and not panel.locator('#list').is_visible()
    panel.get_by_role('button',name='Distance',exact=True).click()
    target.select_option('0')
    sodium = target.locator('option').filter(has_text='Na').get_attribute('value')
    target.select_option(sodium)
    assert 'one fragment' in panel.locator('#reading').inner_text()
    assert not panel.locator('#reading[data-value]').count()
    with page.expect_download() as download:
        panel.locator('#sdf').click()
    exported = Path(download.value.path()).read_text()
    assert 'MMFF94_KCAL_MOL' not in exported and 'CHEMICA_WARNINGS' in exported
    assert 'arbitrary' in exported
    part = panel.locator('#part')
    part.select_option('0')
    assert panel.locator('#list').is_visible()
    part.select_option('')
    # Read experimental coordinates without writing to the editor, including
    # a real nine-coordinate Gd complex with V3000 dative bonds.
    gd = (ROOT/'test/fixtures/gd-2010799.mol').read_text()
    before = page.locator('#input').input_value()
    file = panel.locator('#file')
    file.set_input_files(str(ROOT/'test/fixtures/gd-2010799.mol'))
    panel.get_by_text('File coordinates',exact=True).wait_for()
    assert 'No coordination geometry was predicted' in panel.locator('#warning').inner_text()
    assert page.locator('#input').input_value()==before and 'Na' in before
    assert len(pixels())>5000
    target.select_option('0')
    target.select_option('1')
    assert abs(float(panel.locator('#reading').get_attribute('data-value'))-2.496)<.003
    if OUT: page.locator('aside').screenshot(path=OUT/'imported-metal-mobile.png')
    page.set_viewport_size({'width':1440,'height':1060})
    if OUT: page.locator('aside').screenshot(path=OUT/'imported-metal.png')
    with page.expect_download() as download:
        panel.locator('#mol').click()
    assert Path(download.value.path()).read_text()==gd
    source=gd+'$$$$\n'+Chem.MolToMolBlock(all_rows[0])+'>  <SOURCE>\nexample\n\n$$$$\n'
    file.set_input_files({'name':'two.sdf','mimeType':'chemical/x-mdl-sdfile','buffer':source.encode()})
    part.select_option('1')
    assert 'Gd' not in target.inner_text()
    with page.expect_download() as download:
        panel.locator('#sdf').click()
    assert Path(download.value.path()).read_text()==source
    file.set_input_files({'name':'bad.mol','mimeType':'chemical/x-mdl-molfile','buffer':b'bad'})
    panel.locator('#fileError').wait_for()
    assert part.input_value()=='1'
    panel.locator('#back').click()
    panel.get_by_text('Spacing and orientation are arbitrary',exact=False).wait_for()
    page.locator('#examples').select_option(label='Ibuprofen')
    panel.get_by_text('Unspecified stereochemistry',exact=False).wait_for()
    page.locator('section #clear').click()
    panel.get_by_text('Draw or import a molecule',exact=False).wait_for()
    page.locator('#tab-properties').click()
    assert panel.locator('canvas').count() == 0
    print('3D tab, selection, rotation, zoom, measurements, exports, mobile and failed asset recovery passed')

def main():
    server = serve(0, str(ROOT))
    url = 'http://127.0.0.1:' + str(server.server_port)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={'width':1440,'height':1000})
            page.set_default_timeout(15000)
            errors, requests = [], []
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('request',lambda r:requests.append(r.url))
            page.goto(url+'/test/other.html')
            page.add_script_tag(url=url+'/dist/chemica.js')
            if '--ui-only' not in sys.argv:
                geometry(page)
            page.evaluate('''() => {
                const host = document.createElement('div');
                host.id = 'test-retry';
                document.body.append(host);
                window.limits = [];
                window.stubPanel = Chemica.mount3D(host,{
                    on(){}, off(){}, getSelection(){return {atoms:[]}}, setSelection(){},
                    async generateConformers({maxConformers}){
                        limits.push(maxConformers);
                        throw Error('3D generation timed out.');
                    }
                },{maxConformers:50});
            }''')
            retry=page.locator('#test-retry')
            retry.locator('#smaller').click()
            retry.locator('#retry').wait_for()
            assert page.evaluate('limits')==[50,5]
            assert retry.locator('#smaller').is_hidden()
            page.evaluate('stubPanel.destroy()')
            requests.clear()
            viewer(page, url, requests)
            overlay(page,url,OUT)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
