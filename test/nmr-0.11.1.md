# Chemica 0.11.1 · Assignments in crowded NMR peak lists

**The clearest improvement was in ¹³C.** Adaptive matching recovered a net 323 additional assignments compatible with the recorded atom groups. Across both ¹H panels it recovered a net four. Some individual molecules got worse with either nucleus. Review the changed rows and use **Distance only** to see the previous assignments. The [NMR guide](../NMR.md#review-overlapping-peaks) includes two examples.

## Same measurements and coverage

The [benchmark](nmr-comparison-validation.mjs) runs both methods against the same predictions and the same unlabelled peak list for each molecule. Each method assigns the same number of peaks on every drawing. All 45,830 numerical prediction rows, their distance pairings, compatibility labels and review flags were checked against the original 0.11.0 exports. The [0.11.0 report](nmr-0.11.0.md) documents the fixtures and measurement rules.

| Panel | Paired | Compatible with distance | Compatible with adaptive | Net gain | Change in percentage points, 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| ¹H · 86 molecules | 498 | 291 (58.43%) | 294 (59.04%) | +3 | +0.60 [−0.28, +1.74] |
| ¹H · 300 molecules | 1,745 | 1,180 (67.62%) | 1,181 (67.68%) | +1 | +0.06 [−0.42, +0.57] |
| ¹³C · 5,000 molecules | 40,042 | 30,819 (76.97%) | 31,142 (77.77%) | +323 | +0.81 [+0.44, +1.18] |

The estimates use all paired rows. The intervals are percentiles from 10,000 paired bootstrap samples of whole molecules per panel, with a fixed seed of 111. Each sampled molecule contributes its change in compatible rows and its number of paired rows. Repeated development on these panels, database selection and label uncertainty are outside those intervals. Both proton intervals include zero. These are results on previously examined records from one archive. A fresh external panel would be needed to establish generalization.

### What happened where assignments competed?

A **Review** flag means the row had several in-window candidates or shared a candidate with another prediction. This is a practical measure of assignment competition. It does not establish physical peak overlap at any particular spectral resolution.

| Panel | Distance compatible / competing | Adaptive compatible / competing | Changed rows | Gained | Lost | Molecules better / worse |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ¹H · 86 | 214 / 417 (51.32%) | 217 / 417 (52.04%) | 12 | 4 | 1 | 3 / 1 |
| ¹H · 300 | 880 / 1,433 (61.41%) | 881 / 1,433 (61.48%) | 20 | 7 | 6 | 5 / 5 |
| ¹³C · 5,000 | 16,191 / 25,256 (64.11%) | 16,514 / 25,256 (65.39%) | 4,368 | 1,728 | 1,405 | 740 / 583 |

A changed pairing can be incompatible under both methods. Some carbon rows can also trade an assignment for an unpaired position. Gained and lost count changes in group compatibility. The net difference counts gains minus losses. Results for isolated assignments were unchanged. Molecules with all predicted rows and measured positions paired compatibly went from 30 to 30, 75 to 77 and 1,531 to 1,573 respectively.

### How the comparison works

- The proton runs reuse [86 original](proton-test.json.gz) and [300 additional](proton-fresh.json.gz) records with pooled estimates. The [carbon panel](nmr-5000.json.gz) uses the frozen 14,451-structure training index and existing ridge coefficients. The 5,000 carbon test structures are excluded from both. The production carbon index can contain test structures and was excluded from this comparison.
- For each record, the benchmark discards atom labels, merges identical measured positions and supplies the same descending list to each algorithm. The tolerance stays at ±0.5 ppm for ¹H and ±5 ppm for ¹³C. A suggestion is compatible when the assigned group has that recorded shift. An unordered proton pair accepts either shift on its parent. Equal measured positions can be compatible with more than one possible group. No peak is used twice.
- Manual assignments take precedence. **Distance only** maximizes the number of pairs then minimizes total absolute deviation. **Adaptive** revisits competing assignments, preserving that cardinality. Missing prediction metadata can cause a fallback to distance matching. Review remains visible even after an automatic reassignment.
- In a separate check using the distributed data, all 29 published ¹³C and all 40 available published ¹H suggestions remained compatible. Four of 44 proton measurements still had no prediction. Both published CSVs matched the earlier release byte for byte. The measurements are from [Gottlieb et al., Tables 1 and 2](https://doi.org/10.1021/jo971176v).

## What changed in the matcher

**Carbon.** The [assignment solver](../src/carbon-assignment.js) uses an error scale `s` equal to the median absolute prediction error at each HOSE level on the [separate calibration panel](nmr-0.9.3.md). The scales were reproduced from the 615-molecule evaluation output.

| HOSE level | Calibration groups | Median absolute error (ppm) |
| --- | ---: | ---: |
| 2 | 668 | 2.84 |
| 3 | 2,863 | 2.18 |
| 4 | 2,094 | 1.29 |
| 5 | 2,368 | 0.40 |

For deviation `d` the cost of a permitted match is `log(1 + (d/s)²) + log(s/0.40)`, with a small tie preference for the original pairing. A rectangular Hungarian assignment minimizes the sum with a large penalty for each unpaired prediction. Forbidden edges stay unavailable. Unlike the sorted distance solution, this can exchange the order of two shifts. A reference bucket's SD does not supply the error scale.

**Protons.** The [logistic regression](../src/proton-swaps.js) considers exchanging two measured peaks already paired to different parent groups. Both proposed assignments must be within the window. Distances, separations, HOSE levels, carbon types, prior corrections, reference support and spread contribute to a score. The implementation accepts scores of at least 0.60, processes stronger proposals first and uses each row at most once. A score of 0.60 is a decision threshold. It carries no claim of 60% assignment accuracy. Locked, excluded, tied, unresolved and same-parent exchanges are skipped.

The [fit script](../data/proton-swaps.mjs) checks the two training files against the [manifest](proton-training.json.gz). It splits 3,950 training molecules into five folds by connectivity key. It rebuilds both lookup statistics and aromatic ridge coefficients without the fold being predicted. Complete spectra in each omitted fold supply possible exchanges. An exchange that changes compatibility on two groups receives twice the weight of one changing a single group. Neutral exchanges are excluded. A penalized logistic fit used 22,185 weighted examples, 35 sweeps and penalty 5. All 50 rounded coefficients reproduced from the original training files.

Initial attempts to reuse the carbon rule for protons and to score each proton assignment separately lost compatible matches. A less restricted swap prototype also changed some unresolved cases. We inspected results on these evaluation panels while choosing the approach and threshold. The training excludes those structures, but the reported results should be treated as development and regression evidence.

## Why a better assignment can have a larger error

For the **¹H overlap** example, [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal) record 20170614, the two recorded groups at 7.04 and 7.32 ppm were reversed by distance matching. Adaptive restores both. The summed absolute deviation of the two rows is unchanged. The **¹³C overlap** example, record 21111, keeps 137.30 ppm on the predicted 137.30 ppm group and moves the 134.29 ppm prediction to 137.50 ppm. That example uses the distributed index and was selected for illustration. It is outside the scored 5,000-molecule panel.

| Panel | Automatic MAE, distance → adaptive (ppm) | Known-label MAE / RMSE, both versions (ppm) |
| --- | ---: | ---: |
| ¹H · 86 | 0.1181 → 0.1188 | 0.2494 / 0.4390 |
| ¹H · 300 | 0.1097 → 0.1100 | 0.1836 / 0.3220 |
| ¹³C · 5,000 | 1.2102 → 1.2191 | 1.8586 / 3.2370 |

The old optimizer explicitly minimizes absolute deviation, so increases are expected when another assignment is chosen. The independent known-label calculation locks pairs using the original atom assignments, including outliers. It covers 523, 1,773 and 42,956 pairs respectively, excluding groups with unequal numbers of predictions and shifts. Neither the ¹H nor the ¹³C shift predictor changed. These tests concern reported peak centres. They do not evaluate raw spectrum deconvolution.

## Reproduction

After installing the [project's dependencies](../README.md), run the following from the repository root. The fitted weights are bundled. Training files are unnecessary for ordinary use, the tests and the frozen benchmark.

```sh
npm run build
npm run test:nmr-comparison
mkdir -p ../output/nmr-0111
npm run test:nmr-comparison-validation -- ../output/nmr-0111
npm run test:proton-literature -- --csv ../output/nmr-0111/1h-published.csv
npm run test:nmr-benchmark -- --csv ../output/nmr-0111/13c-published.csv
```

The six large CSVs report both versions on every molecule and each numerical prediction. The assignment files include `distance_ppm`, `distance_compatible`, `automatic_ppm`, `compatible` and `reassigned`. The molecule files include gained and lost groups. The printed summaries include the paired intervals. CI checks the original baselines and the revised totals. Unit tests also compare 1,000 small lists per objective to exhaustive enumeration.

To reproduce the optional fit, use the original `train.jsonl` and `additional.jsonl` from [the proton data preparation](proton-0.9.2.md) and run `node data/proton-swaps.mjs /path/to/data --check`. For the carbon scales, run the [0.9.3 calibration procedure](nmr-0.9.3.md) and group the `mean_absolute_error_ppm` column by `level`. The [database notice](../data/nmr/NOTICE.txt) identifies sources and license terms.
