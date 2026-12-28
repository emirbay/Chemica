"""Prepare historical pKa comparisons and independent shake-flask logD measurements."""
import csv
import hashlib
import io
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
import zipfile

from rdkit import Chem

ROOT = Path(__file__).resolve().parent


def verified(filename, digest):
    data = Path(filename).read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Wrong source version for {filename}")
    return data


def historical(filename):
    source = verified(filename, "b92823a7c3a8346bd2a33d0d80ca94678bbcaa9c701dbb618e74fcb94d258b38")
    with zipfile.ZipFile(io.BytesIO(source)) as z:
        book = zipfile.ZipFile(io.BytesIO(z.read("Chemax_pka_data.xlsx")))
    index = {}
    for number, kind in enumerate(("acid", "base"), 1):
        sheet = ET.fromstring(book.read(f"xl/worksheets/sheet{number}.xml"))
        for row in sheet.find("{*}sheetData")[1:]:
            fields = {c.get("r")[0]: "".join(c.itertext()) for c in row}
            if fields.get("I"):
                index[kind, fields["D"], fields["G"]] = float(fields["F"]), float(fields["I"])
    values = {}
    samples = json.loads((ROOT / "pka-holdout.json").read_text())
    samples.extend(json.loads((ROOT / "pka-extension.json").read_text()))
    for x in samples:
        key = Chem.MolToInchiKey(Chem.MolFromSmiles(x["smiles"]))
        measured, predicted = index[x["type"], key, str(x["id"])]
        assert abs(measured - x["pKa"]) < 1e-6
        values[str(x["id"])] = predicted
    (ROOT / "pka-chemaxon-2019.json").write_text(json.dumps(values, indent=2) + "\n")


def distribution(filename):
    source = verified(filename, "59a59269a4c4fd525525bbe2b8026e6d61abad894fcb6ed1b581e98189c2d0b7")
    rows = []
    for line, r in enumerate(csv.DictReader(io.StringIO(source.decode("utf-8-sig"))), 2):
        if r["method logD"] != "Shake flask":
            continue
        assert Chem.MolFromSmiles(r["SMILES"]) and 0 <= float(r["pH"]) <= 14
        rows.append(dict(line=line, name=r["Name"], smiles=r["SMILES"], pH=float(r["pH"]),
                         measured=float(r["logD"]), source=r["ref logD"]))
    (ROOT / "logd-shake-flask.json").write_text("[\n" + ",\n".join(
        "  " + json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n")


if __name__ == "__main__":
    historical(sys.argv[1])
    distribution(sys.argv[2])
