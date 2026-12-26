"""Runs the plug-in page code against a small stand-in for the APEX JavaScript API.
It does NOT test the import into APEX. usage: python3 apex_plugin/test/test.py"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(os.path.dirname(here))
sys.path.insert(0, os.path.join(root, 'test'))
from server import serve
from playwright.sync_api import sync_playwright
from html import escape
serve(8160, root)
bad = n = 0
def check(name, ok, info=''):
    global bad, n
    n += 1; bad += not ok
    print(('ok    ' if ok else 'FAIL  ') + name + ('' if ok else '   ' + str(info)[:300]))
STUB = """window.items={};window.shownErrors=[];window.changes=0;window.warned=[];
const oldWarn=console.warn;console.warn=(...a)=>{warned.push(a.join(' '));oldWarn(...a)};
window.apex={env:{APP_FILES:'/'},message:{clearErrors:()=>{},showErrors:e=>shownErrors.push(...e)},
 item:Object.assign(n=>items[n]||{setValue:v=>document.getElementById(n).value=v,getValue:()=>document.getElementById(n).value},{create:(n,o)=>items[n]=o}),
 jQuery:e=>({trigger:(t,d)=>{e.dispatchEvent(new CustomEvent(t,{bubbles:true,detail:d}))}})};
document.addEventListener('change',()=>changes++);"""
tpl = open(os.path.join(here, '../src/image-template.html')).read()
def pic(s, w=200, h=140, base='#APP_FILES#dist/'):
    return tpl.replace('#STRUCTURE!ATTR#', escape(s, True)).replace('#WIDTH!ATTR#', str(w)).replace('#HEIGHT!ATTR#', str(h)).replace('#BASE_URL!ATTR#', base)
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(value='', fmt='mol', extra='', base='/dist/', chk=None, items=None, tb=None, hide=None):
        pg = b.new_page(viewport={'width': 1000, 'height': 800}); pg.goto('http://127.0.0.1:8160/test/other.html')
        pg.set_content(f'<input id="P1_SMILES"><textarea id="P1_S" style="display:none">\n{escape(value)}</textarea><div id="P1_S_EDITOR" style="height:500px"></div><div id="rep">{extra}</div>')
        pg.evaluate(STUB); pg.add_script_tag(url='http://127.0.0.1:8160/apex_plugin/src/chemica-apex.js')
        pg.evaluate("([f,b,c,i,t,h])=>chemicaApex.initItem('P1_S',{base:b,smilesItem:'P1_SMILES',format:f,check:c,items:i,toolbars:t,hiddenButtons:h})", [fmt, base, chk, items, tb, hide]); return pg
    V = "()=>apex.item('P1_S').getValue()"
    pg = page(); pg.evaluate("()=>chemicaApex.editor('P1_S')"); pg.wait_for_timeout(300)
    check('empty item stays empty and unchanged', pg.evaluate(V) == '' and pg.evaluate('changes') == 0)
    fr = pg.frame_locator('#P1_S_EDITOR iframe'); fr.get_by_test_id('template-0').first.click(); bx = pg.locator('#P1_S_EDITOR').bounding_box(); pg.mouse.click(bx['x'] + 450, bx['y'] + 230)
    check('submit is held while the drawing is processed', pg.evaluate("()=>new Promise(r=>{let i=0;const t=setInterval(()=>{if(!items.P1_S.getValidity().valid){clearInterval(t);r(true)}if(++i>400){clearInterval(t);r(false)}},1);apex.item('P1_S').setValue('CCO')})"))
    pg.wait_for_timeout(600); fr.get_by_test_id('template-0').first.click(); pg.mouse.click(bx['x'] + 700, bx['y'] + 230); pg.wait_for_timeout(600)
    v = pg.evaluate(V); mol = v; check('drawing is written to the item as MOL', 'V2000' in v and v.startswith('\n'), v[:80])
    s = pg.evaluate("()=>P1_SMILES.value"); check('SMILES item follows', 'CCO' in s or 'OCC' in s or 'C(O)C' in s, s); check('change event fires, valid again', pg.evaluate('changes') >= 1 and pg.evaluate('items.P1_S.getValidity().valid'))
    pg.evaluate("async()=>(await chemicaApex.editor('P1_S')).clear()"); pg.wait_for_timeout(400); check('clearing the drawing empties the item', pg.evaluate(V) == '', pg.evaluate(V)[:60])
    pg.evaluate("()=>apex.item('P1_S').setValue('c1ccccc1')"); pg.wait_for_timeout(500); check('setValue loads without marking a change', pg.evaluate(V) == 'c1ccccc1' and pg.evaluate("async()=>!(await (await chemicaApex.editor('P1_S')).isEmpty())"), pg.evaluate(V)[:60]); pg.close()
    pg = page(mol); pg.evaluate("()=>chemicaApex.editor('P1_S')"); pg.wait_for_timeout(400); check('stored MOL opens, blank first line kept, not dirty', pg.evaluate(V) == mol and pg.evaluate('changes') == 0 and not pg.evaluate("async()=>(await chemicaApex.editor('P1_S')).isEmpty()")); pg.close()
    pg = page('c1ccccc1', 'mol:V3'); pg.evaluate("()=>{P1_SMILES.value='old';chemicaApex.editor('P1_S')}")
    r = pg.evaluate("async()=>{const o=[],i=apex.item('P1_S'),w=()=>new Promise(r=>setTimeout(r,500));await chemicaApex.editor('P1_S');o.push(P1_SMILES.value);i.setValue('CCN');o.push(P1_SMILES.value,i.getValidity===undefined?0:items.P1_S.getValidity().valid);await w();o.push(P1_SMILES.value,items.P1_S.getValidity().valid);i.setValue('C1((');await w();o.push(P1_SMILES.value);i.setValue('CCC');i.setValue('CCO');await w();o.push(P1_SMILES.value);i.setValue('');await w();o.push(P1_SMILES.value);i.setValue('C[C@@H](O)C(=O)O |&1:1|');await w();o.push(P1_SMILES.value);return o}")
    check('SMILES item: untouched on page load', r[0] == 'old', r); check('SMILES item: follows setValue, never stale', r[1:3] == ['', False] and r[3] in ('CCN', 'NCC', 'C(N)C') and r[4], r); check('SMILES item: emptied for unreadable and empty values', r[5] == '' and r[7] == '', r); check('SMILES item: last of two quick values wins', r[6] in ('CCO', 'OCC', 'C(O)C'), r); check('SMILES item: racemic kept as CXSMILES', '&1' in r[8], r); pg.close()
    pg = page(); r = pg.evaluate("async()=>{apex.item('P1_S').setValue('CCO');const v=items.P1_S.getValidity().valid;await chemicaApex.editor('P1_S');await new Promise(r=>setTimeout(r,300));return [v,P1_SMILES.value,items.P1_S.getValidity().valid]}"); check('setValue before the editor is ready', r[0] is False and r[1] in ('CCO', 'OCC', 'C(O)C') and r[2], r); pg.close()
    for fmt, blocked in (('mol', True), ('smiles', True), ('mol:V3', False), ('mrv', False)):
        pg = page('CCO', fmt); r = pg.evaluate("async()=>{const e=await chemicaApex.editor('P1_S');const w=()=>new Promise(r=>setTimeout(r,400));await e.importStructure('cxsmiles','C[C@@H](O)C(=O)O |&1:1|');await w();const o=[items.P1_S.getValidity().valid,P1_S.value,shownErrors.length];await e.importStructure('smiles','CCN');await w();return [...o,items.P1_S.getValidity().valid,P1_SMILES.value]}")
        check(f'racemic drawing in {fmt}: ' + ('not saved, reported' if blocked else 'saved'), r[0] is (not blocked) and (r[1] == 'CCO') is blocked and (r[2] == 1) is blocked and r[3] and r[4] in ('CCN', 'NCC', 'C(N)C'), r); pg.close()
    pg = page('CCO', 'smiles'); r = pg.evaluate("""async()=>{const e=await chemicaApex.editor('P1_S'),I=items.P1_S,o=[];const snap=()=>o.push([I.getValidity().valid,I.getValue()]);
      const p=e.clear();snap();await p;snap();await e.importStructure('smiles','CCN');snap();I.setValue('');const q=e.importStructure('smiles','CCO');snap();await q;snap();o.push(P1_SMILES.value);
      const k=e.importStructure('smiles','CCCC');I.setValue('CCN');await k.catch(()=>{});await new Promise(r=>setTimeout(r,400));snap();o.push(P1_SMILES.value,await e.exportStructure('smiles'));let x;try{await e.importStructure('mol','a\\nb\\nc\\nV2000')}catch(z){x=1}snap();o.push(x);return o}""")
    check('page code: not valid until stored', r[0] == [False, 'CCO'] and r[1] == [True, ''] and r[2] == [True, 'CCN'], r); check('page code: setValue then import', r[3] == [False, ''] and r[4] == [True, 'CCO'] and r[5] == 'CCO', r); check('page code: import then setValue', r[6] == [True, 'CCN'] and r[7] == r[8] == 'CCN', r); check('page code: failed import changes nothing', r[9] == [True, 'CCN'] and r[10] == 1, r)
    r = pg.evaluate("async()=>{const e=await chemicaApex.editor('P1_S');document.body.insertAdjacentHTML('beforeend','<section id=Z></section>');Z.append(P1_S_EDITOR);await new Promise(r=>setTimeout(r,200));await e.importStructure('smiles','CCCO');return [P1_S.value,items.P1_S.getValidity().valid,await e.exportStructure('smiles')]}"); check('item keeps working after its region is moved', r == ['CCCO', True, 'CCCO'] or r[0] == r[2] and r[1] and len(r[0]) == 4, r); pg.close()
    pg = page('C1CC(('); pg.evaluate("()=>chemicaApex.editor('P1_S')"); pg.wait_for_timeout(400); check('unreadable value is reported and kept', pg.evaluate(V) == 'C1CC((' and len(pg.evaluate('shownErrors')) == 1, pg.evaluate('shownErrors')); pg.close()
    pg = page('C1CC(('); r = pg.evaluate("async()=>{await chemicaApex.editor('P1_S');return items.P1_S.getValidity().valid}"); check('unreadable stored value does not block an untouched page', r is True, r); pg.close()
    pg = page('CCO'); r = pg.evaluate("async()=>{const e=await chemicaApex.editor('P1_S'),I=items.P1_S,w=()=>new Promise(r=>setTimeout(r,400)),o=[];const snap=()=>o.push([I.getValidity().valid,I.getValue()]);I.setValue('not a molecule((');await w();snap();o.push(I.getValidationMessage());I.setValue('CCN');await w();snap();I.setValue('C1CC((');await w();snap();await e.importStructure('smiles','CCC');await w();snap();I.setValue('C1CC((');await w();await e.clear();await w();snap();I.setValue('C1CC((');await w();I.setValue('');await w();snap();return o}")
    check('unreadable value set by the page is not valid', r[0] == [False, 'not a molecule(('] and 'could not be read' in r[1] and r[3] == [False, 'C1CC(('], r); check('and a new value, a drawing or clearing makes it valid again', r[2] == [True, 'CCN'] and r[4][0] and 'V2000' in r[4][1] and r[5] == [True, ''] and r[6] == [True, ''], r); pg.close()
    for chk in ('none', 'report', 'block'):
        pg = page('CCO', 'smiles', chk=chk); r = pg.evaluate("async()=>{const e=await chemicaApex.editor('P1_S'),I=items.P1_S,w=()=>new Promise(r=>setTimeout(r,500)),o=[],panel=()=>P1_S_EDITOR.querySelector('iframe').contentDocument.querySelectorAll('.chemica-check-item').length;const snap=()=>o.push([I.getValidity().valid,I.getValue(),P1_SMILES.value,panel()]);snap();await e.importStructure('smiles','CC(C)(C)(C)C');await w();snap();o.push(I.getValidationMessage());await e.importStructure('smiles','CC=CC');await w();snap();I.setValue('CN(C)(C)C');await w();snap();await e.importStructure('smiles','CCN');await w();snap();o.push(shownErrors.length);return o}")
        ok = {'none': [True, True, 0], 'report': [True, True, 1], 'block': [False, False, 1]}[chk]
        check('check before saving: ' + chk, r[0][0] and r[0][3] == 0 and r[1][0] == ok[0] and (r[1][1] != 'CCO') == ok[1] and r[1][3] == ok[2] and (chk != 'block' or 'five bonds' in r[2] and r[6] == 2) and r[3][0] and r[3][1] == 'CC=CC' and r[4][0] == ok[0] and r[5][0] and r[5][3] == 0 and r[5][1] == 'CCN', r); pg.close()
    pg = page('CN(C)(C)C', chk='block'); r = pg.evaluate("async()=>{await chemicaApex.editor('P1_S');await new Promise(r=>setTimeout(r,300));return [items.P1_S.getValidity().valid,P1_S.value,P1_S_EDITOR.querySelector('iframe').contentDocument.querySelectorAll('.chemica-check-error').length]}"); check('check before saving: a stored error is shown but does not block an untouched page', r == [True, 'CN(C)(C)C', 1], r); pg.close()
    # --- page items filled with formats and properties, for indexed columns
    MAP = "P1_INCHIKEY = inchikey\n P1_FORMULA=formula\nP1_MW = molecularWeight\nP1_LOGP = logP\nP1_DONORS = hBondDonors\nnonsense line\nP1_BAD = notAThing"
    boxes = ''.join(f'<input id="P1_{q}">' for q in ('INCHIKEY', 'FORMULA', 'MW', 'LOGP', 'DONORS', 'BAD'))
    pg = page(extra=boxes, items=MAP)
    read = "()=>['P1_INCHIKEY','P1_FORMULA','P1_MW','P1_LOGP','P1_DONORS','P1_BAD','P1_SMILES'].map(n=>document.getElementById(n).value)"
    pg.evaluate("()=>chemicaApex.editor('P1_S')"); pg.wait_for_timeout(400)
    pg.evaluate("()=>apex.item('P1_S').setValue('CC(=O)Oc1ccccc1C(=O)O')"); pg.wait_for_timeout(1200); r = pg.evaluate(read)
    check('page items: InChIKey and properties of aspirin', r[0] == 'BSYNRYMUTXBXSQ-UHFFFAOYSA-N' and r[1] == 'C9H8O4' and r[2] == '180.159' and r[3] == '1.31' and r[4] == '1' and r[6], r)
    warn = pg.evaluate('()=>warned')
    check('page items: a value that is not a format or property stays empty, with a warning', r[5] == '' and any('notAThing' in w for w in warn) and any('nonsense line' in w for w in warn), (r[5], warn[:3]))
    pg.evaluate("()=>apex.item('P1_S').setValue('CCO')"); pg.wait_for_timeout(1000); r2 = pg.evaluate(read)
    pg.evaluate("()=>apex.item('P1_S').setValue('C1((')"); pg.wait_for_timeout(900); r3 = pg.evaluate(read)
    check('page items: follow the drawing and are emptied for an unreadable value', r2[0] == 'LFQSCWFLJHTTHZ-UHFFFAOYSA-N' and r2[1] == 'C2H6O' and r3 == [''] * 7, (r2, r3))
    pg.evaluate("()=>apex.item('P1_S').setValue('CC>>CO')"); pg.wait_for_timeout(1000); r4 = pg.evaluate(read)
    check('page items: a reaction has no properties, the rest stays empty', r4[1] == '' and r4[2] == '' and r4[6], r4); pg.close()
    pg = page('CCO', extra='<input id="P1_INCHIKEY" value="from the table">', items='P1_INCHIKEY = inchikey')
    pg.evaluate("()=>chemicaApex.editor('P1_S')"); pg.wait_for_timeout(900); before = pg.evaluate("()=>P1_INCHIKEY.value")
    pg.evaluate("async()=>(await chemicaApex.editor('P1_S')).importStructure('smiles','CCN')"); pg.wait_for_timeout(900)
    check('page items: kept on page load, rewritten once the drawing is edited', before == 'from the table' and pg.evaluate("()=>P1_INCHIKEY.value") == 'QUSNBJAOOMFDIB-UHFFFAOYSA-N', [before, pg.evaluate("()=>P1_INCHIKEY.value")]); pg.close()
    # --- toolbars
    TB = "()=>[...P1_S_EDITOR.querySelector('iframe').contentDocument.querySelectorAll('[data-testid$=-toolbar] button')].filter(e=>e.offsetParent).map(e=>e.dataset.testid)"
    pg = page('CCO', tb='simple', hide='file, settings'); pg.evaluate("()=>chemicaApex.editor('P1_S')"); pg.wait_for_timeout(500); few = pg.evaluate(TB); pg.close()
    pg = page('CCO'); pg.evaluate("()=>chemicaApex.editor('P1_S')"); pg.wait_for_timeout(500); every = pg.evaluate(TB); pg.close()
    check('toolbars: the settings of the item reach the editor; an item from before has all tools', not {'sgroup', 'open-file-button', 'settings-button', 'reaction-plus'} & set(few) and 'bonds' in few and {'sgroup', 'open-file-button', 'reaction-plus'} <= set(every), (few, len(every)))
    pg = page(base='/nowhere/'); pg.wait_for_timeout(800); check('wrong folder shows a clear message', 'Chemica Folder URL' in pg.inner_text('#P1_S_EDITOR'), pg.inner_text('#P1_S_EDITOR')); pg.close()
    DAMAGED = '\n  x\n\n  3  1  0  0  0  0  0  0  0  0999 V2000\n    0.0000    0.0000    0.0000 C   0  0\n    1.3000    0.7500    0.0000 C   0  0\n    2.6000    0.0000    0.0000 Cl  0  0\n  1  2  1  0\n  2  3  1  0\nM  END\n'  # chloroethane with a wrong bond count: not ethane and HCl
    pg = page(extra=pic('CCO') + pic(mol) + pic(DAMAGED) + pic('') + ''.join(f'<p style="height:200px">{pic("C" * i)}</p>' for i in range(1, 30)))
    pg.wait_for_function("document.querySelectorAll('.chemica-image img').length>=2", timeout=20000); pg.wait_for_timeout(500)
    r = pg.evaluate("()=>{const e=[...document.querySelectorAll('.chemica-image')];return [!!e[0].querySelector('img'),!!e[1].querySelector('img'),e[2].textContent,e[3].innerHTML,e.filter(x=>x.querySelector('img')).length]}")
    check('pictures from SMILES and MOL', r[0] and r[1], r); check('bad and empty values', r[2] == 'Structure cannot be drawn' and r[3] == '', r); check('off-screen pictures wait', r[4] < 25, r)
    pg.evaluate("([h])=>{rep.innerHTML=h;scrollTo(0,0)}", [pic('BrCCBr') + pic('<img src=x onerror=window.hacked=1>')]); pg.wait_for_timeout(700); check('refreshed report is drawn', pg.evaluate("()=>document.querySelectorAll('#rep img[alt*=BrCCBr]').length") == 1); check('markup in data is never run', pg.evaluate('window.hacked') is None)
    pg.evaluate("()=>{document.querySelector('.chemica-image').dataset.structure='CCN'}"); pg.wait_for_timeout(500); check('changed value is redrawn', pg.evaluate("()=>document.querySelectorAll('#rep img[alt$=CCN]').length") == 1)
    b.close()
print(f'{n - bad}/{n} passed'); sys.exit(1 if bad else 0)
