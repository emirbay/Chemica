"""Real editor, imports, mirrored spectrum, atom links and manual corrections."""
import csv
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from server import serve

root = Path(__file__).resolve().parents[1]
server = serve(0, str(root))
url = 'http://127.0.0.1:' + str(server.server_port)
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1440, 'height': 1120})
    page.set_default_timeout(10000)
    errors, requests = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda req: requests.append(req.url))
    page.goto(url + '/demo/index.html#nmr')
    tab = page.locator('#panel-nmr')
    get = lambda name: tab.locator('#' + name)

    def wait_summary(s):
        get('summary').get_by_text(s, exact=False).wait_for()

    def report(nucleus):
        with page.expect_download() as download:
            get('peak-csv').click()
        assert download.value.suggested_filename == 'chemica-' + nucleus + '-comparison.csv'
        with Path(download.value.path()).open() as f:
            return list(csv.DictReader(f))

    def capture(name):
        if out:
            get('results').screenshot(path=out / (name + '.png'))

    def load(t):
        if not get('peak-entry').evaluate('el=>el.open'):
            get('peak-title').click()
        get('peak-list').fill(t)
        get('peak-apply').click()

    wait_summary('9 carbons')
    page.locator('#examples').select_option(label='Ethyl acetate')
    wait_summary('4 carbons')
    get('peak-title').click()
    get('peak-try').click()
    get('comparison').wait_for()
    assert get('plot').locator('.measured').count() == 4
    carbon = report('13c')
    assert [float(r['measured_ppm']) for r in carbon] == [171.36,60.49,21.04,14.19], carbon
    print('Ethyl acetate ¹³C', [(r['atom_ids'], r['predicted_ppm'], r['measured_ppm']) for r in carbon])
    capture('ethyl-acetate-carbon')
    # Clicking the lower half selects the assigned atom in the drawing.
    get('plot').scroll_into_view_if_needed()
    box = get('plot').bounding_box()
    page.mouse.click(box['x'] + 19 + (220-60.49)/220*(box['width']-38), box['y'] + 115)
    get('peak-rows').locator('.peak-row').nth(1).locator('button[aria-pressed=true]').wait_for()
    page.wait_for_function("()=>document.querySelector('#drawing iframe').contentWindow.ketcher.editor.selection()?.atoms?.length===1")
    get('in').click()
    assert get('plot').locator('.measured').count() < 4
    get('full').click()
    assert get('plot').locator('.measured').count() == 4
    get('reset').click()
    get('nucleus-1h').check()
    wait_summary('8 protons')
    assert not get('comparison').is_visible()
    get('solvent').select_option('CDCl3')
    get('solvent-summary').wait_for()
    get('peak-title').click()
    get('peak-try').click()
    proton = report('1h')
    assert [float(r['measured_ppm']) for r in proton] == [4.12,2.05,1.26]
    assert all(r['requested_solvent'] == 'CDCl3' for r in proton)
    print('Ethyl acetate ¹H', [(r['atom_ids'], r['predicted_ppm'], r['measured_ppm']) for r in proton])
    capture('ethyl-acetate-proton')
    load('nucleus,ppm\n13C,125')
    assert 'nucleus' in get('peak-error').inner_text()
    assert get('plot').locator('.measured').count() == 3
    load('1.26\n3.4junk')
    assert 'line 2' in get('peak-error').inner_text()
    get('peak-file').set_input_files({'name':'sample.csv','mimeType':'text/csv',
        'buffer':b'nucleus,ppm,height\n1H,2.05,110\n1H,4.12,95\n1H,1.26,30\n1H,1.27,10\n1H,-1.1,7\n'})
    get('peak-entry').locator('summary').get_by_text('(5)', exact=False).wait_for()
    assert get('plot').locator('.measured').count() == 5
    assert '1 to review' in get('peak-summary').inner_text()
    assert '2 extra' in get('peak-summary').inner_text()
    assert '2 choices' in get('peak-rows').inner_text()
    editors = get('peak-rows').locator('select')
    editors.first.select_option('0')
    editors.nth(2).select_option('none')
    assert editors.nth(1).locator('option[value="0"]').is_disabled()
    changed = report('1h')
    assert changed[0]['assignment'] == 'manual' and changed[0]['outside_tolerance'] == 'true'
    assert changed[2]['assignment'] == 'excluded'
    assert len([r for r in changed if r['peak'] == '1']) == 1
    get('peak-window').fill('0')
    get('peak-window').press('Enter')
    get('peak-window').blur()
    assert report('1h')[0]['assignment'] == 'manual'
    page.locator('#tab-ionization').click()
    page.locator('#tab-nmr').click()
    assert editors.first.input_value() == '0'
    get('nucleus-13c').check()
    wait_summary('4 carbons')
    assert report('13c') == carbon
    get('nucleus-1h').check()
    wait_summary('8 protons')
    assert editors.first.input_value() == '0'
    get('peak-reset').click()
    assert editors.first.input_value() == 'auto'
    get('peak-window').fill('0.5')
    get('peak-window').blur()
    get('peak-rows').locator('button').last.click()
    get('peak-rows').locator('button[aria-pressed=true]').last.wait_for()
    capture('review')
    for width in (1024, 768, 390, 320):
        page.set_viewport_size({'width':width,'height':860})
        page.wait_for_timeout(120)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        for name in ('results','comparison','peak-rows'):
            assert get(name).evaluate('el=>el.scrollWidth<=el.clientWidth'),(width,name)
    capture('mobile')
    editors.first.select_option('0')
    get('solvent').select_option('all')
    wait_summary('8 protons')
    assert editors.first.input_value() == 'auto'
    assert get('plot').locator('.measured').count() == 5
    get('peak-clear').click()
    assert not get('comparison').is_visible()
    assert get('plot').locator('.measured').count() == 0
    assert get('peak-list').input_value() == ''
    load('0.00, 52.0')
    assert '0 / 3' in get('peak-metrics').inner_text()
    assert report('1h')[0]['mae_ppm'] == ''
    page.locator('#examples').select_option(label='Benzene')
    wait_summary('6 protons')
    assert not get('comparison').is_visible()
    get('nucleus-13c').check()
    wait_summary('6 carbons')
    assert not get('comparison').is_visible()
    assert get('peak-list').input_value() == ''
    load('128.37')
    page.locator('#tab-ionization').click()
    page.locator('#examples').select_option(label='Acetone')
    page.locator('#tab-nmr').click()
    wait_summary('3 carbons')
    assert not get('comparison').is_visible()
    # Both examples use nmrshiftdb2 measurements, with the original pairing
    # still available. Verify that each method preserves the same coverage.
    page.set_viewport_size({'width':1440,'height':1140})
    for label, title, nucleus, expected, changed in [
            ('¹H overlap', '9 protons', '1h', [8.17,7.85,7.04,7.32,4.52], [2,3]),
            ('¹³C overlap', '10 carbons', '13c', [182.4,138.6,137.3,137.5,128.7], [2,3])]:
        page.locator('#examples').select_option(label=label)
        wait_summary(title)
        get('peak-title').click()
        get('peak-try').click()
        get('comparison').wait_for()
        adaptive = report(nucleus)
        assert [float(r['measured_ppm']) for r in adaptive] == expected
        assert [i for i,r in enumerate(adaptive) if r['reassigned']=='true'] == changed
        assert get('peak-rows').locator('[data-adjusted=true]').count() == 2
        assert 'changed 2 rows' in get('peak-method-note').inner_text()
        capture('overlap-'+nucleus)
        get('peak-method').select_option('distance')
        initial = report(nucleus)
        assert all(r['matching']=='distance' and r['reassigned']=='false' for r in initial)
        assert [r['measured_ppm'] for r in initial] == [r['distance_ppm'] for r in adaptive]
        assert all(r['matched']=='5' for r in initial+adaptive)
        editors.nth(2).select_option(str(int(initial[2]['peak'])-1))
        get('peak-method').select_option('adaptive')
        locked = report(nucleus)
        assert locked[2]['assignment']=='manual'
        assert locked[2]['measured_ppm']==initial[2]['measured_ppm']
        get('peak-reset').click()
        assert report(nucleus)==adaptive
        if nucleus=='13c':
            page.set_viewport_size({'width':320,'height':900})
            for name in ('results','comparison','peak-rows'):
                assert get(name).evaluate('el=>el.scrollWidth<=el.clientWidth'),name
            capture('overlap-mobile')
    print('Adaptive assignments, distance mode, original pairs, overrides and mobile passed')
    assert all(r.startswith((url,'data:','blob:')) for r in requests), requests
    print('Imports, atom selection, zoom, review, locks, CSV, tab changes, cleanup and mobile passed')

    page.goto(url + '/test/other.html')
    page.add_script_tag(url=url + '/dist/chemica.js')
    js = page.evaluate
    js("""async()=>{window.e=await Chemica.createEditor('sketch');
        await e.importStructure('smiles','CCO');
        window.panel=Chemica.mountNMR(document.getElementById('denied'),e);
    }""")
    page.locator('#denied #results').wait_for()
    assert js("""async()=>{
        const before=await e.exportStructure('ket');
        const p=await e.predictNMR({nucleus:'13C'});
        const api=await import('/dist/chemica.mjs');
        const a=api.compareNMR(p,[18.41,58.28]);
        const b=Chemica.compareNMR(p,'ppm\\n18.41\\n58.28');
        const c=panel.loadExperimental([18.41,58.28]);
        if(JSON.stringify(a)!==JSON.stringify(b)||JSON.stringify(a)!==JSON.stringify(c))return false;
        c.rows[0].predicted=999;
        if(panel.getComparison().rows[0].predicted===999)return false;
        panel.clearExperimental();
        panel.destroy();
        return panel.getComparison()===null && before===await e.exportStructure('ket');
    }""")
    # A file read that resolves late must not attach to another nucleus.
    page.evaluate("""async()=>{
      window.panel=Chemica.mountNMR(document.getElementById('denied'),e);
      window.delayed=new Promise(resolve=>window.finishFile=resolve);
    }""")
    page.locator('#denied #results').wait_for()
    js("""()=>{const shadow=document.querySelector('#denied>div').shadowRoot;
      shadow.getElementById('peak-entry').ondrop({preventDefault(){},dataTransfer:{files:[{size:3,text:()=>delayed}]}});
      panel.setNucleus('1H');
    }""")
    page.locator('#denied #summary').get_by_text('6 protons',exact=False).wait_for()
    js("()=>finishFile('123')")
    assert js("()=>panel.getComparison()") is None
    js("()=>panel.destroy()")
    assert not errors,errors
    print('Browser and module APIs agree, drawing unchanged, no uncaught errors')
    browser.close()
server.shutdown()
server.server_close()
