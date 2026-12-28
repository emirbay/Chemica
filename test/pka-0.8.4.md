# Chemica 0.8.4 · Ionization and pKa

The existing panel now shows confidence for supported estimates, recognizes **1,030 reference compounds** and warns when the neutral-only logD approximation is particularly unreliable. Everything runs in the browser. For the public fields and examples, see [IONIZATION.md](../IONIZATION.md).

## Experimental pKa benchmark

The original [257 structures](pka-holdout.json) are unchanged from [0.8.3](pka-0.8.3.md). Thiocyanic acid remains explicitly unsupported. The [extension](pka-extension.json) contains 95 additional test compounds selected using broader structural and temperature criteria. No test structure is in the lookup library or coefficient fit. The tests check the connectivity keys and require agreement between ordinary analysis and forced estimation.

| Panel | Estimates | MAE 0.8.3 | MAE 0.8.4 | Median absolute error 0.8.4 | Within 1 | Above 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 256 of 257 | 0.470 | 0.426 | 0.240 | 228 | 6 |
| Extension | 95 of 95 | 1.031 | 0.516 | 0.300 | 81 | 4 |
| Combined | 351 of 352 | 0.622 | 0.450 | 0.250 | 309 | 10 |

MAE is mean absolute error in pKa units. Error statistics use only the paired estimates. With the unsupported compound counted as a miss, 309 of 352 are within one unit. Both panels come from the same publication and were checked during development. Related scaffolds can occur across splits. Treat these as regression benchmarks. Reserve a fresh, independently collected set for a blind assessment.

| Family, both panels | Count | MAE 0.8.3 | MAE 0.8.4 | Within 1 |
| --- | ---: | ---: | ---: | ---: |
| Aliphatic and aromatic amines | 159 | 0.757 | 0.466 | 142 |
| Carboxylic acids | 64 | 0.227 | 0.203 | 64 |
| Phenols | 61 | 0.451 | 0.419 | 53 |
| Pyridines | 49 | 0.701 | 0.568 | 41 |
| Sulfonamides | 14 | 1.094 | 1.094 | 6 |
| Thiols | 4 | 1.537 | 0.603 | 3 |

The original amine panel changed little (0.497 to 0.493). The larger improvement comes from the extension. The thiol sample remains too small for a broad claim. Sulfonamides use the group rules. Their largest error was 4.4 at ID 14696. Four estimates with High confidence missed by over two units, including methyl salicylate (7.3 predicted, 10.3 measured).

### Historical ChemAxon comparison

