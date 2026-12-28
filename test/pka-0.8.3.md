# Chemica 0.8.3 · Experimental pKa validation

The library contains **317 compounds**. It keeps the original 44 entries and adds 273 named aqueous measurements. The browser first looks for the complete parent graph. If it finds no reference, it estimates pKa using a functional-group rule and, where supported, a fitted correction.

## How accurate are the estimates?

**225 of 257 reserved compounds** had estimates within one pKa unit, including one unsupported compound in the denominator. Among the 256 structures with estimates from both versions, 186 improved, 20 were unchanged in absolute error and 50 got worse. The median absolute error fell from 0.94 to 0.29 and the root mean square error from 1.735 to 0.741.

The table compares the same molecules in both versions. MAE means mean absolute error in pKa units. Acid and base rows partition the total. The five family rows give a second breakdown.

| Set | Paired n | MAE 0.8.2 | MAE 0.8.3 | Median absolute error 0.8.3 | Within 1 | Error above 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| All | 256 | 1.284 | 0.470 | 0.290 | 225 | 7 |
| Acid | 113 | 1.168 | 0.352 | 0.190 | 106 | 2 |
| Base | 143 | 1.375 | 0.563 | 0.400 | 119 | 5 |
| Aliphatic and aromatic amines | 104 | 1.420 | 0.497 | 0.355 | 92 | 4 |
| Carboxylic acids | 55 | 0.887 | 0.199 | 0.160 | 55 | 0 |
| Phenols | 54 | 1.428 | 0.420 | 0.270 | 49 | 1 |
| Pyridine family | 39 | 1.254 | 0.741 | 0.500 | 27 | 1 |
| Thiols | 4 | 1.537 | 1.537 | 1.045 | 2 | 1 |

**A change after evaluation.** The first run returned 257 estimates, with MAE 1.316 for 0.8.2 and 0.505 for the new model. Both gave thiocyanic acid (`N#CS`, ID 14743) an ordinary thiol value of 10.4 against a measured 0.85. The released code identifies that chemistry as unsupported. The row stays in the fixture and CSV. The correction coefficients did not change after this run. Counts within one unit remain 138 and 225 out of 257 respectively. Because the failed case informed a scope change, use a fresh external set for a future blind evaluation.

## Large errors that remain

| Source ID | Structure or name | Experimental | 0.8.3 | Absolute error |
| --- | --- | ---: | ---: | ---: |
| 14150 | 2,3,5,6-Tetrafluorobenzenethiol | 2.75 | 6.6 | 3.85 |
| 14266 | Methyl salicylate | 10.30 | 6.7 | 3.60 |
| 13913 | 3-Bromoquinoline | −0.44 | 2.7 | 3.14 |
| 12891 | 2-Aminobenzonitrile | 0.95 | 4.0 | 3.05 |
| 12423 | `Nc1ccc2cc([N+](=O)[O-])ccc2c1` | 2.90 | 5.1 | 2.20 |
| 14869 | `CCCN(CCC)c1ccc([N+](=O)[O-])cc1` | 1.06 | 3.1 | 2.04 |
| 17592 | `CCC1CN1` | 5.69 | 7.7 | 2.01 |

The compounds are small, single-site examples from the same publication as the training set. Related chemical scaffolds can occur in both partitions. The experiment does not establish accuracy for coupled ionization, salts, stereoisomers, large drug-like structures or new chemical families. Only four supported thiols were tested. Some records are apparent constants and some are thermodynamic constants. Solvent composition, temperature and measurement method are not modeled individually. The benchmark measures pKa. It does not measure the accuracy of predicted logD or validate populations experimentally.

## Sources and split

