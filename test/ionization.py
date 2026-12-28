"""Integration tests for the Chemica ionization API, its plots and its editor dialog."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from server import serve
from rdkit import Chem
from rdkit.Chem import Crippen
import math
root = Path(__file__).resolve().parents[1]
server=serve(0,str(root))
url='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={'width':1420,'height':950})
    page.set_default_timeout(8000)
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(url+'/test/other.html')
    page.add_script_tag(url=url+'/dist/chemica.js')
    J=page.evaluate
    J("""async()=>{window.e=await Chemica.createEditor('sketch')}""")
    refs=J('()=>e.getPkaReferences()')
    fn="""async ([s,images,useReferences=true])=>{
       await e.importStructure('smiles',s)
       const before=await e.exportStructure('ket')
       try {
         const m=await e.getIonization({pH:7.4,images,useReferences})
         if(before!==await e.exportStructure('ket')) throw Error('structure edited')
         return m
       }catch(x){return {error:x.message}}
    }"""
    assert len(refs) == len({r["name"] for r in refs}) == 1030
    assert len({r["id"] for r in refs if "id" in r}) == 975
    checked=0
    logp_matches=0
    for ref in refs:
        m=J(fn,[ref['smiles'],True])
        assert (m.get('reference') or {}).get('name')==ref['name'], (ref,m.get('error'))
        assert [s['pKa'] for s in m['sites']]==ref['pKa']
        assert m['reference'] == ref and m['method'] == 'stepwise'
        assert all(s['model'] == s['source'] == 'reference' for s in m['sites'])
        if 'id' in ref:
            assert m['sites'][0]['type'] == ref['type'] and not m['fixedCharge']
            assert 15 <= ref['temperature'] <= 35 and str(ref['id']) in ref['citation']
        assert all(s['confidence'] is None for s in m['sites'])
        assert len(m['forms'])==len(ref['pKa'])+1
        assert all('<svg' in f['image'] for f in m['forms'])
        assert len(m['curve'])==141
        if m['logP'] is not None:
            control=Crippen.MolLogP(Chem.MolFromSmiles(ref['smiles']))
            assert abs(m['logP']-control)<1e-5, (ref['name'],m['logP'],control)
            logp_matches+=1
        previous=1000
        for i,point in enumerate(m['curve']):
            ph=point['pH']
            assert math.isclose(ph,i/10,abs_tol=1e-10)
            ratios=[1.0]
            for pk in ref['pKa']:
                ratios.append(ratios[-1]*10**(ph-pk))
            start=sum(site['type']=='base' for site in m['sites'])
            expected={str(start-j):n/sum(ratios) for j,n in enumerate(ratios)}
            assert set(expected)==set(point['chargeFractions'])
            assert all(abs(point['chargeFractions'][k]-v)<1e-10 for k,v in expected.items())
            assert abs(point['meanCharge']-sum(int(k)*v for k,v in expected.items()))<1e-10
            assert point['meanCharge']<=previous+1e-10
            previous=point['meanCharge']
            if m['logP'] is not None:
                assert abs(m['logP']+math.log10(expected['0'])-point['logD'])<1e-9
            else:
                assert point['logD'] is None
            checked+=1
    assert logp_matches==1013,logp_matches
    print(logp_matches,'neutral logP values matched RDKit')
    print(len(refs),'reference matches and',checked,'pH points checked against an independent calculation')
    for a,b in [('CC(=O)[O-]','OC(C)=O'),('c1ccccc1C(=O)O','OC(=O)C1=CC=CC=C1'),
                ('[NH3+]CC(=O)[O-]','NCC(=O)O'),('[nH+]1ccccc1','n1ccccc1'),('CC[NH3+]','CCN'),
                ('N[C@@H](Cc1c[nH]cn1)C(=O)O','NC(Cc1cnc[nH]1)C(=O)O'),
                ('O=N(=O)c1cc(Br)c(O)c(Br)c1','O=[N+]([O-])c1cc(Br)c([O-])c(Br)c1')]:
        left,right=[J(fn,[s,False]) for s in [a,b]]
        assert left['reference']==right['reference'] and left['reference'],(a,b)
        assert left['current']['fractions']==right['current']['fractions']
        if left['logP'] is not None:
            assert math.isclose(left['logP'],right['logP'],abs_tol=1e-8)
    # A proton on the later N must not turn into a fixed positive charge.
    for left,right in [('n1cc[nH+]cc1','[nH+]1ccncc1'),('c1cnc[nH+]c1','c1c[nH+]cnc1'),
                       ('c1cn[nH][nH+]1','c1c[nH+][nH]n1')]:
        a,b=[J(fn,[s,False]) for s in [left,right]]
        assert a['fixedCharge'] == b['fixedCharge'] == 0
        assert a['current']['fractions'] == b['current']['fractions']
    assert J(fn,['Cn1ccnc1',False])['sites'][0]['group']=='Azole nitrogen'
    for s in ('N#CS','N#C[S-]','NC#N','C#CN'):
        m=J(fn,[s,False])
        assert m['method']=='unsupported' and not m['curve']
    explicit=J(fn,['[H]OC(=O)C',True])
    assert explicit['reference']['name']=='Acetic acid' and 'image' not in explicit['forms'][0]
    assert any('explicit site hydrogens' in issue for issue in explicit['issues'])
    # Forcing estimates must never change the normal result or the drawing.
    for s in ('O=[N+]([O-])c1cc(Br)c(O)c(Br)c1','O=[N+]([O-])c1cc(Br)c([O-])c(Br)c1'):
        m=J(fn,[s,False])
        assert m['reference']['id']==10892 and m['logP'] is not None
        estimate=J("()=>e.getIonization({useReferences:false})")
        assert estimate['reference'] is None and estimate['sites'][0]['model']=='ridge'
        assert estimate['sites'][0]['source']=='estimate'
        assert J("()=>e.getIonization()")['reference']==m['reference']
    for s in ('Oc1ccc([N+](=O)[O-])cc1','[O-]c1ccc([N+](=O)[O-])cc1'):
        m=J(fn,[s,False])
        assert not m['reference'] and m['logP'] is not None
        assert m['sites'][0]['model']=='ridge' and 6 < m['sites'][0]['pKa'] < 8
    assert J(fn,['NCC(=O)O',False])['current']['logD'] is None
    for s,groups in [('CCCC(=O)O',['acid']),('NCc1ccccc1',['base']),('CC(=O)N',[]),
                     ('CN(C)C=O',[]),('CC(=O)OCC',[]),('COc1ccccc1',[]),('c1cc[nH]c1',[]),
                     ('CCS',['acid']),('CN(C)C',['base']),('CN(C)CCN',['base','base']),
                     ('CC(C)Cc1ccc(CC(C)C(=O)O)cc1',['acid']),('COc1ccc(O)cc1',['acid'])]:
        m=J(fn,[s,False,False])
        assert m['reference'] is None and [k['type'] for k in m['sites']]==groups,(s,m.get('sites'))
        if groups:
            assert m['method']=='independent'
            for row in m['curve']:
                assert abs(sum(row['chargeFractions'].values())-1)<1e-10
        else:
            assert m['current'] is None and not m['curve']
    for s in ['Cn1cnc2c1c(=O)n(C)c(=O)n2C','CC(=O)[O-].[Na+]','CCO>>CC=O','*CC','CC.[Cl-]','C[Si](C)(C)O']:
        assert 'error' in J(fn,[s,False]),s
    for s,expected in [
        ('NC(CS)C(=O)O',['Carboxylic acid','Thiol','Primary amine']),
        ('NC(Cc1cnc[nH]1)C(=O)O',['Carboxylic acid','Azole nitrogen','Primary amine'])]:
        m=J(fn,[s,False])
        assert m['reference'] and [site['group'] for site in m['sites']]==expected
    # groups added in 0.8.1: [SMILES, [group, type, pKa] for every site]
    for s,expected in [
        ('c1nnn[nH]1',[['Tetrazole N–H','acid',4.9]]),('c1nn[nH]n1',[['Tetrazole N–H','acid',4.9]]),('c1nnn[n-]1',[['Tetrazole N–H','acid',4.9]]),('Cn1cnnn1',[]),
        ('c1nc[nH]n1',[['Triazole nitrogen','base',2.5],['Triazole N–H','acid',10]]),('c1cn[nH]n1',[['Triazole nitrogen','base',1.2],['Triazole N–H','acid',10]]),
        ('c1cn[nH]c1',[['Pyrazole nitrogen','base',2.5]]),('c1cscn1',[['Thiazole nitrogen','base',2.5]]),('c1cocn1',[['Oxazole nitrogen','base',0.8]]),('c1ccon1',[]),
        ('c1cnccn1',[['Diazine nitrogen','base',0.6]]),('c1cncnc1',[['Diazine nitrogen','base',1.3]]),('c1ccnnc1',[['Diazine nitrogen','base',2.3]]),('c1ncncn1',[]),
        ('NS(=O)(=O)c1ccccc1',[['Sulfonamide','acid',10.1]]),('[NH-]S(=O)(=O)c1ccccc1',[['Sulfonamide','acid',10.1]]),('CS(N)(=O)=O',[['Sulfonamide','acid',10.9]]),
        ('CNS(=O)(=O)c1ccccc1',[['Sulfonamide','acid',11.4]]),('CN(C)S(=O)(=O)c1ccccc1',[]),('O=S(=O)(Nc1ccccc1)c1ccccc1',[['Sulfonamide','acid',8.3]]),
        ('CCCCNC(=O)NS(=O)(=O)c1ccc(C)cc1',[['Acyl sulfonamide','acid',5]]),
        ('NC(N)=N',[['Guanidine','base',13.6]]),('NC(N)=[NH2+]',[['Guanidine','base',13.6]]),('CNC(N)=N',[['Guanidine','base',12.5]]),
        ('CC(N)=N',[['Amidine','base',12.4]]),('NC(=N)c1ccccc1',[['Amidine','base',11.6]]),('CC(=O)NC(N)=N',[]),('NC(N)=O',[]),('CC=NC',[]),('CC(C)=NO',[]),
        ('OP(O)(O)=O',[['Phosphoric acid','acid',2.1],['Phosphoric acid','acid',7.2],['Phosphoric acid','acid',12.3]]),
        ('OP(O)(=O)c1ccccc1',[['Phosphonic acid','acid',1.8],['Phosphonic acid','acid',7.1]]),('[O-]P([O-])(=O)c1ccccc1',[['Phosphonic acid','acid',1.8],['Phosphonic acid','acid',7.1]]),
        ('CP(O)(O)=O',[['Phosphonic acid','acid',2.4],['Phosphonic acid','acid',7.7]]),('COP(O)(O)=O',[['Phosphate ester','acid',1.5],['Phosphate ester','acid',6.3]]),
        ('COP(O)(=O)OC',[['Phosphate diester','acid',1.3]]),('COP(=O)(OC)OC',[]),('c1ccccc1P(c1ccccc1)c1ccccc1',[])]:
        m=J(fn,[s,False,False])
        assert 'error' not in m and m['reference'] is None and [[k['group'],k['type'],k['pKa']] for k in m['sites']]==expected,(s,m.get('sites'),m.get('error'))
    tet=J(fn,['c1nnn[nH]1',False])
    assert abs(J("()=>e.getIonization({pH:4.9})")['current']['meanCharge']+0.5)<1e-10 and tet['current']['dominant']==1
    acid=J("()=>e.importStructure('smiles','OP(O)(O)=O').then(()=>e.getIonization({pH:7.199}))")
    assert abs(acid['current']['meanCharge']+1.5)<1e-4
    print('Tetrazoles, azoles, diazines, sulfonamides, amidines, guanidines and phosphorus acids passed')
    lys=J(fn,['NCCCCC(N)C(=O)O',False])
    assert lys['reference']['name']=='Lysine'
    assert [site['atom'] for site in lys['sites'][1:]]==[7,1]
    for plain,alternate in [('OP(=O)(O)O','O[P+]([O-])(O)O'),
                            ('OP(=O)([O-])O','[O-][P+]([O-])(O)O'),
                            ('COP(=O)(O)O','CO[P+]([O-])(O)O')]:
        a,b = [J(fn,[s,True]) for s in (plain,alternate)]
        assert a['method'] == b['method'] == 'stepwise'
        assert a['reference'] == b['reference'] and a['current']['fractions'] == b['current']['fractions']
        assert len(b['forms']) == len(b['sites'])+1 and all('<svg' in f['image'] for f in b['forms'])
    mixed=J(fn,['NCCOP(=O)(O)O',False])
    assert mixed['method']=='mixed' and len(mixed['forms'])==6
    assert all(abs(sum(p['chargeFractions'].values())-1)<1e-10 for p in mixed['curve'])
    assert all(f['protonated'][0] <= f['protonated'][1] for f in mixed['forms'])
    diamine=J(fn,['NCCN',False])
    assert diamine['reference']['pKa']==[6.86,9.92] and len(diamine['forms'])==3
    assert diamine['current']['chargeFractions']['1'] > 0.75
    diamine=J(fn,['NCCN',False,False])
    assert len(diamine['forms'])==4
    midpoint=diamine['curve'][106]
    assert all(math.isclose(midpoint['chargeFractions'][str(k)],f) for k,f in enumerate([0.25,0.50,0.25]))
    assert J(fn,['C[N+](C)(C)CC(=O)[O-]',False])['current']['logD'] is None
    J("()=>e.clear()")
    assert J("()=>e.getIonization()") is None
    J("()=>e.importStructure('smiles','CC(=O)O')")
    for bad in [-1,14.1,'7',None]:
        assert J("x=>e.getIonization({pH:x}).then(()=>false,()=>true)",bad)
    x=J("()=>e.getIonization({pH:4.76})")
    assert abs(x['current']['neutralFraction']-0.5)<1e-10 and x['current']['logDWarning'] is None
    assert x['curve'][-1]['logDWarning'] and x['curve'][-1]['neutralFraction'] < 0.01
    assert abs(x['current']['meanCharge']+0.5)<1e-10
    assert abs(x['current']['logD']-x['logP']+math.log10(2))<1e-10
    print('Charged inputs, estimates, unsupported cases and pKa midpoint passed')
    fr=page.frame_locator('#sketch iframe')
    J("()=>e.showProperties()")
    fr.get_by_role('button',name='Ionization & pKa').click()
    fr.locator('#view h2').wait_for()
    assert fr.locator('#view h2').inner_text()=='Acetic acid'
    fr.locator('#view .pka').click()
    assert fr.locator('#view #status').inner_text().startswith('Equal')
    fr.locator('dialog[open] button.chemica-check-close').click()
    J("()=>e.showIonization()")
    fr.locator('#view h2').wait_for()
    J("()=>e.showIonization(false)")
    print('Editor dialog passed')
    page.goto(url+'/demo/index.html#ionization')
    page.locator('#analysis #view').wait_for()
    assert page.locator('#title').inner_text()=='Aspirin'
    page.locator('.focus').first.click()
    page.wait_for_function("()=>document.querySelector('#drawing iframe').contentWindow.ketcher.editor.selection()?.atoms.length===1")
    page.locator('#ph').evaluate("(input)=>{input.value='7.4';input.dispatchEvent(new Event('input'))}")
    assert float(page.locator('#value').input_value())==7.4
    assert page.locator('#dist').inner_text().replace('−','-')=='-2.60'
    assert 'Less than 1%' in page.locator('#why').inner_text()
    page.locator('#value').fill('3.49')
    assert page.locator('#why').is_hidden()
    page.locator('#logd').click()
    assert page.locator('#plot polyline').count()==1
    page.locator('#plot').click()
    assert 5.4<float(page.locator('#value').input_value())<8
    with page.expect_download() as out:
        page.locator('#save').click()
    assert len(Path(out.value.path()).read_text().splitlines())==142
    page.locator('#library').click()
    assert page.locator('.record').count()==len(refs)
    page.locator('#search').fill('glycine')
    page.locator('.record button').click()
    page.get_by_role('heading',name='Glycine',exact=True).wait_for()
    assert page.locator('#forms img').count()==3
    assert page.locator('#plot polyline').count()==3
    assert page.locator('#logd').is_disabled()
    page.locator('#examples').select_option(label='Ibuprofen')
    page.get_by_text('Estimated pKa',exact=True).wait_for()
    page.locator('#clear').click()
    page.get_by_text('Draw or import a molecule',exact=False).wait_for()
    page.locator('#input').fill('CC(=O)O')
    page.locator('#apply').click()
    page.get_by_role('heading',name='Acetic acid',exact=True).wait_for()
    page.locator('#value').fill('4.7604')
    page.locator('#value').press('Enter')
    assert page.locator('#status').inner_text().startswith('Equal')
    assert page.locator('#confidence').is_hidden()
    page.locator('#input').fill('Oc1ccc([N+](=O)[O-])cc1')
    page.locator('#apply').click()
    page.locator('#confidence strong').wait_for()
    assert 'within 1 pKa unit' in page.locator('#confidence').inner_text()
    page.locator('#input').fill('NCCCN')
    page.locator('#apply').click()
    page.locator('#forms .form').nth(3).wait_for()
    assert 'unavailable' in page.locator('#confidence').inner_text()
    page.locator('#value').fill('10.6')
    assert page.locator('#status').inner_text()=='Dominant · Net +1'
    page.set_viewport_size({'width':320,'height':840})
    page.locator('#library').click()
    assert page.locator('#refs').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
    page.locator('#search').fill('15508')
    page.locator('.record button').click()
    page.get_by_role('heading',name=next(r['name'] for r in refs if r.get('id')==15508),exact=True).wait_for()
    assert page.locator('#view').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
    page.locator('#library').click()
    page.locator('#search').fill('17871')
    page.locator('.record button').click()
    page.get_by_role('heading',name=next(r['name'] for r in refs if r.get('id')==17871),exact=True).wait_for()
    assert page.locator('#sites .pka').is_disabled()
    for width in (1024,768,390,320):
        page.set_viewport_size({'width':width,'height':840})
        page.wait_for_timeout(220)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    print('Slider, plots, library, CSV, selection, SMILES input and responsive layout passed')
    browser.close()
server.shutdown()
server.server_close()
