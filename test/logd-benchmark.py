"""Browser logD vs all shake-flask entries from Bertsch et al. (2024 deposit)."""
import argparse
import csv
import json
import math
import statistics
from collections import defaultdict, Counter
from pathlib import Path

from playwright.sync_api import sync_playwright
from server import serve

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path)
    args = parser.parse_args()
    samples = json.loads((ROOT / "test/logd-shake-flask.json").read_text())
    assert len(samples) == 231
    server = serve(0, str(ROOT))
    rows = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{server.server_port}/test/other.html")
            page.add_script_tag(url="/dist/chemica.js")
            page.evaluate("async()=>{window.editor=await Chemica.createEditor('sketch')}")
            for row in samples:
                result = page.evaluate("""async ({smiles,pH})=>{
                    await editor.importStructure('smiles',smiles);
                    try {
                        const m = await editor.getIonization({pH});
                        if (m.current?.logD == null) return {status:'unavailable',
                            reason:m.issues.find(s=>s.includes('logD')) || m.issues[0], predicted:null, warned:false};
                        return {status:m.reference?'reference pKa':'estimated pKa',
                                reason:m.current.logDWarning || '', predicted:m.current.logD, warned:!!m.current.logDWarning};
                    } catch(err) {
                        if (!/specific pKa model|counterions|outside its scope|six ionizable/.test(err.message)) throw err;
                        return {status:'unsupported',reason:err.message,predicted:null,warned:false};
                    }
                }""", row)
                pred = result["predicted"]
                if pred is not None:
                    assert math.isfinite(pred)
                rows.append(dict(**row, **result, absolute_error=None if pred is None else abs(pred-row["measured"])))
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    if args.csv:
        with args.csv.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)
    by_molecule = defaultdict(list)
    for r in rows:
        if r["predicted"] is not None:
            by_molecule[r["smiles"]].append(r["absolute_error"])
    print(len(samples), "measurements", len({s["smiles"] for s in samples}), "input SMILES", Counter(r["status"] for r in rows))
    print("Per-SMILES MAE", len(by_molecule), statistics.mean(map(statistics.mean, by_molecule.values())))
    assert len(by_molecule) >= 44
    assert sum(r["warned"] for r in rows) > 0
    for label in ("all", "reference pKa", "estimated pKa", "warned", "no warning"):
        diff = [r["absolute_error"] for r in rows if r["predicted"] is not None and
                label in ("all", r["status"], "warned" if r["warned"] else "no warning")]
        if label == "all":
            assert len(diff) >= 173 and statistics.mean(diff) < 1.55
        print(label, len(diff), "MAE", round(statistics.mean(diff), 4), "median", round(statistics.median(diff), 4),
              "within 1", sum(e <= 1 for e in diff), "above 2", sum(e > 2 for e in diff))


if __name__ == "__main__":
    main()