The [frozen comparison](pka-chemaxon-2019.json) comes from [Mansouri et al., Supplement 4](https://doi.org/10.6084/m9.figshare.9877376.v1). The importer matches the acidic or basic sheet, full InChIKey, source ID and experimental pKa. On the original 256 paired compounds, Chemica averaged **0.426** absolute error against **0.440** for the published predictions. ChemAxon had **235** within one unit against **228** for Chemica, and five errors above two against six. These metrics favor different tools. There was no live comparison to current Marvin JS or a current ChemAxon calculator.

On the extension the published column averages 1.172 absolute error. Several values are extreme, particularly entries with amide groups such as ID 10419. A matched parent structure does not establish equivalent site or tautomer selection by the two tools. Report the extension separately and avoid a global ranking.

## Chemistry and confidence

The [975 single-site records](../src/pka-aqueous.json) come from the Option 1 training files of [Mansouri et al. (2019)](https://doi.org/10.1186/s13321-019-0384-1). They include the original 273 named references, all 420 former calibration-only structures and 282 additional records. Of these 975 entries, 350 have a checked DSSTox name and 625 use a family plus DW identifier. The citation, measured pKa, temperature, original source ID and SMILES remain available.

The [preparation script](prepare-pka.py) preserves the old test filter and excludes repeated connectivity keys across all four source files. It checks the full structure key, acid/base label, one compatible group and stereo ambiguity. The expanded filter accepts 15–35 °C and up to 30 heavy atoms, includes sulfonamides and allows additional alcohol and simple amide groups. It excludes competing 1,3-dicarbonyl centers. Conditions and measurement techniques vary. Sources and reuse information are in the [data notice](../data/pka/NOTICE.txt).

Eleven new polyprotic compounds bring the individually curated entries to 55. Values come from [Gdańsk University of Technology](https://chem.pg.edu.pl/documents/175289/4237217/8Materialy%20pomocnicze%20do%20wykladow_Polyprotic%20acids%20and%20bases.pdf#page=1), [organic dissociation constants](https://www.elch.chem.msu.ru/rus/fnm/tables.pdf) and [the published diamine constants on page 480](https://www.jstage.jst.go.jp/article/yakushi1947/99/5/99_5_476/_pdf#page=5). The model normalizes charge-separated phosphoryl drawings on a copy. Estimated losses on one phosphorus center follow their sequence even in a molecule with other ionizing sites. Different estimated centers are still independent. Reference steps describe charge populations. Individual site assignments remain representative.

[Six regressions](fit-pka.py) fit residuals from the group rules on 917 single-site training structures. The other 58 entries use the original group estimates when lookup is disabled. The descriptors include bond distances, local chemical environments and shared counts for electron-withdrawing groups. Five-fold validation within the training data chooses the ridge penalty. For series with at least 40 examples, eight iteratively reweighted fits apply a Huber threshold of 0.5 units. The 19 thiols retain ordinary ridge. Test data never enter the fit.

### Reading confidence

For each descriptor used by a query, count training structures in that family with at least the same number of occurrences. The least frequent feature determines the band. High requires at least eight examples, Medium two to seven and Low zero or one. A bare parent with no counted substituents uses the family support. These counts concern individual features, not an exact match to the complete molecule.

An outer five-fold split recomputes the penalty, coefficients, correction limits and support without each validation fold. The panel displays the frequency of estimates within one pKa unit in these calibration folds. The last column independently checks the bands on the two reserved panels.

| Confidence | Calibration within 1 | Reserved within 1 |
| --- | ---: | ---: |
| High | 381/409 (93.2%) | 151/165 (91.5%) |
| Medium | 287/331 (86.7%) | 83/93 (89.2%) |
| Low | 140/177 (79.1%) | 63/73 (86.3%) |
| Group rule, unrated | — | 12/20 (60.0%) |

Medium and Low have similar observed rates. Individual errors can be large even at High. A reference has a citation instead of a rating. Multi-site and other group rules are uncalibrated.

## Measured logD

[Esteban Bertsch, Sebastian Suñer, Silvana Pinheiro and William J. Zamora](https://doi.org/10.5281/zenodo.13208946) compiled experimental octanol/water measurements ([ChemPhysChem paper](https://doi.org/10.1002/cphc.202300548)). The [fixture](logd-shake-flask.json) selects every row labeled Shake flask and retains its source row, citation number, name, SMILES, pH and measured logD. The data are adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This is an end-to-end check using default lookup. No logD observations were fitted. A compound can have several measured pH values.

The browser returned 173 of 231 points across 44 of 53 input SMILES. The 58 unavailable points consist of 44 ampholyte cases, seven without a supported site and seven involving an unsupported ring system. For the 173 predictions, mean absolute error was **1.395 log units** and median absolute error was 0.571. Weighting each input SMILES equally gives 1.416. Only 116 of 173 were within one unit.

| Neutral fraction | Points | MAE | Above 2 |
| --- | ---: | ---: | ---: |
| Below 1%, warning shown | 76 | 2.493 | 25 |
| At least 1% | 97 | 0.535 | 1 |

The 1% rule was introduced after reviewing extreme errors. It identifies risk on this set and needs external validation. Charged forms may partition into octanol even when the calculated uncharged fraction is tiny. The neutral-only formula can then give extreme underestimates. Oxalic acid at pH 12.7 missed by about 18.4 log units. The panel keeps the numerical result visible with a warning.

## Reproduce

From the repository root, use Node 24 and Python 3.13. The following commands install the [CI dependencies](requirements-ci.txt) and Playwright Chromium, rebuild `dist/` and run against the local fixtures. The two CSV reports go to a new temporary directory.

```sh
npm ci --ignore-scripts --no-audit --no-fund
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r test/requirements-ci.txt
python3 -m playwright install chromium
npm run build
results=$(mktemp -d)
echo "$results"
npm run test:ionization
npm run test:pka -- --csv "$results/predictions.csv"
npm run test:logd -- --csv "$results/logd-results.csv"
```

- **pKa.** Group `predictions.csv` by `panel`. The `pKa` column is measured, `baseline` comes from 0.8.3, `chemaxon2019` is the published comparator and `estimate` is Chemica 0.8.4. Signed `error` is the estimate minus the measurement. Include rows with blank estimates in the coverage denominator. Add `--baseline /path/to/0.8.3/dist` to the pKa command to verify the [saved predictions](pka-0.8.3.json) against the archived editor.
- **logD.** Each row of `logd-results.csv` represents one measurement at a specified pH. Filter to numerical `predicted` values before comparing groups by `warned`. Unavailable results also have `warned=False`. Use `status` and `reason` to explain missing predictions.

### Automated checks

The [push workflow](../.github/workflows/chemica-ci.yml) runs the three suites above. The ionization tests check all 1,030 reference lookups, 145,230 pH points, 1,013 RDKit logP comparisons, forms, plots, charged inputs, confidence and the mobile layout. The [pKa benchmark](pka-benchmark.py) also checks the saved fit through the npm script, disjoint structures and lookup bypass.

| Benchmark | Regression limits |
| --- | --- |
| Original pKa | At least 256 estimates, MAE ≤ 0.45 and at least 225 within one unit |
| Additional pKa | MAE ≤ 0.60 and at least 78 within one unit |
| [Shake-flask logD](logd-benchmark.py) | At least 173 predictions across at least 44 input SMILES, MAE < 1.55 and at least one warning |

These limits detect regressions in the test sets. They do not bound the error for a new molecule.

### Regenerate the fixtures

This optional step rewrites the generated data in the working tree. Run it from the repository root with the environment above active. The scripts verify the SHA-256 digest of each download. Rebuild and rerun the checks after regeneration.

```sh
sources=$(mktemp -d)
curl -fLsS https://ndownloader.figshare.com/files/17716862 -o "$sources/data.zip"
curl -fLsS https://ndownloader.figshare.com/files/17716880 -o "$sources/names.zip"
curl -fLsS https://ndownloader.figshare.com/files/17716889 -o "$sources/comparison-2019.zip"
curl -fLsS https://zenodo.org/records/13208946/files/LOGD_DATABASE_AUG24.csv -o "$sources/logd.csv"
python3 test/prepare-pka.py "$sources/data.zip" "$sources/names.zip"
python3 test/build-pka-index.py
python3 test/fit-pka.py
python3 test/prepare-ion-benchmarks.py "$sources/comparison-2019.zip" "$sources/logd.csv"
```
