"""Compare archived browser models to their experimental coordinates in the built worker."""
from pathlib import Path
import sys,csv,gzip,json
from playwright.sync_api import sync_playwright
from rdkit import Chem
from align import compare,prepare
sys.path.insert(0,str(Path.cwd()/'test'))
from server import serve

source,out=map(Path,sys.argv[1:3])
panel=json.loads((source/'panel.json').read_text())
refs=(source/'references.sdf').read_text().split('$$$$\n')
records=Chem.SDMolSupplier(str(source/'references.sdf'),removeHs=False)
assert len(panel)==len(records)==100
server=serve(0,str(Path.cwd()))
results=[]
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        page=b.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/test/other.html')
        page.add_script_tag(url='/dist/chemica.js')
        assert page.evaluate('Chemica.version')==json.loads(Path('package.json').read_text())['version']
        for idx,meta in enumerate(panel):
            cod=meta['cod']
            with gzip.open(source/'browser'/(cod+'.gz')) as f:
                moving=json.load(f)['model']
            assert cod in refs[idx] and records[idx].GetProp('COD Number')==cod
            ref=prepare(records[idx])
            xyz=ref.GetConformer().GetPositions()
            value=page.evaluate("""async ([m,ref])=>{
                const before=JSON.stringify(m);
                const result=await Chemica.align3D(m,ref);
                return {unchanged:before===JSON.stringify(m),best:result.bestIndex,first:result.suggestedIndex,
                    scores:result.fits.map(x=>x.rmsd)};
            }""",[moving,refs[idx]])
            assert value['unchanged']
            assert value['first']==(moving['mlOrder'] or moving['diverseOrder'])[0]
            scores=[compare(ref,meta['smiles'],xyz,pose) for pose in moving['conformers']]
            assert scores[value['best']]<=min(scores)+1e-5
            for i,(js,independent) in enumerate(zip(value['scores'],scores,strict=True)):
                results.append((cod,i,js,independent,abs(js-independent),i==value['best']))
        b.close()
finally:
    server.shutdown()
    server.server_close()
out.mkdir(exist_ok=True,parents=True)
with (out/'browser.csv').open('w',newline='') as f:
    writer=csv.writer(f)
    writer.writerow(['cod','index','browser_rmsd','rdkit_rmsd','difference','closest'])
    writer.writerows(results)
worst=max(r[4] for r in results)
print(len(panel),'browser comparisons,',len(results),'poses, maximum difference',worst,flush=True)
assert len(results)==993 and worst<1e-5
