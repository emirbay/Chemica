"""Verify 5,000 distinct structures using the built Chemica editor and RDKit."""
import argparse
import hashlib
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from playwright.sync_api import sync_playwright
from rdkit import Chem, RDConfig, RDLogger
from server import serve

ROOT = Path(__file__).resolve().parents[1]
# The 52 valid SMILES cases from the earlier targeted review, in input order.
TARGETS = [
    'C/C=C/C',
    'C/C=C\\C',
    'CC=CC',
    'CC=NC',
    'C/C=N/O',
    'C/C=N\\O',
    'O=Nc1ccccc1',
    'O=C1NC(=O)C=C1',
    'c1cc[nH]c1',
    'c1[nH]cnc1',
    '[nH+]1ccccc1.[Cl-]',
    'C1=CC=[N+]([O-])C=C1',
    '[O-][N+](=O)c1ccccc1',
    'C[N+](C)(C)CC[O-]',
    '[Na+].[O-]C(=O)C.[Na+].[Cl-]',
    '[Na+].[Cl-]',
    '[NH4+].[Cl-]',
    'O.O',
    '[Li+].[Cl-]',
    '[Mg+2].[Cl-].[Cl-]',
    '[Cl-].[Ca+2].[Cl-]',
    'CN(C)C=O',
    'C[C@@H](O)C(=O)[O-].[Na+]',
    'N[C@@H](CC(=O)O)C(=O)O',
    '[2H]O[2H]',
    '[2H]C([2H])([2H])C(=O)O',
    '[13CH3][C@H](F)[13C@@H](O)Cl',
    'O=C([18OH])C',
    '[15NH3+]CC(=O)[O-]',
    '[3H]O[3H]',
    '[H-].[Na+]',
    '[O][O]',
    '[CH3]',
    '[OH]',
    'F[C@](Cl)(Br)I',
    'O=S(=O)(O)O',
    'C[S@@](=O)CC',
    '[C-]#[O+]',
    '[N-]=[N+]=N',
    'C[C@](O)(F)Cl',
    'F/C=C/C=C\\F',
    'C/C=C/C=C/C',
    'N#CC=C',
    'B(O)(O)O',
    '[B-](F)(F)(F)F.[Na+]',
    'C1CC[C@H]2CCCC[C@@H]2C1',
    'CC.CC',
    'C[C@@H](O)C(=O)O.C[C@H](O)C(=O)O',
    '[2H][C@H](O)C',
    'COc1ccccc1',
    'N[C@@H](C)C(=O)O',
    'O[C@H]1[C@@H](O)[C@@H](O)[C@H](O)[C@@H](CO)O1',
]
DATA = Path(RDConfig.RDDataDir)
SOURCES = [
    ("NCI", DATA / "NCI/first_5K.smi", 4500),
    ("FreeWilson", DATA.parent / "Contrib/FreeWilson/data/CHEMBL2321810.smi", 448),
]
ELEMENTS = {"H", "B", "C", "N", "O", "F", "Si", "P", "S", "Cl", "Br", "I"}


def canonical(mol):
    if mol is None:
        raise ValueError("RDKit could not read the exported structure")
    return Chem.MolToSmiles(mol, canonical=True, isomericSmiles=True)


def references():
    """Filter only on the reference side. Never select by Chemica's answer."""
    seen = set()
    rows = []
    for i, text in enumerate(TARGETS, 1):
        key = canonical(Chem.MolFromSmiles(text))
        if key in seen:
            raise ValueError(f"Duplicate target {i}")
        seen.add(key)
        rows.append((f"target-{i:02}", text, key))

    for label, path, needed in SOURCES:
        count = 0
        for line in path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            text, source_id, *_ = line.split()
            mol = Chem.MolFromSmiles(text)
            if mol is None or not 1 <= mol.GetNumHeavyAtoms() <= 60:
                continue
            if any(atom.GetSymbol() not in ELEMENTS for atom in mol.GetAtoms()):
                continue
            key = canonical(mol)
            if key in seen:
                continue
            rows.append((f"{label}-{source_id}", text, key))
            seen.add(key)
            count += 1
            if count == needed:
                break
        if count != needed:
            raise ValueError(f"Expected {needed} {label} molecules, found {count}")
    if len(rows) != 5000 or len({r[0] for r in rows}) != 5000:
        raise ValueError("Reference list must contain 5000 different molecules and IDs")
    return rows


# Start each import with a blank drawing. Failures cannot inherit the preceding result.
TEST = """async text => {
    const run = async () => {
        await window.sketcher.clear();
        await window.sketcher.importStructure('smiles', text);
        const smi = await window.sketcher.exportStructure('smiles');
        const mol = await window.sketcher.exportStructure('mol:V3');
        return [smi, mol];
    };
    let timer;
    try {
        return await Promise.race([run(), new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('editor timed out')), 30000);
        })]);
    } finally {
        clearTimeout(timer);
    }
}"""


def check_batch(url, rows, worker):
    failed = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto(url)
        page.evaluate("async () => {window.sketcher = await MarvinJSUtil.getEditor('#sketch')}")
        for i, (label, text, expected) in enumerate(rows, 1):
            try:
                smi, mol = page.evaluate(TEST, text)
                if "V3000" not in mol:
                    raise ValueError("expected a MOL V3000 block")
                output = (canonical(Chem.MolFromSmiles(smi)), canonical(Chem.MolFromMolBlock(mol)))
                if output != (expected, expected):
                    raise ValueError(f"SMILES result {output[0]}, MOL V3000 result {output[1]}")
            except Exception as exc:
                failed += 1
                print(f"FAIL {label} input={text} expected={expected} | {str(exc)[:380]}", flush=True)
                if "timed out" in str(exc) or page.is_closed():
                    raise
            if i % 250 == 0 or i == len(rows):
                print(f"Batch {worker} checked {i}/{len(rows)}, {failed} failures", flush=True)
        browser.close()
        if errors:
            raise RuntimeError(f"Unexpected page error in batch {worker}: {errors[0]}")
    return failed


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workers", type=int, choices=range(1, 5), default=1)
    parser.add_argument("--quick", action="store_true", help="Only the 52 targeted cases")
    parser.add_argument("--list", action="store_true", help="Write SMILES and source IDs to stdout and exit")
    args = parser.parse_args()
    RDLogger.DisableLog("rdApp.*")
    rows = references()
    manifest = "".join(f"{text}\t{label}\t{key}\n" for label, text, key in rows)
    digest = hashlib.sha256(manifest.encode()).hexdigest()
    print(f"{len(rows)} unique structures | manifest {digest}", file=sys.stderr)
    if digest != "a48658ecf6c95055b8b0351d608c1362a7166147882379bfb56648bf43765eb8":
        raise ValueError("Reference set changed. Check test/requirements-ci.txt and review the input changes.")
    if args.quick:
        rows = rows[:len(TARGETS)]
    if args.list:
        for label, text, _ in rows:
            print(text, label, sep="\t")
        return 0
    httpd = serve(0, str(ROOT))
    url = f"http://127.0.0.1:{httpd.server_port}/test/host.html"
    try:
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            jobs = [pool.submit(check_batch, url, rows[i::args.workers], i + 1)
                    for i in range(args.workers)]
            failed = sum(job.result() for job in jobs)
    finally:
        httpd.shutdown()
        httpd.server_close()
    print(f"{len(rows) - failed}/{len(rows)} matched in both export formats")
    return int(failed != 0)


if __name__ == "__main__":
    sys.exit(main())
