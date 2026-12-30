"""Build a self-contained comparison with no external scripts or data transfers."""
from pathlib import Path
import sys, json, csv
root=Path(sys.argv[1])
summary=json.loads((root/'release/summary.json').read_text())
audit=json.loads((root/'audit/summary.json').read_text())
cols=['cod','doi','smiles','rotors','atoms','prior_first','ml_first','ml_best','ml_kept','ml_status','prior_status']
rows=[]
for row in csv.DictReader((root/'release/molecules.csv').open()):
    rows.append([row[k] if k in ['cod','doi','smiles','ml_status','prior_status'] else round(float(row[k]),6) if row[k] else None for k in cols])
assert len(rows)==5000
page=Path(__file__).with_name('report.html').read_text()
for tag,obj in [('SUMMARY',summary),('ROWS',rows),('AUDIT',audit)]:
    page=page.replace('/*'+tag+'*/',json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
(root/'Chemica-crystal-comparison.html').write_text(page)
