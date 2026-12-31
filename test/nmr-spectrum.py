"""Interactive tests with the measured proton and carbon channels of 1-bromobutane."""
import csv
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from server import serve

root = Path(__file__).resolve().parents[1]
server = serve(0, str(root))
url = 'http://127.0.0.1:' + str(server.server_port)
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1440, 'height': 1100})
    page.set_default_timeout(8000)
    errors, requests = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda r: requests.append(r.url))
    page.goto(url + '/demo/index.html#nmr')
    tab = page.locator('#panel-nmr')
    get = lambda name: tab.locator('#' + name)

    def capture(name):
        if out:
            tab.screenshot(path=str(out / (name+'.png')))

    def save(key):
        with page.expect_download() as dl:
            get(key).click()
        with Path(dl.value.path()).open() as f:
            return list(csv.DictReader(f))

    def drag(from_x, to_x):
        plot = get('trace-plot')
        plot.scroll_into_view_if_needed()
        box = plot.bounding_box()
        page.mouse.move(box['x']+from_x*box['width'],box['y']+85)
        page.mouse.down()
        page.mouse.move(box['x']+to_x*box['width'],box['y']+85,steps=5)
        page.mouse.up()

    get('summary').get_by_text('9 carbons', exact=False).wait_for()
    assert not any('bromobutane-' in r for r in requests)
    page.locator('#examples').select_option(label='1-Bromobutane')
    get('trace-try').click()
    get('trace-line').wait_for()
    assert '65,536' in get('trace-metadata').inner_text()
    get('trace-count').click()
    assert len(save('trace-save')) == 8
    get('trace-min').fill('2')
    get('trace-pick').click()
    boxes = get('trace-list').locator('input')
    assert boxes.count() == 7
    for i in range(3):
        boxes.nth(i).uncheck()
    assert [round(float(v['ppm']), 2) for v in save('trace-save')] == [34.76,33.76,21.31,13.20]
    get('trace-count').click()
    get('trace-compare').click()
    get('comparison').wait_for()
    assert get('trace-plot').locator('.trace-stick').count() == 4
    assert get('spectrum').is_hidden()
    print('Carbon',get('peak-metrics').inner_text().splitlines())
    capture('trace-carbon')
    get('peak-rows').locator('select').first.select_option('0')
    get('view-predicted').click()
    assert get('comparison').is_hidden() and get('trace-loaded').is_hidden()
    assert get('plot').locator('.measured').count() == 0
    get('view-comparison').click()
    assert get('peak-rows').locator('select').first.input_value() == '0'
    get('view-experimental').click()
    get('nucleus-1h').check()
    get('trace-try').click()
    get('trace-line').wait_for()
    assert '131,072' in get('trace-metadata').inner_text()
    assert '19 lines' in get('trace-count').inner_text()
    get('trace-file').set_input_files(root/'demo/spectra/bromobutane-13c.jdx')
    get('trace-error').wait_for()
    assert 'nucleus' in get('trace-error').inner_text()
    assert '131,072' in get('trace-metadata').inner_text()
    get('trace-file').set_input_files(root/'demo/spectra/bromobutane-1h.jdx')
    get('trace-error').wait_for(state='hidden')
    get('trace-count').click()
    assert boxes.count() == 6
    boxes.nth(0).uncheck()
    boxes.nth(3).uncheck()
    assert [int(p['lines']) for p in save('trace-save')] == [3,5,6,3]
    get('trace-count').click()
    drag(.55,.82)
    assert get('trace-full').is_enabled()
    get('trace-full').click()
    get('trace-integrate').click()
    drag(.62,.68)
    assert len(save('region-save')) == 1
    get('regions').locator('button').click()
    for start,end in [(3.48,3.36),(1.90,1.77),(1.52,1.40),(1.00,.86)]:
        get('region-from').fill(str(start))
        get('region-to').fill(str(end))
        get('region-add').click()
    get('region-scale').fill('2')
    get('region-scale').blur()
    integrals = save('region-save')
    ratios = [round(float(r['ratio']),2) for r in integrals]
    print('Proton area ratios',ratios)
    assert ratios == [2,2,1.99,3.06]
    if out:
        (out/'integrals.csv').write_text(','.join(integrals[0])+'\n'+'\n'.join(','.join(i.values()) for i in integrals)+'\n')
    get('view-comparison').click()
    get('comparison').wait_for()
    print('Proton',get('peak-metrics').inner_text().splitlines())
    get('trace-zoom').click()
    box = get('trace-plot').bounding_box()
    page.mouse.click(box['x']+23+(16.42769-3.41896)/20.55447*(box['width']-46),box['y']+100)
    get('peak-rows').locator('button[aria-pressed=true]').first.wait_for()
    drag(.56,.82)
    capture('trace-proton')
    get('trace-integrate').click()
    capture('integrals')
    get('trace-count').click()
    for width in [900,390,320]:
        page.set_viewport_size({'width':width,'height':940})
        page.wait_for_timeout(100)
        for name in ('trace-body','trace-loaded','trace-views','trace-list','regions'):
            assert get(name).evaluate('el=>el.scrollWidth<=el.clientWidth+1'),(width,name)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    capture('trace-mobile')
    get('nucleus-13c').check()
    assert get('view-experimental').get_attribute('aria-pressed') == 'true'
    get('view-comparison').click()
    get('comparison').wait_for()
    assert get('peak-rows').locator('select').first.input_value() == '0'
    get('nucleus-1h').check()
    get('comparison').wait_for()
    assert get('region-count').inner_text() == '(4)'
    get('trace-count').click()
    boxes.first.check()
    assert get('comparison').is_hidden()
    get('trace-compare').click()
    get('comparison').wait_for()
    get('peak-clear').click()
    assert get('trace-line').is_visible()
    get('trace-clear').click()
    assert not get('trace-loaded').is_visible()
    page.locator('#examples').select_option(label='Benzene')
    get('summary').get_by_text('6 protons', exact=False).wait_for()
    get('nucleus-13c').check()
    get('view-experimental').click()
    assert not get('trace-loaded').is_visible()
    assert all(r.startswith((url,'data:','blob:')) for r in requests)
    print('Trace overlay, atom links, integration, peak selection, nucleus isolation, mobile and cleanup passed')

    page.goto(url + '/test/other.html')
    page.add_script_tag(url=url + '/dist/chemica.js')
    js=page.evaluate
    assert js("""async()=>{
      window.e=await Chemica.createEditor('sketch');
      window.panel=Chemica.mountNMR(document.getElementById('denied'),e,{nucleus:'1H'});
      window.source=await (await fetch('/demo/spectra/bromobutane-1h.jdx')).text();
      const api=await import('/dist/chemica.mjs');
      const trace=api.readNMR(source);
      panel.loadSpectrum(source);
      const copy=panel.getSpectrum();
      copy.y.fill(0);
      return panel.getSpectrumView()==='experimental' &&
        api.pickNMRPeaks(trace).lineCount===Chemica.pickNMRPeaks(panel.getSpectrum()).lineCount &&
        api.integrateNMR(trace,1,.86).area===Chemica.integrateNMR(panel.getSpectrum(),1,.86).area &&
        panel.getIntegrals().length===0 && await e.isEmpty();
    }""")
    js("""()=>{
      const root=document.querySelector('#denied>div').shadowRoot;
      const delayed=new Promise(resolve=>window.finish=resolve);
      root.getElementById('trace-drop').ondrop({preventDefault(){},dataTransfer:{files:[{size:5,text:()=>delayed}]}});
      panel.clearSpectrum();
      panel.setNucleus('13C');
      panel.setNucleus('1H');
      finish(source);
    }""")
    assert js("""()=>{const clear=!panel.getSpectrum(); panel.destroy(); return clear&&!panel.getSpectrum()}""")
    assert not errors, errors
    print('Global and module API, empty drawing, defensive copies and stale imports passed')
    browser.close()
server.shutdown()
