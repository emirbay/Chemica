"""Run the real 3D tab against a published aspirin crystal and exported coordinates."""
from pathlib import Path
import csv,io
from rdkit import Chem
from rdkit.Chem import rdMolAlign

ROOT=Path(__file__).resolve().parents[1]

def overlay(page,url,out):
    # Ensure a fresh document even when the previous test ended on another tab.
    page.goto(url+'/demo/index.html?overlay#3d')
    pane=page.locator('#panel-3d')
    def el(name):return pane.locator('#'+name)
    def pixels():
        page.wait_for_timeout(140)
        return el('scene').locator('canvas').evaluate('c=>c.toDataURL()')
    def save(name):
        with page.expect_download() as item:el(name).click()
        return Path(item.value.path()).read_bytes()
    def sdf(data):
        return list(Chem.ForwardSDMolSupplier(io.BytesIO(data),removeHs=False))
    def heavy(m):
        return Chem.RemoveHs(m)
    def value():
        return float(el('rmsd').get_attribute('data-value'))
    def snapshot(name):
        if out:
            page.wait_for_timeout(180)
            page.locator('aside').screenshot(path=out/(name+'.png'))
    page.set_viewport_size({'width':1440,'height':1200})
    el('exampleRef').wait_for()
    drawing=page.locator('#input').input_value()
    before=save('sdf')
    rows=sdf(before)
    assert len(rows)==2
    reference=(ROOT/'demo/aspirin-1515581.sdf').read_bytes()
    ref=sdf(reference)[0]
    assert ref.GetProp('COD Number')=='1515581'
    # Keep the single-bonded acid oxygen distinct from its carbonyl oxygen.
    # RDKit's default terminal-group symmetry would allow exchanging them.
    errors=[rdMolAlign.GetBestRMS(heavy(m),heavy(ref),symmetrizeConjugatedTerminalGroups=False) for m in rows]
    el('exampleRef').click()
    el('match').wait_for()
    assert '1515581' in el('compareName').inner_text()
    assert '13 heavy atoms' in el('fitDetail').inner_text()
    first=int(pane.locator('#list [aria-pressed=true]').get_attribute('data-index'))
    closest=errors.index(min(errors))
    assert first!=closest and abs(value()-errors[first])<1e-5
    assert 'Largest offset' in el('hint').inner_text()
    assert el('hydrogens').is_hidden()
    snapshot('aspirin-overlay')
    if out:page.screenshot(path=out/'overlay-demo.png')
    original=pixels()
    el('offsets').uncheck()
    both=pixels()
    assert both!=original
    el('movingOn').uncheck()
    ref_only=pixels()
    assert ref_only!=both
    el('refOn').uncheck()
    assert el('movingOn').is_checked() and el('offsets').is_disabled()
    assert pixels() not in (both,ref_only)
    el('refOn').check()
    el('offsets').check()
    assert pixels()==original
    el('scene').locator('canvas').press('ArrowRight')
    assert original!=pixels() and abs(value()-errors[first])<1e-5
    el('reset').click()
    assert pixels()==original
    el('jump').click()
    assert abs(value()-min(errors))<1e-5 and pixels()!=original
    snapshot('aspirin-closest')
    assert 'Suggested' in el('jump').inner_text()
    el('jump').click()
    assert abs(value()-errors[first])<1e-5
    el('rank').select_option('rmsd')
    assert int(pane.locator('#list button').first.get_attribute('data-index'))==closest
    assert abs(value()-min(errors))<1e-5
    # The surface tints are independent of the matched coordinates.
    el('style').select_option('space')
    assert pixels()!=original
    el('style').select_option('ball')
    el('target').select_option('0')
    assert 'Reference' in el('reading').inner_text()
    pane.get_by_role('button',name='Distance',exact=True).click()
    el('target').select_option('0')
    el('target').select_option('1')
    assert 'Prediction' in el('reading').inner_text() and 'Reference' in el('reading').inner_text()
    pane.get_by_role('button',name='Select',exact=True).click()
    text=save('csv')
    report=list(csv.DictReader(io.StringIO(text.decode())))
    assert len(report)==len(rows) and int(report[closest]['rmsd_rank'])==1
    for r,d in zip(report,errors):assert abs(float(r['rmsd_angstrom'])-d)<1e-5
    output=save('overlaySdf')
    a,b=sdf(output)
    assert output.endswith(reference)
    assert abs(float(a.GetProp('HEAVY_ATOM_RMSD_ANGSTROM'))-min(errors))<1e-5
    # CalcRMS uses the current poses without an additional alignment.
    assert abs(rdMolAlign.CalcRMS(heavy(a),heavy(b),symmetrizeConjugatedTerminalGroups=False)-min(errors))<.0001
    assert max(abs(x-y) for x,y in zip(ref.GetConformer().GetPositions().flat,b.GetConformer().GetPositions().flat))==0
    assert save('sdf')==before
    if out:
        (out/'aspirin-overlay.sdf').write_bytes(output)
        (out/'aspirin-rmsd.csv').write_bytes(text)
    page.set_viewport_size({'width':320,'height':850})
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    el('jump').click()
    snapshot('overlay-mobile')
    page.set_viewport_size({'width':1440,'height':1100})
    # A reference with an incompatible first record can still be browsed.
    gd=(ROOT/'test/fixtures/gd-2010799.mol').read_bytes()
    el('refFile').set_input_files({'name':'ref.sdf','mimeType':'chemical/x-mdl-sdfile','buffer':gd+b'$$$$\n'+reference})
    el('refError').wait_for()
    assert el('match').is_hidden() and el('rmsd').get_attribute('data-value') is None
    el('refSelect').select_option('1')
    el('match').wait_for()
    el('removeRef').click()
    assert el('hydrogens').is_visible() and el('match').is_hidden()
    assert page.locator('#input').input_value()==drawing
    el('refFile').set_input_files({'name':'bad.mol','mimeType':'chemical/x-mdl-molfile','buffer':b'bad'})
    el('refError').wait_for()
    assert el('match').is_hidden()
    el('refFile').set_input_files(str(ROOT/'demo/aspirin-1515581.sdf'))
    el('match').wait_for()
    page.locator('#examples').select_option(label='Butane')
    el('match').wait_for(state='hidden')
    el('list').wait_for()
    assert el('refSelect').is_hidden() and el('rmsd').get_attribute('data-value') is None
    # The public API accepts both raw single records and parsed models.
    page.goto(url+'/test/other.html')
    page.add_script_tag(url=url+'/dist/chemica.js')
    res=page.evaluate("""async sdf=>{
      const lib=await import('/dist/chemica.mjs');
      const [a]=lib.read3D(sdf);
      const fit=await lib.align3D(a,sdf);
      const host=document.createElement('div');
      document.body.append(host);
      const control=Chemica.mount3D(host,{on(){},off(){},generateConformers(){return null}});
      control.load3D(sdf);
      const first=control.compare3D(sdf).catch(e=>e.name);
      control.clearComparison();
      const canceled=await first;
      const value=await control.compare3D(sdf+sdf,1);
      const same=control.getComparison()===value;
      control.destroy();
      const multi=await lib.align3D(sdf+sdf,a).then(()=>'',e=>e.message);
      return [fit.fits[0].rmsd,value.fits[0].rmsd,same,canceled,multi,host.childElementCount];
    }""",reference.decode())
    assert max(res[:2])<1e-9 and res[2] and res[3]=='AbortError' and 'one record' in res[4] and res[5]==0,res
    print('Aspirin overlay, RMSD vs RDKit, file selection, visibility, offsets, measurements, exports, mobile, API and cancellation passed',flush=True)
