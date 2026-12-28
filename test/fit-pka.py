"""Fit substituent corrections using only Option 1 training records."""
import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from rdkit import Chem

ROOT = Path(__file__).resolve().parents[1]


def graph(row):
    mol = Chem.MolFromSmiles(row["smiles"])
    Chem.Kekulize(mol, clearAromaticFlags=True)
    return dict(id=row["id"], type=row["type"],
                atoms=[[a.GetSymbol(), a.GetFormalCharge(), a.GetTotalNumHs()] for a in mol.GetAtoms()],
                bonds=[[b.GetBeginAtomIdx(), b.GetEndAtomIdx(), int(b.GetBondTypeAsDouble())]
                       for b in mol.GetBonds()])


def fit(x, y, penalty):
    # Shrink the intercept towards the existing group prior for bare parents.
    regularizer = np.diag([10] + [penalty] * (x.shape[1] - 1))
    beta = np.linalg.solve(x.T @ x + regularizer, x.T @ y)
    # Huber loss limits the effect of extreme residuals. Keep ordinary
    # ridge for the small thiol series where down-weighting loses support.
    if len(y) >= 40:
        for _ in range(8):
            weight = np.minimum(1, 0.5 / np.maximum(1e-8, abs(x @ beta - y)))
            weighted = x.T * weight
            beta = np.linalg.solve(weighted @ x + regularizer, weighted @ y)
    return beta


def tune(x, y, fold):
    def error(penalty):
        pred = np.empty_like(y)
        for n in np.unique(fold):
            train = fold != n
            pred[~train] = x[~train] @ fit(x[train], y[train], penalty)
        return np.abs(pred - y).mean()

    return min([0.1, 0.3, 1, 3, 10], key=error)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify the saved fit without writing it")
    args = parser.parse_args()
    rows = json.loads((ROOT / "src/pka-aqueous.json").read_text())
    model = {}
    bins = {"high": [], "medium": [], "low": []}
    samples = json.loads(subprocess.check_output(["node", "test/pka-features.mjs"], cwd=ROOT,
                                                input=json.dumps(list(map(graph, rows))).encode()))
    for sample, row in zip(samples, rows, strict=True):
        assert row["id"] == sample["id"]
        sample["target"] = row["pKa"] - sample["prior"]
        if "family" not in sample:
            assert row["family"] in ("Sulfonamide", "Carboxylic acid"), row["id"]
    for family in sorted({r["family"] for r in samples if "family" in r}):
        group = [r for r in samples if r.get("family") == family]
        keys = sorted(set().union(*(r["features"] for r in group)))
        x = np.array([[1] + [r["features"].get(k, 0) for k in keys] for r in group], dtype=float)
        y = np.array([r["target"] for r in group])
        fold = np.array([r["id"] % 5 for r in group])

        # Each calibration fold stays out of penalty selection, feature
        # frequencies, clipping bounds and coefficient fitting.
        errors = []
        for n in range(5):
            train = fold != n
            subset, targets = x[train], y[train]
            beta = fit(subset, targets, tune(subset, targets, fold[train]))
            for i in np.flatnonzero(~train):
                support = int(np.min(np.sum(subset >= x[i], axis=0)))
                band = "high" if support >= 8 else "medium" if support >= 2 else "low"
                estimate = group[i]["prior"] + np.clip(x[i] @ beta, min(targets), max(targets))
                rounded = np.floor(10 * estimate + 0.5) / 10
                err = abs(rounded - group[i]["prior"] - y[i])
                errors.append(err)
                bins[band].append(err)

        penalty = tune(x, y, fold)
        beta = fit(x, y, penalty)
        support = {key: [int(sum(x[:, j] >= k)) for k in range(1, int(x[:, j].max()) + 1)]
                   for j, key in enumerate(keys, 1)}
        model[family] = dict(support=support, min=round(min(y), 6), max=round(max(y), 6),
                             **dict(zip(["intercept"] + keys, np.round(beta, 6).tolist())))
        print(f"{family:10} {len(group):3}  penalty {penalty:4}  5-fold MAE {abs(y).mean():.3f} -> {np.mean(errors):.3f}")
    model["calibration"] = {}
    for name, errors in bins.items():
        total = len(errors)
        within = int(sum(e <= 1 + 1e-9 for e in errors))
        model["calibration"][name] = dict(total=total, withinOne=within)
        print(f"{name} {within}/{total} ({within/total:.1%}) within 1, MAE {np.mean(errors):.3f}")
    path = ROOT / "src/pka-fit.json"
    if args.check:
        saved = json.loads(path.read_text())
        assert model.keys() == saved.keys()
        for family, weights in model.items():
            assert weights.keys() == saved[family].keys()
            for name, value in weights.items():
                expected = saved[family][name]
                if isinstance(value, dict):
                    assert value == expected, (family, name)
                else:
                    assert abs(value - expected) < 1.1e-6, (family, name)
        print("Training rows reproduce the saved coefficients")
    else:
        path.write_text(json.dumps(model, indent=2) + "\n")


if __name__ == "__main__":
    main()
