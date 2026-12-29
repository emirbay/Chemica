"""Browser tests for the optional HOSE predictor and its shared editor tab."""
import csv
from pathlib import Path

from playwright.sync_api import sync_playwright
from server import serve
from nmr_rules import expected as expected_rating

root = Path(__file__).resolve().parents[1]
server = serve(0, str(root))
url = 'http://127.0.0.1:' + str(server.server_port)
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1420, 'height': 950})
    page.set_default_timeout(12000)
    errors, requests = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda req: requests.append(req.url))
    page.goto(url + '/test/other.html')
    page.add_script_tag(url=url + '/dist/chemica.js')
    js = page.evaluate
    js("async()=>{window.e=await Chemica.createEditor('sketch')}")
    assert js("()=>e.predictNMR()") is None
    # Destroy the first subscription before the iframe acknowledges it.
    js("""async () => {
      const save = e.predictNMR;
      window.nmrCalls = 0;
      e.predictNMR = (...args) => { nmrCalls++; return save.apply(e,args) };
      const panel = Chemica.mountNMR(document.getElementById('denied'), e);
      panel.destroy();
      panel.refresh();
      await e.importStructure('smiles','CCO');
      await new Promise(resolve => setTimeout(resolve,350));
      e.predictNMR = save;
    }""")
    assert js("()=>nmrCalls") == 0 and not any('/nmr/' in r for r in requests)

    def predict(smi):
        return js("""async s=>{
          await e.importStructure('smiles',s);
          const before=await e.exportStructure('ket');
          let data;
          try { data=await e.predictNMR({nucleus:'13C'}); }
          catch (err) { data={error:err.message}; }
          if (before!==await e.exportStructure('ket')) throw Error('structure edited');
          return data;
        }""", smi)

    for smi in ['O', '*CC', 'CC.[Cl-]', 'CCO>>CC=O', 'C[CH2]', 'C[SiH2]B']:
        assert 'error' in predict(smi), smi
    js("()=>e.importStructure('smiles','CCO')")
    assert js("()=>e.predictNMR({nucleus:'19F'}).then(()=>'',e=>e.message)").startswith("Choose ¹³C or ¹H")
    for smi in ['[C]', '[13C]']:
        assert 'zero-valence' in predict(smi).get('error', ''), smi
        assert js("()=>e.exportStructure('smiles')") == smi
    assert not any('/nmr/' in r for r in requests)
    # Ions skip the optional asset. Failed and stale models must each
    # fall back to usable HOSE results and allow a later request to retry.
    assert predict('CC(=O)[O-]')['method'] == 'HOSE'
    assert not any(r.endswith('13c-ridge.json.gz') for r in requests)
    example = 'CCOc1ccc(Cl)c(O)c1'
    page.route('**/nmr/13c-ridge.json.gz', lambda route: route.fulfill(status=503, body=''), times=1)
    fallback = predict(example)
    assert fallback['method'] == 'HOSE' and '13c-ridge.json.gz' in ' '.join(fallback['warnings'])
    page.route('**/nmr/13c-ridge.json.gz', lambda route: route.fulfill(status=200, json={
        'nucleus': '13C', 'version': 1, 'families': {}}), times=1)
    assert predict(example) == fallback
    hybrid = predict(example)
    assert hybrid['method'] == 'HOSE+ridge' and not hybrid['warnings']
    refs = {tuple(r['atoms']): r for r in fallback['signals']}
    corrected = [r for r in hybrid['signals'] if 'ridgeCorrection' in r]
    assert len(corrected) == 6 and len(hybrid['signals']) == len(refs) == 8
    for row in hybrid['signals']:
        original = refs[tuple(row['atoms'])]
        if 'ridgeCorrection' not in row:
            assert row == original
            continue
        assert row['referencePpm'] == original['ppm']
        assert row['ridgeFamily'] == 'aromatic' and row['level'] in (3, 4)
        assert abs(row['ppm'] - original['ppm'] - row['ridgeCorrection']) < 1e-8
        assert all(row[k] == original[k] for k in original if k != 'ppm')
    assert predict('CCOc1ccc(Cl)c(O)c1') == hybrid
    for smi in ['C', '[13CH4]']:
        assert predict(smi)['unmatched'][0]['type'] == 'CH4', smi
        assert js("()=>e.exportStructure('smiles')") == smi

    # Smoke checks in ppm, allowing for variability between solvents.
    # Gottlieb et al., J. Org. Chem. 1997, Table 2 (CDCl3), DOI 10.1021/jo971176v.
    for smi, measured in [('CC(=O)C', [207.07, 30.92]), ('c1ccccc1', [128.37]), ('CC(=O)O', [175.99, 20.81])]:
        signals = predict(smi)['signals']
        assert len(signals) == len(measured), signals
        assert all(abs(s['ppm']-target)<2 for s,target in zip(signals,measured)), signals
    acetone = predict('CC(=O)C')
    assert acetone['carbonCount'] == 3
    assert [s['atoms'] for s in acetone['signals']] == [[2], [1,4]]
    assert [s['type'] for s in acetone['signals']] == ['C', 'CH3']
    assert predict('C1=CC=CC=C1')['signals'] == predict('c1ccccc1')['signals']
    assert predict('c1ccccc1')['signals'][0]['atoms'] == [1,2,3,4,5,6]
    assert predict('[13CH3]CO') == predict('CCO')
    # Deuterium is normalized for lookup only. predict() checks the saved
    # structure is unchanged. Explicit D must not renumber the carbon.
    cdcl3 = predict('[2H]C(Cl)(Cl)Cl')
    assert cdcl3['deuterated'] and cdcl3['signals'] == predict('[H]C(Cl)(Cl)Cl')['signals']
    assert cdcl3['signals'][0]['atoms'] == [2]
    assert cdcl3['signals'][0]['saturated'] and cdcl3['signals'][0]['confidence'] == 'medium'
    assert any('Deuterium' in w for w in cdcl3['warnings'])
    assert predict('[2H]C([2H])([2H])O')['signals'][0]['type'] == 'CH3'
    assert 'isotope' in predict('[3H]C(Cl)(Cl)Cl')['error']
    assert 'isotope' in predict('[18OH]C')['error']

    # Preserve gaps in the HOSE result. Measured salt data are comparisons.
    methyl = predict('C[NH3+]')
    assert not methyl['signals'] and methyl['unmatched'][0]['atoms'] == [1]
    assert methyl['hasFormalCharge'] and any('charged' in w.lower() for w in methyl['warnings'])
    assert methyl['reference']['ppm'] == [25] and methyl['reference']['solvent'] == 'DMSO-d₆'
    acetate = predict('CC(=O)[O-]')
    assert acetate['unmatched'][0]['atoms'] == [2] and len(acetate['signals']) == 1
    assert acetate['signals'][0]['confidence'] == 'low'
    assert acetate['reference']['ppm'] == [181.4,23.1]
    assert predict('[O-]C(C)=O')['reference'] == acetate['reference']
    for smi in ['CC(=O)O', 'CN', 'O=C=O']:
        result = predict(smi)
        assert not result['hasFormalCharge'] and not result['reference']
        assert not any('charged' in w.lower() for w in result['warnings'])
    assert methyl['unmatched'][0]['experimentalPpm'] == 25
    assert acetate['unmatched'][0]['experimentalPpm'] == 181.4
    reverse = predict('[O-]C(C)=O')
    assert reverse['signals'][0]['atoms'] == [3] and reverse['signals'][0]['experimentalPpm'] == 23.1
    assert not predict('[2H]C([2H])([2H])C(=O)[O-]')['reference']
    for smi, values in [
        ('CCC(=O)[O-]', [12.89, 33.416, 187.747]),
        ('[NH3+]CC(=O)[O-]', [44.133, 175.225]),
        ('C[NH+](C)C', [47.359]),
        ('C[N+](C)(C)CCO', [56.584, 58.325, 70.117]),
        ('[O-]C(=O)C[N+](C)(C)C', [56.053, 68.839, 172.009]),
    ]:
        r = predict(smi)
        assert r['reference']['citation'].startswith('BMRB')
        assert sorted(s['experimentalPpm'] for s in r['signals'] + r['unmatched']) == values
        assert all(s['confidence'] != 'high' for s in r['signals'])
    assert not predict('[CH+]1C=CC=CC=C1')['signals']
    assert predict('C[NH2+]C')['signals'][0]['refined']
    assert predict('C[NH2+]C')['signals'][0]['ppm'] != predict('C[NH+](C)C')['signals'][0]['ppm']
    for smi in ['CC[NH3+]', 'CC[NH2+]CC']:
        result = predict(smi)
        assert result['hasFormalCharge'] and not result['reference']
        assert any('charged' in w.lower() for w in result['warnings'])
    aspirin = predict('CC(=O)Oc1ccccc1C(=O)O')
    assert {s['confidence'] for s in aspirin['signals']} >= {'medium', 'high'}
    assert all(s['confidence'] == expected_rating(s, aspirin) for s in aspirin['signals'])
    # The root alone is level 1. Level 2 spans one bond: all of chloroform,
    # but only C-C in acetate. Its methyl is two bonds from the oxygens.
    whole = predict('ClC(Cl)Cl')['signals'][0]
    assert whole['level'] == 2 and whole['saturated'] and whole['confidence'] == 'medium', whole
    crowded = acetate['signals'][0]
    assert crowded['level'] == 2 and not crowded['saturated'] and crowded['confidence'] == 'low', crowded
    assert crowded['refined'] and crowded['structures'] >= 3
    assert abs(crowded['ppm'] - 23.1) < 2
    assert all(s['saturated'] for s in acetone['signals'])
    sites = {s['atoms'][0]: s for s in aspirin['signals']}
    assert len(sites) == len(aspirin['signals']) == 9
    assert {i for i, s in sites.items() if s['saturated']} == {5, 6, 10}
    for i in (9, 11):
        s = sites[i]
        assert s['level'] == 5 and not s['saturated'] and s['confidence'] == 'high', s
    # These assert both the denominator and the numerator to avoid vacuous passes.
    for smi, total, covered in [
        ('c1ccccc1',1,1), ('Cc1ccccc1',5,5), ('c1ccncc1',3,3),
        ('CC(C)Cc1ccc(C(C)C(=O)O)cc1',11,0),
        ('CC(C)CCCC(C)C1CCC2C3CC=C4CC(O)CCC4(C)C3CCC12C',27,0),
        ('CCCCCCCCCCCC',6,0),
    ]:
        signals = predict(smi)['signals']
        assert (len(signals),sum(s['saturated'] for s in signals)) == (total,covered), (smi,signals)
    # every rating follows the documented rule
    for smi in ['ClC(Cl)Cl', 'CC(=O)C', 'Cc1ccccc1', 'CC(=O)Oc1ccccc1C(=O)O', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C',
                'CC(C)CCCC(C)C1CCC2C3CC=C4CC(O)CCC4(C)C3CCC12C', 'CC1(C)SC2C(NC(=O)Cc3ccccc3)C(=O)N2C1C(=O)O']:
        result = predict(smi)
        for s in result['signals']:
            assert s['confidence'] == expected_rating(s, result), (smi, s)
    print('Deuterium, charge-specific comparisons and confidence levels passed')
    explicit = predict('[H]OC(=O)C')
    assert [s['atoms'] for s in explicit['signals']] == [[3], [5]]
    assert [s['ppm'] for s in explicit['signals']] == [s['ppm'] for s in predict('CC(=O)O')['signals']]
    assert predict('O=C=O')['unmatched'] == [{'atoms':[2],'type':'C'}]
    assert not predict('O=C=O')['signals']
    assert predict('CC(C)C')['unmatched'] and predict('CC(C)C')['signals']
    for smi,count in [('CC(=O)Oc1ccccc1C(=O)O',9), ('c1ccncc1',5), ('C[C@H](O)C(=O)O',3),
                      ('CC(C)Cc1ccc(C(C)C(=O)O)cc1',13), ('NCC(=O)O',2)]:
        r = predict(smi)
        assert r['carbonCount'] == count, (smi,r)
        atoms = [i for s in r['signals'] + r['unmatched'] for i in s['atoms']]
        assert len(set(atoms)) == len(atoms) == count
        assert all(2 <= s['level'] <= 5 and s['observations'] > 0 for s in r['signals'])
    assert sum(r.endswith('13c.json.gz') for r in requests) == 1
    assert sum(r.endswith('13c-ridge.json.gz') for r in requests) == 3
    assert not any(r.endswith('1h.json.gz') for r in requests)
    print('HOSE shifts, grouping, mapping, explicit hydrogens, unmapped environments and cached data passed')

    requests.clear()
    page.goto(url + '/demo/index.html#ionization')
    page.locator('#analysis #view').wait_for()
    assert not any('/nmr/' in r for r in requests)
    page.locator('#analysis #ph').fill('7.4')
    page.locator('#tab-ionization').focus()
    page.keyboard.press('ArrowRight')
    panel = page.locator('#panel-nmr')
    panel.get_by_text('9 carbons · 9 assignments', exact=False).wait_for()
    assert page.url.endswith('#nmr') and panel.locator('.line').count() == 9
    for label in ['Level', 'Confidence']:
        assert panel.locator('.head').get_by_text(label, exact=True).is_visible()
    assert panel.locator('#rows .level').all_text_contents() == [str(s['level']) for s in aspirin['signals']]
    assert panel.locator('#rows .rating').all_text_contents() == [s['confidence'].title() for s in aspirin['signals']]
    assert all(r.startswith((url, 'blob:', 'data:')) for r in requests), requests
    page.locator('#examples').select_option(label='Acetone')
    panel.get_by_text('3 carbons · 2 assignments', exact=False).wait_for()
    plot = panel.locator('#plot')
    box = plot.bounding_box()
    x = box['x'] + 19 + (220 - 30.7) / 220 * (box['width'] - 38)
    y = box['y'] + 90
    page.mouse.click(x,y)
    panel.locator('#rows button[aria-pressed=true]').wait_for()
    page.wait_for_function("()=>document.querySelector('#drawing iframe').contentWindow.ketcher.editor.selection()?.atoms?.length===2")
    assert 'CH₃' in panel.locator('#rows button[aria-pressed=true]').inner_text()
    panel.locator('#rows button').first.click()
    page.wait_for_function("()=>document.querySelector('#drawing iframe').contentWindow.ketcher.editor.selection()?.atoms?.length===1")
    panel.locator('#reset').click()
    panel.locator('#in').click()
    assert panel.locator('#full').is_enabled()
    panel.locator('#full').click()
    page.mouse.move(x-25,y)
    page.mouse.down()
    page.mouse.move(x+15,y,steps=4)
    page.mouse.up()
    assert plot.locator('.line').count() == 1
    panel.locator('#full').click()
    assert plot.locator('.line').count() == 2
    with page.expect_download() as download:
        panel.locator('#save').click()
    with Path(download.value.path()).open() as f:
        rows = list(csv.DictReader(f))
    assert len(rows)==2 and rows[1]['atom_ids']=='1 4' and float(rows[1]['predicted_ppm'])==30.7
    assert 'nmrshiftdb2' in rows[1]['license']
    assert [r['limited_reference'] for r in rows] == ['true','false']
    assert panel.locator('#rows .limited').count() == 1
    assert rows[1]['confidence']=='medium' and rows[1]['hose_level']=='3' and rows[1]['whole_molecule']=='true'
    page.locator('#tab-ionization').click()
    page.locator('#tab-nmr').click()
    panel.get_by_text('3 carbons · 2 assignments', exact=False).wait_for()
    for width in (1024,768,390,320):
        page.set_viewport_size({'width':width,'height':860})
        page.wait_for_timeout(180)
        assert js('document.documentElement.scrollWidth<=innerWidth')
        assert page.locator('[role=tablist]').evaluate('el=>el.scrollWidth<=el.clientWidth'),width
        assert panel.locator('#results').evaluate('el=>el.scrollWidth<=el.clientWidth'),width
    def load_carbon(smi, expected):
        page.locator('#input').fill(smi)
        page.locator('#apply').click()
        panel.get_by_text(expected, exact=False).first.wait_for()
        assert panel.locator('#rows button').evaluate_all('els=>els.every(b=>b.scrollWidth<=b.clientWidth)')

    load_carbon(example, '8 carbons · 8 assignments')
    assert 'HOSE + ridge' in panel.locator('#summary').inner_text()
    details = panel.locator('#rows .correction').all_text_contents()
    assert len(details) == 6 and all('Ridge correction' in t for t in details)
    with page.expect_download() as download:
        panel.locator('#save').click()
    with Path(download.value.path()).open() as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == len(hybrid['signals'])
    for row, signal in zip(rows, hybrid['signals']):
        assert row['atom_ids'] == ' '.join(map(str,signal['atoms']))
        assert float(row['predicted_ppm']) == signal['ppm']
        assert float(row['reference_ppm']) == signal.get('referencePpm', signal['ppm'])
        assert row['ridge_family'] == signal.get('ridgeFamily', '')
        assert float(row['ridge_correction_ppm'] or '0') == signal.get('ridgeCorrection', 0)
    load_carbon('CCO', '2 carbons · 2 assignments')
    assert panel.locator('#rows .correction').count() == 0
    assert panel.locator('#rows .rating').all_text_contents() == ['Medium', 'Medium']
    assert panel.locator('#rows .limited').count() == 2
    assert all('1 observation' in t for t in panel.locator('#rows .limited').all_text_contents())
    load_carbon('[2H]C(Cl)(Cl)Cl', 'Deuterium is counted')
    assert panel.locator('#rows .level').inner_text() == '2'
    # a level-2 row covering the whole molecule is not marked down for its count
    assert panel.locator('#rows .rating').inner_text() == 'Medium'
    assert 'whole molecule' in panel.locator('#rows button').get_attribute('title')
    assert not panel.locator('#reference').is_visible()
    load_carbon('C[NH3+]', 'Methylammonium iodide')
    assert 'charged' in panel.locator('#notice').inner_text().lower()
    assert panel.locator('#rows .rating').inner_text() == 'No match'
    assert not plot.is_visible()
    load_carbon('CC(=O)[O-]', 'Sodium acetate')
    assert 'atom 2' in panel.locator('#notice').inner_text()
    assert '1 of 2 carbons matched' in panel.locator('#summary').inner_text()
    assert panel.locator('#rows .rating').all_text_contents() == ['Low', 'No match']
    assert plot.locator('.line').count() == 1
    with page.expect_download() as download:
        panel.locator('#save').click()
    with Path(download.value.path()).open() as f:
        rows = list(csv.DictReader(f))
    assert not rows[1]['predicted_ppm'] and not rows[1]['confidence'] and not rows[1]['hose_level']
    assert rows[1]['formal_charges_present'] == 'true'
    assert rows[1]['experimental_ppm'] == '181.4' and rows[0]['experimental_ppm'] == '23.1'
    assert rows[0]['refined'] == 'true' and rows[1]['experimental_source'].startswith('https://')
    assert 'Atom 2 · 181.4 ppm' in panel.locator('#sample').inner_text()
    assert rows[0]['whole_molecule'] == 'false' and rows[1]['whole_molecule'] == ''
    assert 'whole molecule' not in panel.locator('#rows button').first.get_attribute('title')
    page.locator('#examples').select_option(label='Ibuprofen')
    panel.get_by_text('13 carbons ·', exact=False).wait_for()
    assert not panel.locator('#reference').is_visible()
    assert 'charged' not in panel.locator('#notice').text_content().lower()
    page.locator('#clear').click()
    panel.get_by_text('Draw or import a molecule', exact=False).wait_for()
    page.locator('#examples').select_option(label='Carbon with five bonds (error)')
    panel.get_by_text('Review the valences',exact=False).wait_for()
    page.locator('#examples').select_option(label='Esterification')
    panel.get_by_text('Choose one molecule',exact=False).wait_for()
    page.locator('#input').fill('O=C=O')
    page.locator('#apply').click()
    panel.get_by_text('No matching reference',exact=False).wait_for()
    assert not plot.is_visible()
    page.locator('#examples').select_option(label='Benzene')
    panel.get_by_text('6 carbons · 1 assignment', exact=False).wait_for()
    page.locator('#examples').select_option(label='Aspirin')
    page.locator('#examples').select_option(label='Ethanol')
    panel.get_by_text('2 carbons · 2 assignments', exact=False).wait_for()
    page.locator('#tab-ionization').click()
    page.locator('#examples').select_option(label='Aspirin')
    page.locator('#analysis #view').wait_for()
    assert float(page.locator('#analysis #value').input_value())==7.4
    assert not errors, errors
    print('Lazy loading, peak selection, zoom, CSV, responsive layout, tab switching and drawing changes passed')
    browser.close()
server.shutdown()
server.server_close()
