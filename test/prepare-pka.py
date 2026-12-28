"""Curate the published Option 1 split. See test/pka-0.8.4.md for sources."""
import csv
import hashlib
import io
import json
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter
from pathlib import Path

from rdkit import Chem, RDLogger

ROOT = Path(__file__).resolve().parents[1]
DATA = "4ce033c4d7e3d07e7090bd3db007b406161435edfd1cf262b95fe3e19f78bb67"
NAMES = "39bf44044d9c84d23a58c450c8ac727af94f00fb9be49e07153f767096ce3f53"


def source(path, digest):
    data = Path(path).read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected source version for {path}")
    return zipfile.ZipFile(io.BytesIO(data))


def substance_names(archive):
    # Supplement 3. Match the substance by full InChIKey, never by row order.
    names = {}
    for file in sorted(archive.namelist()):
        with zipfile.ZipFile(io.BytesIO(archive.read(file))) as book:
            strings = ["".join(s.itertext()) for s in ET.fromstring(book.read("xl/sharedStrings.xml"))]
            sheet = ET.fromstring(book.read("xl/worksheets/sheet1.xml")).find("{*}sheetData")
            for row in sheet[1:]:
                fields = {re.sub(r"\d", "", cell.get("r")): strings[int(cell.findtext("{*}v"))]
                          for cell in row if cell.get("t") == "s"}
                if fields.get("E") in ("Public_High", "Public_Medium", "DSSTox_High") and fields.get("H") == "Single Compound":
                    names[fields["L"]] = fields["F"]
    # The source inserts an (S) prefix on an achiral isopropyl substituent.
    names["PUACTIIESPYWSI-UHFFFAOYSA-N"] = "3-Isopropylpyridine"
    return names


# Select simple, single-site families independently of the JS predictor.
GROUPS = {
    "Carboxylic acid": "[OX2H1]C(=O)[#6]",
    "Phenol": "[OX2H1]c1ccccc1",
    "Thiol": "[SX2H1][C,c;!$(C=*)]",
    "Pyridine": "[nX2]1ccccc1",
    "Amine": "[NX3;+0;!$(N~[!#6]);!$(N-[C]=*);!$(N-[C]#*)]",
}
PATTERNS = {label: Chem.MolFromSmarts(pattern) for label, pattern in GROUPS.items()}
NITRO = Chem.MolFromSmarts("c-[N+](=O)[O-]")
CYANO = Chem.MolFromSmarts("[C]#[N]")


# Expansion applies only to training data. Preserve the original test population.
DIKETONE = Chem.MolFromSmarts("[CX3](=O)[CH2,CH][CX3](=O)")
SULFONAMIDE = Chem.MolFromSmarts("[NH2,NH]S(=O)(=O)[#6]")
ALCOHOL = Chem.MolFromSmarts("[OH][CX4]")
AMIDE = Chem.MolFromSmarts("[N;X3;!$(N~[!#6]);!$(N(C=O)C=O)]-[CX3](=O)[#6]")


def family(mol, expanded=False):
    groups = {(label, hit[0]) for label, pattern in PATTERNS.items()
              for hit in mol.GetSubstructMatches(pattern)}
    if expanded:
        groups.update(("Sulfonamide", hit[0]) for hit in mol.GetSubstructMatches(SULFONAMIDE))
    if len(groups) != 1:
        return
    label, center = groups.pop()
    exempt = {index for pattern in (NITRO, CYANO) for hit in mol.GetSubstructMatches(pattern)
              for index in hit[1:]}
    if expanded:
        for pattern in (ALCOHOL, AMIDE):
            exempt.update(hit[0] for hit in mol.GetSubstructMatches(pattern))
    for a in mol.GetAtoms():
        if a.GetIdx() in exempt:
            continue
        if a.GetFormalCharge() or a.GetIsotope() or a.GetNumRadicalElectrons():
            return
        if a.GetSymbol() not in ("C", "O", "S", "N", "F", "Cl", "Br", "I"):
            return
        if a.GetIdx() != center and (a.GetSymbol() == "N" or
                                    (a.GetSymbol() in ("O", "S") and a.GetTotalNumHs())):
            return
    return label


def select(row, names, expanded=False):
    if not re.fullmatch(r"\d+(\.\d+)?", row["temp"]):
        return
    low, high = (15, 35) if expanded else (20, 25)
    if not low <= float(row["temp"]) <= high or re.search(r"[2-9]", row["type"]):
        return
    if "." in row["OriginalSmiles"]:
        return
    mol = Chem.MolFromSmiles(row["OriginalSmiles"])
    if mol is None or mol.GetNumAtoms() > (30 if expanded else 20):
        return
    key = Chem.MolToInchiKey(mol)
    if key != row["InChI Key_QSARr"]:
        return
    # Exclude geometric and diastereomeric ambiguity in a stereo-blind lookup.
    stereo = Chem.FindPotentialStereo(mol)
    if len(stereo) > 1 or any(s.type != Chem.StereoType.Atom_Tetrahedral for s in stereo):
        return
    if expanded and mol.HasSubstructMatch(DIKETONE):
        return  # a competing acidic carbon could explain the measurement
    group = family(mol, expanded)
    kind = {"basic": "base", "acidic": "acid"}[row["basicOrAcidic"]]
    if not group or (kind == "base") != (group in ("Amine", "Pyridine")):
        return
    return dict(id=int(row["Molecule name"]), name=names.get(key, ""), smiles=Chem.MolToSmiles(mol),
                type=kind, family=group, pKa=float(row["pKa"]), temperature=float(row["temp"]),
                measurement=row["type"], technique=row["method"])


def write_rows(path, rows):
    rows.sort(key=lambda r: r["id"])
    path.write_text("[\n" + ",\n".join("  " + json.dumps(r, ensure_ascii=False, separators=(",", ":"))
                                     for r in rows) + "\n]\n", encoding="utf-8")
    print(path.name, len(rows), Counter(r["family"] for r in rows))


def main():
    RDLogger.DisableLog("rdApp.warning")
    data = source(sys.argv[1], DATA)
    names = substance_names(source(sys.argv[2], NAMES))
    js = "import { legacy } from './src/pka-data.js'; console.log(JSON.stringify(legacy))"
    old = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
    reserved = {Chem.MolToInchiKey(Chem.MolFromSmiles(r["smiles"]))[:14] for r in old}
    counts = Counter()
    pool = []
    for split in ("tr", "tst"):
        for kind in ("acidic", "basic"):
            with data.open(f"Opt1_{kind}_{split}.csv") as f:
                for raw in csv.DictReader(io.TextIOWrapper(f, encoding="latin1")):
                    key = raw["InChI Key_QSARr"][:14]
                    counts[key] += 1
                    pool.append((split, key, raw))
    training, test, extension = [], [], []
    for split, key, raw in pool:
        if key in reserved or counts[key] != 1:
            continue
        if split == "tst":
            row = select(raw, names)
            if row:
                test.append(row)
            else:
                extra = select(raw, names, expanded=True)
                if extra:
                    extension.append(extra)
            continue
        row = select(raw, names, expanded=True)
        if row:
            if not row["name"]:
                row["name"] = f'{row["family"]} · DW {row["id"]}'
            training.append(row)
    assert len(set(r["name"].casefold() for r in training)) == len(training)
    write_rows(ROOT / "src/pka-aqueous.json", training)
    write_rows(ROOT / "test/pka-holdout.json", test)
    write_rows(ROOT / "test/pka-extension.json", extension)


if __name__ == "__main__":
    main()
