"""Supplement the offline generation benchmark with built editor runs in Chromium."""
from pathlib import Path
import sys, json, time, gzip
from playwright.sync_api import sync_playwright
from rdkit import Chem
sys.path.insert(0,str(Path.cwd()/'test'))
from server import serve

dest=Path(sys.argv[1])
panel={r['cod']:r for r in json.loads((dest/'panel.json').read_text())}
selected=sys.argv[2:] or list(panel)[:40]
if selected==['--audit']:
    assert len(panel)==100
    selected=list(panel)
folder=dest/'browser'
folder.mkdir(exist_ok=True)
server=serve(0,str(Path.cwd()))
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        p=b.new_page()
        p.goto(f'http://127.0.0.1:{server.server_port}/test/other.html')
        p.add_script_tag(url='/dist/chemica.js')
        assert p.evaluate("async()=>{window.e=await Chemica.createEditor('sketch');return Chemica.version}")==json.loads(Path('package.json').read_text())['version']
        for cod in selected:
            path=folder/(cod+'.gz')
            if path.exists():continue
            start=time.monotonic()
            meta=panel[cod]
            result=p.evaluate("""async smiles=>{
              const rec={};
              try {
                await e.importStructure('smiles',smiles);
                const before=await e.exportStructure('ket');
                rec.input=await e.exportStructure('mol');
                rec.smiles=await e.exportStructure('smiles');
                rec.model=await e.generateConformers();
                rec.unchanged=before===await e.exportStructure('ket');
              } catch(err) { rec.error=err.message; }
              return rec;
            }""",meta['smiles'])
            if 'model' in result:
                model=result['model']
                assert result['unchanged']
                rows=model['conformers']
                assert sorted(model['mlOrder'] or model['diverseOrder'])==list(range(len(rows)))
                checked=[]
                for r in rows:
                    m=Chem.MolFromMolBlock(r['molfile'],removeHs=False)
                    Chem.RemoveStereochemistry(m)
                    Chem.AssignStereochemistryFrom3D(m,replaceExistingTags=True)
                    checked.append(Chem.MolToSmiles(Chem.RemoveHs(m)))
                result['different']=sorted(set(checked)-{meta['smiles']})
            result['seconds']=time.monotonic()-start
            with gzip.open(path,'wt') as f:json.dump(result,f)
            print(cod,round(result['seconds'],2),result.get('error',result.get('different')),flush=True)
        b.close()
finally:server.shutdown();server.server_close()
