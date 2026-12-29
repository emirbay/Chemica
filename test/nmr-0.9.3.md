# Chemica 0.9.3 · ¹³C NMR validation

On the same **5,000 withheld molecules**, ridge regression reduced mean absolute error (MAE) by **31.3%**, from 2.705 to 1.858 ppm. Both versions matched exactly the same groups. The largest gains came from partial HOSE matches at levels 2 and 3.

| Model | MAE (ppm) | Median (ppm) | 90th percentile (ppm) | Within 2 ppm | Above 10 ppm |
| --- | ---: | ---: | ---: | ---: | ---: |
| Plain HOSE | 2.833 | 1.20 | 7.30 | 62.44% | 2,395 |
| Refined HOSE through 0.9.2 | 2.705 | 1.15 | 7.00 | 63.46% | 2,160 |
| **HOSE + ridge in 0.9.3** | **1.858** | **1.00** | **4.59** | **69.75%** | **612** |

## What the numbers measure

The [frozen evaluation panel](nmr-5000.json.gz) contains 50,567 assigned carbon atoms in 43,131 groups. Both versions matched 50,495 atoms and 43,068 groups. Of 5,000 molecules, 4,941 had complete coverage, 56 had partial coverage and three had no prediction. All 63 unmatched groups count toward coverage only.

Each matched group contributes the mean absolute difference between its prediction and the experimental values assigned to its atoms. Atom numbers come directly from the SD file. The [benchmark](nmr-experimental.mjs) checks the exact assignments, baseline predictions and reference statistics against the [earlier run](nmr-0.8.2.md) using the digest of all 43,131 baseline rows. This allows shifts to change order without reassigning any peaks.

Giving each molecule equal weight instead gives MAE of **2.929 → 1.937 ppm**. Among the 4,997 molecules with predictions, 3,949 improved, 935 worsened and 113 were unchanged. The numbers in the other tables give each matched group equal weight.

### Results by match quality

| HOSE level | Groups | Earlier MAE (ppm) | New MAE (ppm) | Earlier errors above 10 ppm | New errors above 10 ppm |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2 | 3,289 | 8.873 | 3.945 | 1,009 | 233 |
| 3 | 12,315 | 3.836 | 2.545 | 852 | 254 |
| 4 | 11,677 | 2.094 | 1.720 | 244 | 70 |
| 5 | 15,787 | 0.989 | 0.989 | 55 | 55 |

| Confidence | Groups | Earlier MAE (ppm) | New MAE (ppm) | Within 2 ppm now | Above 10 ppm now |
| --- | ---: | ---: | ---: | ---: | ---: |
| High | 9,536 | 0.743 | 0.743 | 92.47% | 13 |
| Medium | 17,956 | 1.732 | 1.531 | 74.31% | 95 |
| Low | 15,576 | 5.027 | 2.916 | 50.57% | 504 |

