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

    def open_guide(topic, screenshot=None):
        get('guide-link').click()
        dialog = get('nmr-guide')
        assert dialog.evaluate('el=>el.matches(":modal")')
        assert get('guide-'+topic).evaluate('el=>el.open && el===el.parentElement.firstElementChild')
        assert get('guide-close').evaluate('el=>el.matches(":focus")')
        assert get('guide-topics').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        if out and screenshot:
            dialog.screenshot(path=str(out / (screenshot+'.png')))

    get('summary').get_by_text('9 carbons', exact=False).wait_for()
    open_guide('predicted','guide-carbon')
    assert 'Reference observations' in get('guide-predicted').inner_text()
    get('model-notes').locator('summary').click()
    assert get('carbon-help').is_visible() and get('proton-help').is_hidden()
    page.keyboard.press('Escape')
    assert get('nmr-guide').is_hidden()
    assert get('guide-link').evaluate('el=>el.matches(":focus")')
    assert not any('bromobutane-' in r for r in requests)
    page.locator('#examples').select_option(label='1-Bromobutane')
    get('trace-try').click()
    get('trace-line').wait_for()
    assert '65,536' in get('trace-metadata').inner_text()
    open_guide('experimental')
    assert 'J (Hz)' not in get('guide-experimental').inner_text()
    get('guide-integrals').locator('summary').click()
    assert 'counting carbons' in get('guide-integrals').inner_text()
    get('guide-close').click()
    get('trace-count').click()
    assert len(save('trace-save')) == 8
    get('trace-min').fill('2')
    get('trace-pick').click()
    boxes = get('trace-list').locator('input')
    assert boxes.count() == 7
    assert get('trace-method').is_hidden() and get('line-save').is_hidden()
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
    assert '20 lines' in get('trace-count').inner_text()
    get('trace-file').set_input_files(root/'demo/spectra/bromobutane-13c.jdx')
    get('trace-error').wait_for()
    assert 'nucleus' in get('trace-error').inner_text()
    assert '131,072' in get('trace-metadata').inner_text()
    get('trace-file').set_input_files(root/'demo/spectra/bromobutane-1h.jdx')
    get('trace-error').wait_for(state='hidden')
    get('trace-count').click()
    assert boxes.count() == 7
    review = get('trace-list').locator('[data-review=true] input')
    assert review.count() == 1 and not review.first.is_checked()
    assert get('trace-detection').input_value() == 'adaptive'
    assert [p['pattern'] for p in save('trace-save')] == ['s','t','quint','s','sext','t']
    review.first.check()
    assert len(save('trace-save')) == 7
    get('trace-detection').select_option('fixed')
    get('trace-pick').click()
    assert boxes.count() == 6 and '19 lines' in get('trace-count').inner_text()
    get('trace-wide').check()
    assert get('trace-gap').is_disabled()
    get('trace-pick').click()
    assert boxes.count() == 6
    get('trace-wide').uncheck()
    get('trace-detection').select_option('adaptive')
    get('trace-gap').fill('0')
    get('trace-pick').click()
    assert boxes.count() == 20 and get('pattern-help').is_hidden()
    get('trace-gap').fill('0.02')
    get('trace-pick').click()
    primary = get('trace-list').locator('[data-review=false] input')
    primary.nth(0).uncheck()
    primary.nth(3).uncheck()
    groups=save('trace-save')
    assert [int(p['lines']) for p in groups] == [3,5,6,3]
    assert [p['pattern'] for p in groups] == ['t','quint','sext','t']
    assert [round(float(p['j_hz']),2) for p in groups] == [6.84,7.14,7.42,7.41]
    detail=save('line-save')
    assert len(detail)==20 and sum(p['selected']=='true' for p in detail)==17
    assert sum(p['height_basis']=='prominence' for p in detail)==1
    get('trace-list').get_by_text('1.4641',exact=True).click()
    assert 'Sextet' in get('pattern-info').inner_text() and '7.42 Hz' in get('pattern-info').inner_text()
    assert get('trace-plot').locator('.member-tick').count()==6
    capture('multiplet')
    open_guide('experimental','guide-proton')
    assert 'J (Hz)' in get('guide-experimental').inner_text()
    assert 'sextet' in get('guide-experimental').inner_text()
    get('guide-detection').locator('summary').click()
    assert get('guide-topics').locator(':scope > details[open]').count() == 1
    assert 'Join' in get('guide-detection').inner_text()
    get('guide-close').click()
    assert get('trace-plot').locator('.member-tick').count()==6
    assert get('trace-selected').inner_text() == '4 selected'
    get('trace-full').click()
    print('Individual lines, review candidates, adaptive/fixed, pattern zoom, J and CSV passed')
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
    open_guide('comparison','guide-mobile')
    assert 'RMSE' in get('guide-comparison').inner_text()
    for topic in ('experimental','integrals','detection','predicted'):
        get('guide-'+topic).locator('summary').first.click()
        assert get('guide-topics').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    get('guide-close').click()
    assert get('region-count').inner_text() == '(4)'
    print('NMR guide, topic selection, keyboard focus, mobile layout and preserved spectrum state passed')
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
      const selected=panel.getSpectrumPeaks();
      if (selected.length!==7 || selected.filter(p=>p.selected).length!==6) return false;
      selected[0].members[0].ppm=1000;
      if (panel.getSpectrumPeaks()[0].members[0].ppm===1000) return false;
      const copy=panel.getSpectrum();
      copy.y.fill(0);
      return panel.getSpectrumView()==='experimental' &&
        api.pickNMRPeaks(trace).lineCount===Chemica.pickNMRPeaks(panel.getSpectrum()).lineCount &&
        api.integrateNMR(trace,1,.86).area===Chemica.integrateNMR(panel.getSpectrum(),1,.86).area &&
        panel.getIntegrals().length===0 && await e.isEmpty();
    }""")
    page.locator('#denied #guide-link').click()
    assert page.locator('#denied #guide-experimental').evaluate('el=>el.open')
    page.mouse.click(3,3)  # Dismiss via the backdrop.
    page.locator('#denied #nmr-guide').wait_for(state='hidden')
    assert js("()=>panel.getSpectrumPeaks().filter(p=>p.selected).length===6")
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
