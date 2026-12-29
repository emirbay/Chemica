"""Browser regression suite for ¹H assignments, lazy assets and the shared NMR tab."""
import csv
import gzip
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from rdkit import Chem
from server import serve

root = Path(__file__).resolve().parents[1]
server = serve(0, str(root))
url = f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1420, 'height': 970})
    page.set_default_timeout(12000)
    errors, requests = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda req: requests.append(req.url))
    js = page.evaluate
    page.goto(url + '/test/other.html')
    page.add_script_tag(url=url + '/dist/chemica.js')
    js("async()=>{window.e=await Chemica.createEditor('sketch')}")
    assert js("()=>e.predictNMR({nucleus:'1H'})") is None

    def predict(smiles):
        return js("""async smiles => {
            await e.importStructure('smiles',smiles);
            const before = await e.exportStructure('ket');
            let result;
            try { result = await e.predictNMR({nucleus:'1H'}); }
            catch (err) { result = {error:err.message}; }
            if (before !== await e.exportStructure('ket')) throw Error('Changed structure');
            return result;
        }""", smiles)

    def check(smiles, total, counts, exchange=0):
        result = predict(smiles)
        assert result.get('protonCount') == total, (smiles, result)
        rows = result['signals'] + result['unmatched'] + result['exchangeable']
        assert sum(s['count'] for s in rows) == total
        assert sorted(s['count'] for s in result['signals']) == counts, (smiles, result)
        assert sum(s['count'] for s in result['exchangeable']) == exchange
        assert len(set(s['id'] for s in rows)) == len(rows)
        assert all(s['level'] >= 3 and s['confidence'] in ('high','medium','low') for s in result['signals'])
        return result

    for smi in ['CC.O', 'C[NH3+]', '[Na+]', 'C[CH2]', 'CCO>>CC=O', '*CC', 'C'*41]:
        assert 'error' in predict(smi), smi
    assert not any('/nmr/' in r for r in requests)
    assert js("""async()=>{try {await e.predictNMR({nucleus:'1H',solvent:'bad'}); return false;}
             catch(err){return err.message.includes('solvent')}}""")
    assert not any('/nmr/' in r for r in requests)
    # A broken optional asset must not poison the cache or block the other nucleus.
    page.route('**/nmr/1h.json.gz', lambda route: route.fulfill(status=503, body=''), times=1)
    assert '1h.json.gz' in predict('CCO')['error']
    assert js('()=>e.predictNMR()')['nucleus'] == '13C'
    page.route('**/nmr/1h.json.gz', lambda route: route.fulfill(status=200, json={
        'nucleus':'1H','version':2,'entries':{'old':[1.2, 1, None]},'solvents':{'D2O':{}}}), times=1)
    assert '1h.json.gz' in predict('CCO')['error']
    ethanol = check('CCO', 6, [2,3], 1)
    assert [s['atoms'] for s in ethanol['signals']] == [[2],[1]]
    assert ethanol['solvent'] == 'all' and ethanol['solventMatches'] == 0
    heavy_water = js("()=>e.predictNMR({nucleus:'1H',solvent:'D2O'})")
    assert heavy_water['solventMatches'] == 1 and heavy_water['signals'][1] == ethanol['signals'][1]
    assert heavy_water['signals'][0]['solventUsed'] == 'D2O'
    for smiles in ['[H]OCC', '[1H]OCC', 'OCC', 'C(C)O', '[13CH3]CO']:
        explicit = check(smiles, 6, [2,3], 1)
        assert [s['ppm'] for s in explicit['signals']] == [s['ppm'] for s in ethanol['signals']]
        if smiles.startswith('[') and 'H]' in smiles:
            assert explicit['exchangeable'][0]['atoms'] == [2], explicit
            assert explicit['exchangeable'][0]['hydrogens'] == [1], explicit
    assert ethanol['signals'][0]['oxygenEnvironment'] == 'OH' and ethanol['signals'][0]['ppm'] == 3.685
    for smi, total_h, expected, count, atoms in [
        ('OCCO',6,[4],2,[1,4]), ('O=C(O)CCC(=O)O',6,[4],2,[3,8]),
        ('Oc1cc(O)ccc1',6,[1,1,2],2,[1,5]), ('NCCN',8,[4],4,[1,4]), ('SCCS',6,[4],2,[1,4])
    ]:
        donor = check(smi, total_h, expected, count)['exchangeable']
        assert len(donor) == 1 and donor[0]['atoms'] == atoms and 'ppm' not in donor[0], donor
    explicit = check('[H]OCCO[H]', 6, [4], 2)['exchangeable'][0]
    assert explicit['atoms'] == [2,5] and explicit['hydrogens'] == [1,6], explicit
    assert len(predict('CC(O)CO')['exchangeable']) == 2
    a, b = predict('Oc1ccccc1'), predict('c1ccc(cc1)O')
    assert a['method'] == b['method'] == 'HOSE+ridge'
    assert [s['ppm'] for s in a['signals']] == [s['ppm'] for s in b['signals']]
    check('CC(C)O', 8, [1,6], 1)
    check('CC(=O)C', 6, [6])
    check('c1ccccc1', 6, [6])
    assert check('[2H]C(Cl)(Cl)Cl', 0, [])['deuterated']
    assert check('[2H]CO', 3, [2], 1)['signals'][0]['type'] == 'CH2D'
    assert check('[3H]CO', 3, [2], 1)['signals'][0]['type'] == 'CH2T'
    assert check('ClC(Cl)Cl', 1, [])['unmatched'][0]['atoms'] == [2]
    for smi, atom in [('C=CCl',1), ('C[C@H](O)CCl',4)]:
        pair = [s for s in predict(smi)['signals'] if atom in s['atoms']]
        assert len(pair) == 2 and all(s['count'] == 1 and s['unordered'] and not s['unresolved'] for s in pair), pair
        assert abs(pair[0]['ppm'] - pair[1]['ppm'] - pair[0]['pairGap']) < 1e-6
    explicit = [s for s in predict('[H]C([H])=CCl')['signals'] if s.get('unordered')]
    assert len(explicit) == 2 and all(s['hydrogens'] == [1,3] for s in explicit), explicit
    assert sum(r.endswith('/1h.json.gz') for r in requests) == 3
    print('Recovery, mapping, isotope accounting, stereotopic pairs and expected counts passed')
    # Go through the actual drawing converter, without the training atom maps.
    total = 0
    with gzip.open(root / 'test/proton-test.json.gz') as handle:
        samples = json.load(handle)
    for row in samples:
        mol = Chem.MolFromMolBlock(row['molfile'], removeHs=False)
        expected = sum(a.GetTotalNumHs(includeNeighbors=True) for a in mol.GetAtoms() if a.GetAtomicNum() != 1)
        for atom in mol.GetAtoms():
            atom.SetAtomMapNum(0)
        result = predict(Chem.MolToSmiles(Chem.RemoveHs(mol)))
        assert result.get('protonCount') == expected, (row['id'], result)
        assert sum(s['count'] for s in result['signals'] + result['unmatched'] + result['exchangeable']) == expected
        total += expected
    assert (len(samples), total) == (86, 1072)
    print('All 86 held-out drawings conserve 1,072 protons against RDKit')
    page.goto(url + '/test/other.html')
    js("""async()=>{
      const api = await import('/dist/chemica.mjs');
      window.editor = await api.createEditor('sketch');
      await editor.importStructure('smiles','CCO');
      window.panel = api.mountNMR(document.querySelector('#denied'),editor,{nucleus:'1H',solvent:'CDCl3'});
    }""")
    assert js('panel.getNucleus()') == '1H'
    assert js('panel.getSolvent()') == 'CDCl3'
    assert js("""()=>{try {panel.setSolvent('bad'); return false;} catch {return panel.getSolvent()==='CDCl3'}}""")
    page.locator('#denied').get_by_text('2 of 2 shifts', exact=False).wait_for()
    js("()=>{panel.setSolvent('all');panel.setSolvent('CDCl3');panel.setSolvent('D2O')}")
    page.locator('#denied').get_by_text('1 of 2 shifts', exact=False).wait_for()
    page.locator('#denied #rows button').first.wait_for()
    assert js("""()=>{try {panel.setNucleus('19F'); return false;} catch {return panel.getNucleus()==='1H'}}""")
    js("""()=>{panel.setNucleus('13C');panel.setNucleus('1H');panel.setNucleus('13C')}""")
    page.locator('#denied').get_by_text('2 carbons ·', exact=False).wait_for()
    js("()=>{panel.setNucleus('1H');panel.destroy();panel.refresh()}")
    assert not page.locator('#denied div').count()
    requests.clear()
    page.goto(url + '/demo/index.html#nmr')
    tab = page.locator('#panel-nmr')
    tab.get_by_text('9 carbons ·', exact=False).wait_for()
    assert not tab.locator('#solvent').is_visible()
    assert not any(r.endswith('/1h.json.gz') for r in requests)
    page.locator('#examples').select_option(label='Ethanol')
    tab.locator('#nucleus-13c').focus()
    page.keyboard.press('ArrowRight')
    tab.get_by_text('6 protons · 2 assignments', exact=False).wait_for()
    assert tab.locator('#plot .line').count() == 2
    assert tab.locator('#data').get_attribute('href').endswith('/1h.json.gz')
    assert tab.locator('#rows .count').all_text_contents() == ['2H', '3H', '1H']
    assert tab.locator('#solvent').input_value() == 'all'
    tab.locator('#solvent').select_option('D2O')
    tab.get_by_text('1 of 2 shifts', exact=False).wait_for()
    assert tab.locator('#rows .solvent-used').all_text_contents() == ['D₂O', 'Pooled']
    tab.locator('#rows button').first.click()
    tab.locator('#rows button[aria-pressed=true]').first.wait_for()
    tab.locator('#in').click()
    assert tab.locator('#full').is_enabled()
    tab.locator('#full').click()
    with page.expect_download() as download:
        tab.locator('#save').click()
    assert download.value.suggested_filename == 'chemica-1h.csv'
    with Path(download.value.path()).open() as f:
        rows = list(csv.DictReader(f))
    assert [r['expected_h'] for r in rows] == ['2','3','1']
    assert rows[2]['status'] == 'exchangeable' and rows[2]['predicted_ppm'] == ''
    assert float(rows[0]['predicted_ppm']) == heavy_water['signals'][0]['ppm']
    assert rows[0]['oxygen_environment'] == 'OH' and rows[0]['aromatic_correction_ppm'] == ''
    assert [r['solvent_used'] for r in rows] == ['D2O','all','']
    assert all(r['requested_solvent'] == 'D2O' and not r['pair_gap_ppm'] for r in rows)
    page.locator('#tab-ionization').click()
    page.locator('#tab-nmr').click()
    tab.get_by_text('6 protons ·', exact=False).wait_for()
    assert tab.locator('#nucleus-1h').is_checked()
    assert tab.locator('#solvent').input_value() == 'D2O'
    if len(sys.argv) > 1:
        tab.screenshot(path=sys.argv[1]+'/ethanol.png')
    page.locator('#input').fill('Oc1cc(O)ccc1')
    page.locator('#apply').click()
    tab.get_by_text('6 protons · 3 assignments', exact=False).wait_for()
    group = tab.locator('#rows button[data-status="exchangeable"]')
    assert group.count() == 1 and group.locator('.count').inner_text() == '2H'
    assert tab.locator('#rows .correction').count() == 3
    group.click()
    page.wait_for_function("()=>document.querySelector('#drawing iframe').contentWindow.ketcher.editor.selection()?.atoms?.length===2")
    with page.expect_download() as download:
        tab.locator('#save').click()
    with Path(download.value.path()).open() as f:
        records = list(csv.DictReader(f))
    assert len(records) == 4 and records[-1]['parent_atom_ids'] == '1 5' and records[-1]['expected_h'] == '2'
    for r in records[:3]:
        assert abs(float(r['aromatic_reference_ppm']) + float(r['aromatic_correction_ppm']) - float(r['predicted_ppm'])) < 1e-6
    if len(sys.argv) > 1:
        tab.screenshot(path=sys.argv[1]+'/resorcinol.png')
    page.locator('#input').fill('C=CCl')
    page.locator('#apply').click()
    tab.get_by_text('3 protons ·', exact=False).wait_for()
    assert tab.locator('#rows .pair').count() == 2
    assert tab.locator('#rows .limited').count() == 3
    with page.expect_download() as download:
        tab.locator('#save').click()
    with Path(download.value.path()).open() as f:
        paired = [r for r in csv.DictReader(f) if r['unordered_pair'] == 'true']
    assert all(r['limited_reference'] == 'true' for r in paired)
    assert len(paired) == 2 and all(int(r['pair_structures']) >= 3 and r['pair_solvent'] == 'all' for r in paired)
    assert abs(float(paired[0]['predicted_ppm']) - float(paired[1]['predicted_ppm']) - float(paired[0]['pair_gap_ppm'])) < 1e-6
    tab.locator('#rows .pair').first.click()
    page.wait_for_function("""()=>document.querySelector('#panel-nmr>div').shadowRoot
      .querySelectorAll('#rows button[aria-pressed=true]').length===2""")
    for width in (1024,768,390,320):
        page.set_viewport_size({'width':width,'height':850})
        page.wait_for_timeout(140)
        assert js('document.documentElement.scrollWidth<=innerWidth'), width
        assert tab.locator('#conditions').evaluate('e=>e.scrollWidth<=e.clientWidth'), width
        assert tab.locator('#results').evaluate('e=>e.scrollWidth<=e.clientWidth'), width
        assert tab.locator('#rows button').evaluate_all('rows=>rows.every(b=>b.scrollWidth<=b.clientWidth)'), width
    if len(sys.argv) > 1:
        tab.screenshot(path=sys.argv[1]+'/mobile.png')
    page.locator('#input').fill('O=C(O)[C@H]1NCCS1')
    page.locator('#apply').click()
    tab.locator('#rows .unresolved').first.wait_for()
    page.locator('#input').fill('[2H]C(Cl)(Cl)Cl')
    page.locator('#apply').click()
    tab.get_by_text('No ¹H nuclei', exact=False).wait_for()
    assert not tab.locator('#plot').is_visible()
    page.locator('#input').fill('C[NH3+]')
    page.locator('#apply').click()
    tab.get_by_text('without formal charges', exact=False).wait_for()
    tab.locator('#nucleus-13c').check()
    tab.get_by_text('Methylammonium iodide', exact=False).wait_for()
    assert tab.locator('#summary').inner_text().startswith('0 of 1 carbon matched')
    assert not errors, errors
    print('ES module, nucleus switching, linked rows, mobile layout, CSV and error recovery passed')
    browser.close()
server.shutdown()
server.server_close()
