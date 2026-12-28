# Chemica structure tests

The workflow in `.github/workflows/chemica-ci.yml` runs on pushes to any branch or tag that includes it. It also supports a manual run from GitHub Actions once the workflow is on the default branch. It only needs read access to the repository. See [GitHub workflow triggers](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow) and [Playwright on CI](https://playwright.dev/python/docs/ci).

## What runs

1. Verify that the package and lockfile agree, install dependencies, and rebuild Chemica.
2. Check the NMR browser panel, [assigned spectra and ions](nmr-0.8.2.md), ionization calculations and [pKa and logD prediction errors](pka-0.8.4.md). Then run the editor browser tests with `npm test`.
3. Run the simulated APEX tests. These do not connect to an Oracle instance.
4. Run `test/reference_molecules.py` in three headless Chromium processes. Each handles a different portion of the reference set. A failure in one test step does not hide results from subsequent tests when the build succeeded.

## Where the molecules come from

The Python script builds exactly 5,000 references from the following inputs.

| Count | Source |
| ---: | --- |
| 52 | Targeted cases in the script, including E/Z isomers, unspecified geometry, isotopes, aromatic nitrogen, salts, radicals and charged fragments |
| 4,500 | [NCI sample in RDKit](https://github.com/rdkit/rdkit/blob/master/Data/NCI/first_5K.smi), in file order |
| 448 | ChEMBL assay CHEMBL2321810, from the RDKit FreeWilson example at `Contrib/FreeWilson/data/CHEMBL2321810.smi` |

The last two files are part of the pinned [RDKit package](https://pypi.org/project/rdkit/2025.9.6/). The runner reads them locally. No network requests for individual structures are needed.

RDKit parses the source data, selects records with 1 to 60 heavy atoms and the elements listed in the script, and removes duplicates across all sources using canonical isomeric SMILES. The 52 targeted cases are included directly. The script checks the size, uniqueness, IDs and a fixed checksum of the ordered list. If the reference inputs change, inspect the difference before updating the checksum. A failed Chemica conversion never removes a molecule from the list.

For each input, the test clears the drawing and imports SMILES through Chemica’s browser API. It exports SMILES and MOL V3000, then reads both with RDKit. Both must give the same canonical isomeric SMILES as the input. This tests the molecular graph, including stereochemistry as perceived by RDKit. It does not certify every chemical representation, drawing layout, property calculation, 3D coordinate set or reaction. Keep dedicated fixtures for cases such as multicentre boron clusters, mapped reactions and SDF metadata.

## Run locally

Use the repository root, Node 24.20 or later in the 24 series and Python 3.13. Use a clean checkout if you want to preserve any local build products. The build regenerates `dist/`.

```sh
python3.13 -m venv ../chemica-ci-venv
source ../chemica-ci-venv/bin/activate
python -m pip install -r test/requirements-ci.txt
python -m playwright install chromium
npm run test:lock
npm ci --ignore-scripts --no-audit --no-fund
npm run build
python test/reference_molecules.py --quick
python test/reference_molecules.py --workers 3
```

Omit `--workers 3` on a low-memory machine. Use `python test/reference_molecules.py --list > ../chemica-5000.smi` to save a tab-separated SMILES and ID list outside the repository. The existing editor test uses Control+V on Linux. On macOS, its clipboard steps may need the Command key. The 5,000-molecule test does not use the clipboard.

## Investigate failures

The Actions log shows the input ID, source SMILES, expected canonical structure and observed difference. For example, if an E double bond loses its geometry, the log may show `expected=C/C=C/C` and `SMILES result CC=CC`. Open the original SMILES in Chemica and compare both exports. Add a focused regression test once the cause is understood. If the lockfile check fails, review and commit the matching `package.json` and `package-lock.json` together.
