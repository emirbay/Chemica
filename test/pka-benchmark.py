"""Score the built browser estimator on reserved Option 1 measurements."""
import argparse
import csv
import json
import math
import statistics
from collections import Counter
from pathlib import Path

from playwright.sync_api import sync_playwright
from rdkit import Chem
from server import serve

ROOT = Path(__file__).resolve().parents[1]


def load(file):
    return json.loads((ROOT / file).read_text(encoding="utf-8"))


def key(row):
    return Chem.MolToInchiKey(Chem.MolFromSmiles(row["smiles"]))[:14]


def predict(folder, samples, version=None):
    server = serve(0, str(folder.resolve()))
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            page.set_content('<div id="sketch" style="height:560px"></div>')
            page.add_script_tag(url="/chemica.js")
            if version:
                assert page.evaluate('Chemica.version') == version
            page.evaluate("async()=>{window.editor=await Chemica.createEditor('sketch')}")
            refs = page.evaluate("editor.getPkaReferences()")
            # Connectivity-level exclusion, even for stereoisomers and tautomers
            # which may not match the exact reference graph at runtime.
            keys = list(map(key, [*refs, *samples]))
            assert len(keys) == len(set(keys)) and all(keys), "repeated parent"
            results = []
            for row in samples:
                result = page.evaluate("""async smiles=>{
                    await editor.importStructure('smiles', smiles);
                    const normal = await editor.getIonization();
                    if (normal.reference) throw Error('Reference leaked into benchmark: ' + smiles);
                    if (normal.method === 'unsupported') return { model: 'unsupported', reason: normal.issues[0] };
                    const { sites, reference } = await editor.getIonization({useReferences:false});
                    if (reference || sites.length !== 1 || sites[0].source !== 'estimate' ||
                        normal.sites[0].pKa !== sites[0].pKa) throw Error('Invalid prediction: ' + smiles);
                    return sites[0];
                }""", row["smiles"])
                if result.get("model") == "unsupported":
                    assert row["id"] == 14743 and "Thiocyanic acid" in result["reason"], row
                else:
                    assert result["type"] == row["type"] and math.isfinite(result["pKa"]), (row, result)
                results.append(result)
            assert not errors, errors
            browser.close()
            return results
    finally:
        server.shutdown()
        server.server_close()


def report(label, data):
    data = [r for r in data if r["estimate"] is not None]
    old = [abs(row["baseline"] - row["pKa"]) for row in data]
    errs = [abs(row["estimate"] - row["pKa"]) for row in data]
    mae = statistics.mean(errs)
    within = sum(e <= 1 + 1e-10 for e in errs)
    print(f"{label:16} {len(data):3}  {statistics.mean(old):5.3f} -> {mae:5.3f}  "
          f"{statistics.median(errs):5.3f}  {math.sqrt(statistics.mean(e*e for e in errs)):5.3f}  "
          f"{within:3} ({100*within/len(data):5.1f}%)  {sum(e > 2 + 1e-10 for e in errs):2}")
    return mae, within


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--csv", type=Path)
    parser.add_argument("--baseline", type=Path, help="also verify the archived 0.8.3 build")
    args = parser.parse_args()
    samples = load("test/pka-holdout.json")
    extension = load("test/pka-extension.json")
    training = load("src/pka-aqueous.json")
    assert (len(training), len(samples), len(extension)) == (975, 257, 95)
    all_rows = training + samples + extension
    assert len({r["id"] for r in all_rows}) == len(set(map(key, all_rows))) == len(all_rows)
    prev = load("test/pka-0.8.3.json")
    external = load("test/pka-chemaxon-2019.json")
    assert set(prev) == set(external) == {str(r["id"]) for r in samples + extension}
    # These 420 previously unnamed structures used to be calibration-only.
    promoted = {r["id"]: (r["smiles"], r["pKa"]) for r in training}
    assert all(promoted[r["id"]] == (r["smiles"], r["pKa"]) for r in load("test/pka-calibration.json"))
    if args.baseline:
        old = predict(args.baseline, samples + extension, "0.8.3")
        assert prev == {str(row["id"]): s.get("pKa") for row, s in zip(samples + extension, old, strict=True)}
    sites = predict(ROOT / "dist", samples + extension)
    rows = []
    for i, (row, site) in enumerate(zip(samples + extension, sites, strict=True)):
        sid = str(row["id"])
        extra = i >= len(samples)
        row = dict(**row, panel="extension" if extra else "original", baseline=prev.get(sid),
                   chemaxon2019=external.get(sid), confidence=(site.get("confidence") or {}).get("level", "unrated"))
        if site["model"] == "unsupported":
            rows.append(dict(**row, group="", model="unsupported",
                             estimate=None, error=None, absolute_error=None))
            continue
        err = round(site["pKa"] - row["pKa"], 6)
        rows.append(dict(**row, group=site["group"], model=site["model"],
                         estimate=site["pKa"], error=err, absolute_error=abs(err)))
    if args.csv:
        with args.csv.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)
    extra = rows[len(samples):]
    rows = rows[:len(samples)]
    print("Structure-disjoint estimates", dict(Counter(r["model"] for r in rows)))
    paired = [r for r in rows if r["estimate"] is not None]
    for model in ("baseline", "chemaxon2019", "estimate"):
        errors = [abs(r[model] - r["pKa"]) for r in paired]
        print(model, len(errors), "MAE", round(statistics.mean(errors), 4),
              "within 1", sum(e <= 1 + 1e-10 for e in errors), "above 2", sum(e > 2 + 1e-10 for e in errors))
    print("Group              n  MAE old -> new  median RMSE   within 1     >2")
    mae, within = report("All", rows)
    for field in ["type", "family", "confidence"]:
        for label in sorted({r[field] for r in rows}):
            report(label, [r for r in rows if r[field] == label])
    print("Worst absolute errors", [(r["id"], r["absolute_error"]) for r in
                                    sorted(rows, key=lambda r: -(r["absolute_error"] or 0))[:5]])
    print(f"Within one unit including unsupported cases: {within}/{len(rows)} ({100*within/len(rows):.1f}%)")
    extra_mae, extra_within = report("Extension", extra)
    print("Extension ChemAxon 2019 MAE", round(statistics.mean(abs(r["chemaxon2019"]-r["pKa"]) for r in extra), 4))
    report("Combined", paired + extra)
    for name in sorted({r["family"] for r in paired + extra}):
        report("Both " + name, [r for r in paired + extra if r["family"] == name])
    for label, subset in [("extension", extra)] + [(b, [r for r in paired + extra if r["confidence"] == b])
                                                    for b in ("high", "medium", "low", "unrated")]:
        errors = [r["absolute_error"] for r in subset]
        print(label, len(subset), "MAE", round(statistics.mean(errors), 4), "within 1", sum(e <= 1 for e in errors))
    # Include abstentions in the within-one denominator. A new missed prediction
    # must not silently improve the error score by shrinking the test set.
    assert sum(r["estimate"] is not None for r in rows) >= 256
    assert mae <= 0.45 and within >= 225, (mae, within)
    assert extra_mae <= 0.60 and extra_within >= 78, (extra_mae, extra_within)
    assert all((r["model"] == "ridge") == (r["confidence"] != "unrated") for r in paired + extra)


if __name__ == "__main__":
    main()