The source is [Mansouri et al., Journal of Cheminformatics (2019)](https://doi.org/10.1186/s13321-019-0384-1). [Supplement 1](https://doi.org/10.6084/m9.figshare.9877349.v1) contains the experimental DataWarrior measurements. [Supplement 3](https://doi.org/10.6084/m9.figshare.9877367.v1) supplies DSSTox names. The [data notice](../data/pka/NOTICE.txt) ships in `dist/NOTICE-pka.txt`.

1. Read the 6,118 Option 1 records from `Opt1_{acidic,basic}_{tr,tst}.csv`. Preserve the authors' training and test assignments. Use the supplied pKa column for acids and conjugate acids of bases. The numeric ID is the source column `Molecule name`. Preserve temperature, measurement type and technique when available.
2. Remove every repeated connectivity across the four files, as well as any match to an original Chemica reference. Use the first 14 InChIKey characters, which group stereoisomers. Require RDKit to reproduce the complete source key for the original SMILES.
3. Keep single-component structures with up to 20 heavy atoms at 20–25 °C. Exclude higher numbered dissociation steps and ambiguous stereochemistry. Apply [independent RDKit patterns](prepare-pka.py) for a single acid or base center compatible with the source label. Reject additional competing sites and formal charges except in aromatic nitro groups. The site filter does not use prediction errors.
4. Match names by full InChIKey using single-compound records marked Public Medium, Public High or DSSTox High. Remove an incorrect stereochemical prefix from the achiral 3-isopropylpyridine name at ID 13021. Of 693 training rows, [273 named entries](../src/pka-aqueous.json) extend the lookup table and [420 additional structures](pka-calibration.json) are available for calibration only.
5. Reserve [257 test rows](pka-holdout.json), including 114 acids and 143 bases. All 994 structures including the 44 original references have distinct connectivity keys. The test opens the built editor in Chromium, rejects any exact match and checks estimates with lookup disabled as well. The [0.8.2 baseline](pka-0.8.2.json) stores one browser prediction per source ID from commit `8be4154`.

## Estimator and browser checks

[JavaScript descriptors](../src/pka-features.js) count local substituents up to six bonds from the site. Five ridge regressions fit the residual between the functional-group estimate and the measured value. The fit uses 676 training records, comprising 141 carboxylic acids, 191 aliphatic amines, 147 aromatic amines, 117 phenols and 80 pyridine-like bases. Thirteen thiols and four saturated aliphatic acids stay on the group rules. A five-fold split by source ID modulo five selects the penalty from 0.1, 0.3, 1, 3 and 10 within training. The intercept penalty is 10. Corrections are bounded by each family's observed training residuals. Browser estimates round to 0.1 pKa. The release used regression for 251 reserved structures and group rules for five.

The [integration suite](ionization.py) checks 317 exact lookups, 44,697 charge distributions at 0.1 pH intervals, 300 neutral logP comparisons against RDKit and UI behaviors. Tests cover equivalent nitro drawings, charged diazines and triazoles, the two histidine imidazole tautomers, explicit hydrogen previews, pH rounding and grouping multiple forms by net charge. Reference matching and arithmetic consistency are tested separately from predictive accuracy.

## Reproduce

Use Node 24 and Python 3.13 with [the CI requirements](requirements-ci.txt). RDKit installs NumPy. The normal tests use the checked-in fixtures and need no source downloads.

```sh
npm ci
python3 -m pip install -r test/requirements-ci.txt
python3 -m playwright install chromium
npm run build
npm run test:ionization
npm run test:pka -- --csv predictions.csv
```

To verify the frozen comparison too, add `--baseline /path/to/0.8.2/dist` to the last command. The CSV gives signed error as estimate minus experiment. CI refits and checks the saved coefficients, requires at least 256 predictions and 220 within one unit, and limits the paired MAE to 0.50. These thresholds flag regressions on this set only.

To regenerate the data, run the following from the repository root. The preparation step checks the SHA-256 of both archives before writing the fixtures. Keep the raw archives outside the repository.

```sh
curl -fLsS https://ndownloader.figshare.com/files/17716862 -o ../data.zip
curl -fLsS https://ndownloader.figshare.com/files/17716880 -o ../names.zip
python3 test/prepare-pka.py ../data.zip ../names.zip
python3 test/build-pka-index.py
python3 test/fit-pka.py
npm run build
npm run test:ionization
npm run test:pka
```