[Confidence](../NMR.md#level-and-confidence), level, count and SD continue to describe HOSE support. Even a High assignment can have a large error.

### Results on the 25,241 adjusted groups

Of these groups, 15,997 improved, 9,209 worsened and 35 had unchanged absolute error. Their overall MAE fell from 3.866 to 2.420 ppm. The table below excludes all unadjusted groups. Family membership follows the first applicable rule, from top to bottom.

| Family | Carbon environment | Adjusted groups | Earlier MAE (ppm) | New MAE (ppm) |
| --- | --- | ---: | ---: | ---: |
| aromatic | Aromatic atom | 10,287 | 3.687 | 2.441 |
| carbonyl | Double bond to oxygen | 2,191 | 2.693 | 1.689 |
| unsaturated | Other π bonding | 3,398 | 6.990 | 3.997 |
| halogen | Directly bonded to F, Cl, Br or I | 525 | 3.649 | 2.273 |
| heteroatom | Directly bonded to O or N | 3,049 | 3.361 | 2.079 |
| aliphatic | Remaining saturated carbons | 5,791 | 3.078 | 1.929 |

The unsaturated family remains the most difficult. Its adjusted groups contributed 270 of the 612 errors above 10 ppm. Measurements and structures come from the same archive as training. Related molecules can occur across subsets. Conditions such as solvent and field strength are often missing. These numbers measure performance on a previously used, fixed database benchmark. Accuracy on a new laboratory collection is still unknown.

## Training and safeguards

1. The [record reader](../data/nmr-records.mjs) checks the nmrshiftdb2 SD snapshot, unique atom assignments, bond orders and eligible elements. It removes duplicates by connectivity block of the InChIKey and by the graph with stereochemistry removed. The 615 CDCl₃ calibration structures and the 5,000 evaluation structures are excluded from both fitting and reference lookup for these comparisons.
2. The evaluation fixture supplies aggregates from 14,451 reference structures. The [ridge data preparation](../data/carbon-prepare.mjs) removes every structure with any formal charge from this pool. The remaining 12,680 structures provide 128,590 assigned carbons. The [training manifest](carbon-training.json.gz) records connectivity keys and the model digest. The benchmark checks its integrity and rejects overlap. The production HOSE index can contain benchmark molecules. The accuracy test never loads it.
3. The [shared feature code](../src/carbon-ridge.js) counts local atom types, ring sizes, bonding, hydrogen counts, branches and neighbors up to five bonds away. It uses no coordinates or HOSE predictions. Identical feature vectors within a molecule contribute one median target. This yields 108,400 fitting rows. Each term must appear in at least three training structures within its family.
4. The [offline fitter](../data/carbon-fit.mjs) learns absolute shifts with six robust ridge regressions. Each uses an unpenalized intercept, an L2 penalty of 2 on coefficients, four weighting passes at a Huber threshold of 3 ppm and 30 coordinate sweeps per pass. The file stores 22,041 coefficients to six decimal places. A second fit reproduced the same compressed model and manifest.
5. The [worker](../src/nmr-worker.js) loads the 176,428-byte [model](../data/nmr/13c-ridge.json.gz) for uncharged carbon requests. It keeps HOSE alone for charged structures, whole-drawing matches, level 5, High ratings, absent central patterns, less than 75% feature coverage or estimates outside −50 to 300 ppm. An unmatched group stays unmatched. A failed model download returns HOSE results with a warning and permits a retry.

### Blending

We compared blends on the 615 calibration molecules before running the 5,000-structure test. For eligible groups, multiply the difference between the ridge estimate and HOSE median by the weight below. Limit that adjustment to ±30 ppm, add it to the median and round to 0.01 ppm. Tight means a reported SD of at most 2 ppm. An unknown SD never counts as tight.

| First applicable condition | Ridge weight |
| --- | ---: |
| Level 2 | 0.95 |
| Level 3 | 0.65 if tight, otherwise 0.85 |
| Level 4 with SD above 5 ppm | 0.80 |
| Other level 4 aromatic | 0.40 if tight, otherwise 0.65 |
| Other level 4 | 0.20 if tight, otherwise 0.35 |

The calibration panel's 7,993 matched groups improved from 3.352 to 2.272 ppm MAE. Those values include model selection. The 221 withheld net ions retained their earlier 5.066 ppm MAE across 1,468 matched groups. The separate browser check against 29 published shifts returned 0.30 ppm MAE and 0.91 ppm maximum error. The published examples check behavior with the full index and may overlap its sources.

## Reproduction

With Node 24 and the locked dependencies installed, run these commands from the project root. The experimental and ion tests use checked-in fixtures. The browser tests also require the project's Python environment and Chromium.

```sh
npm run build
npm run test:nmr
npm run test:nmr-benchmark
npm run test:nmr-ions
npm run test:nmr-experimental
node test/nmr-experimental.mjs test/nmr-5000.json.gz ../carbon-5000.csv
```

The CSV includes each group's assigned observations, final prediction, original refined prediction, plain HOSE comparison, absolute errors, signed adjustment and family. Blank predictions remain in the file.

To reproduce the fit, use the [pinned SD export and snapshot instructions](nmr-0.8.2.md#rebuilding-the-data). The fitting command writes the model and training manifest in the repository. The optional calibration rebuild uses the same split as the earlier carbon work.

```sh
work=$(mktemp -d)
source_file=/path/to/nmrshiftdb2withsignals.sd.gz
node data/carbon-prepare.mjs "$source_file" "$work"
node --max-old-space-size=4096 data/carbon-fit.mjs "$work/training.jsonl"
node data/nmr-prepare.mjs "$source_file" "$work/cache.gz"
node data/nmr-expand.mjs "$work/cache.gz" calibration "$work/calibration.gz"
node test/nmr-experimental.mjs "$work/calibration.gz" "$work/calibration.csv"
npm run build
npm run test:nmr-experimental
```

The uncompressed model SHA-256 is `eec4c2d1db8f88d76a1c84f1a19e99ae00ae94520fc303ccd441748e9c54a174`. The model, manifest and evaluation fixtures contain information from [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal). See the [data notice](../data/nmr/NOTICE.txt) and [database license](../data/nmr/LICENSE-nmrshiftdb2.txt).
