# Chemica 0.9.2 · Proton NMR validation

The default ¹H predictor now distinguishes oxygen environments during fallback and applies a fitted correction to aromatic C–H shifts. The changes reduced mean absolute error (MAE) on both existing test panels. They left coverage unchanged. The [NMR guide](../NMR.md) covers the new fields, grouped exchangeable sites and deployment.

## Comparison with 0.9.1

All errors are in ppm. The comparison uses the same measured assignments, including the largest misses. A target counts toward coverage when the model can assign a numerical shift. Error averages include matched targets only.

| Panel | Matched | 0.9.1 MAE | 0.9.2 MAE | 0.9.2 median absolute error | 0.9.2 90th percentile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Calibration, 86 molecules | 577 / 577 | 0.1927 | 0.1837 | 0.103 | 0.450 |
| Original test, 86 molecules | 572 / 574 | 0.2473 | 0.2432 | 0.1245 | 0.630 |
| Additional test, 300 molecules | 1,982 / 1,985 | 0.2100 | 0.1868 | 0.097 | 0.470 |
| Original test, recorded solvent requested | 572 / 574 | 0.2479 | 0.2425 | 0.125 | 0.615 |

The three [0.9.1 fixtures](proton-0.9.1.md) are byte-identical. No target gained or lost coverage. The same 3,950 training structures supplied all lookup statistics and fitted coefficients. All partitions remain disjoint by connectivity key and canonical graph. These are regression panels from one archive. Their previous errors informed the choice of problems to address, and we inspected intermediate scores during development. They cannot establish accuracy on an unseen external collection.

- The original test had 492 estimates within 0.5 ppm, up from 490. Seventeen missed by more than 1 ppm. The 90th percentile rose from 0.623 to 0.630 ppm.
- The additional test had 1,799 estimates within 0.5 ppm, up from 1,760. Misses above 1 ppm fell from 53 to 39.
- Giving each molecule with at least one estimate equal weight produced MAE of 0.3116 on the original panel and 0.2232 on the additional panel. One additional molecule had no match.
- Distinct CH₂ estimates remained at 69 of 72 measured pairs and 55 of 65 respectively. Gap MAE for complete pairs changed from 0.1610 to 0.1633 on the original panel and remained 0.1310 on the larger one. See [pair scoring](proton-0.9.1.md#two-shifts-on-a-single-carbon).

### Aromatic and downfield results

The threshold uses the **measured** shift strictly above 8.5 ppm. The prediction API does not see this value. Positive bias below means measured minus predicted is positive on average.

| Subset | Targets | 0.9.1 MAE | 0.9.2 MAE |
| --- | ---: | ---: | ---: |
| Original, all aromatic | 105 | 0.1959 | 0.1881 |
| Original, above 8.5 | 7 | 0.7234 | 0.6750 |
| Original, aromatic above 8.5 | 4 | 0.2223 | 0.1375 |
| Additional, all aromatic | 692 | 0.2224 | 0.1567 |
| Additional, above 8.5 | 63 | 0.3787 | 0.3226 |
| Additional, aromatic above 8.5 | 42 | 0.3699 | 0.2857 |

Downfield bias went from +0.4694 to +0.5347 on the seven original targets and from +0.2588 to +0.2399 on the 63 additional targets. Underprediction remains a concern. All aromatic rows in the table follow OpenChemLib, the browser's definition. An earlier RDKit audit classified four additional downfield targets as aromatic. On that same broader set of 46 targets, MAE went from 0.3908 to 0.3140. The four extra targets received no aromatic correction.

### What the index learns

1. [Local patterns](../src/proton-context.js) distinguish an OH neighbor from an oxygen bonded to an acyl carbon, another carbon or another element. Patterns for saturated carbons at level 3 retain a minimum of three supporting structures before replacing the broader fallback. More specific matches keep priority. The 10 oxygen-specific estimates on the original panel improved from 0.4946 to 0.3445 MAE. The 19 on the additional panel improved from 0.3968 to 0.3742.
2. [Aromatic features](../src/proton-aromatic.js) describe heavy atoms at shortest-path distances up to five bonds from the parent carbon. Counts encode atomic identity, bonding, aromaticity, attached hydrogens, ring size and neighboring bonds. A visited atom contributes at its shortest distance once. The ordering is independent of the editor's atom numbers.
3. The [offline fit](../data/proton-aromatic-fit.mjs) uses 7,992 aromatic assignment groups. Each group receives the median of the assigned values at equivalent sites. A feature needs three supporting groups. The fit uses ridge penalty 2, four passes of 30 coordinate sweeps, residual reweighting above 0.35 ppm and threefold training weight above 8.5 ppm. All 2,204 fitted coefficients are stored in the browser index.
4. [Prediction](../src/proton-model.js) starts from the reference median. A correction requires coefficients for at least 75% of feature occurrences. The regression contributes 50% at level 5, rising to 75% if the reference SD exceeds 0.25 ppm, 80% at level 4 and 90% at level 3. The final change is bounded to ±1.5 ppm. This rule cannot create an estimate without a reference match. Support counts, SD, solvent and confidence apply to the reference lookup. The fitted correction pools all solvents.
5. The compressed version 3 index is 684,378 bytes with 42,995 pooled environments and 1,644 solvent-specific entries. All inference runs in the browser. The [source notice](../data/nmr/NOTICE.txt) includes the upstream fingerprints.

### Training-only checks

The [index builder](../data/proton-index.mjs) assigns whole molecules to five folds using the first byte of the SHA-256 digest of the connectivity key modulo five. For each fold it recomputes pooled reference medians and refits the regression on the other four folds. These numbers compare training options. They use equivalent assignment groups and a shared aromatic lookup baseline.

| Training weight above 8.5 ppm | All 7,992 MAE | Downfield 515 MAE |
| --- | ---: | ---: |
| Lookup alone | 0.2341 | 0.4388 |
| 1 | 0.1687 | 0.3600 |
| 2 | 0.1703 | 0.3388 |
| 3, selected | 0.1724 | 0.3299 |
| 5 | 0.1762 | 0.3208 |

The higher weight trades some overall accuracy for fewer large downfield errors. On the additional 300 molecules, an unweighted fit scored 0.1849 overall and 0.3641 above 8.5 ppm. The selected fit scored 0.1868 and 0.3226 respectively. No individual molecule overrides are used.

## External checks

| Source | Matched | Pooled MAE, old → new | Requested solvent MAE, old → new |
| --- | ---: | ---: | ---: |
| [Five BMRB alcohols](proton-0.9.0.md#small-external-check), D₂O | 10 / 10 | 0.1659 → 0.1314 | 0.1423 → 0.1290 |
| [Gottlieb et al., Table 1](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=2), CDCl₃ and DMSO-d₆ | 40 / 44 | 0.1391 → 0.1276 | 0.1215 → 0.1260 |

The pooled results improved on both small external sets. In the published two-solvent test, the requested-solvent score got slightly worse. Only 13 CDCl₃ sites and no DMSO-d₆ sites had a solvent-specific match at the selected depth. The rest used pooled data or lacked a match. Chloroform and dichloromethane still have no reference. On the original archive panel 119 targets used a specific solvent and 325 eligible targets used pooled fallback. The remaining eligible two were unmatched.

For ethanol CH₂ the pooled estimate went from 4.030 to 3.685 ppm. Isopropanol CH went from 4.310 to 3.920. The published CDCl₃ values are 3.72 and 4.04 respectively. With CDCl₃ requested the new estimates are 3.765 and 3.828. Isopropanol is an example where the specific solvent was worse than pooling. Ethanol in CDCl₃ is an illustrative check outside the 44-target comparison.

## Two records retained for review

- **60009027, parent 12.** The fluorinated ether has a single proton. The SD record and CML export agree on 9.99 ppm for H18. Chemica predicts 6.05 with Low confidence and two supporting structures. The CML record cites [Foris, 2004](https://pubmed.ncbi.nlm.nih.gov/15137047/). The archive reports approximately 141.51 MHz for both the proton and fluorine spectra. The original spectrum and assignment need independent verification. The record remains in every applicable score.
- **20177809, parent 15.** The additional panel's largest miss is at an aliphatic carbon between two nitrile groups and attached to a fluorinated ring. The SD, CML and archived database record 20190064 agree on 6.48 ppm. The predictor gives 2.647 with Low confidence. The record lacks conditions and method details. The matching archive exports do not supply independent experimental confirmation.

Neither observation entered training. The [benchmark](proton-experimental.mjs) checks both IDs and measured shifts to prevent accidental omission.

## Reproduce

Use the [README](../README.md) to install the project dependencies and Chromium. The regular checks use local data. The [push workflow](../.github/workflows/chemica-ci.yml) now allows 70 minutes for the job. The timed steps sum to 54 minutes, with setup, installation and build also consuming job time.

```sh
npm run build
npm run test:proton
npm run test:nmr
results=$(mktemp -d)
npm run test:proton-literature -- --csv "$results/literature.csv"
npm run test:proton-experimental -- --calibration --csv "$results/calibration.csv"
npm run test:proton-experimental -- --csv "$results/evaluation.csv"
npm run test:proton-experimental -- --solvents --csv "$results/solvents.csv"
npm run test:proton-experimental -- --fresh --csv "$results/fresh.csv"
echo "$results"
```

The [model tests](proton-model.mjs) cover oxygen types, symmetry, isotopes, aromatic atom order, sparse features and the correction bound. The [browser suite](proton.py) checks linked selection of equivalent donors, explicit hydrogen indices, CSV reconstruction of aromatic shifts, incompatible index recovery and 1,072 protons across the 86 original drawings. [Carbon tests](nmr.py) check the single-reference notice while preserving the confidence ratings. A separate local permutation check randomized atom order in all 386 test drawings and found no differences in predictions, counts or confidence.

To reproduce fitting, prepare the same source snapshots with the first two Python commands in the [0.9.1 data instructions](proton-0.9.1.md#reproduce-the-checks). With the resulting directory in `work`, run the commands below. The optional validation flag runs the training folds. The generator rewrites the index and fixtures.

```sh
node data/proton-index.mjs "$work" --validate-aromatic
npm run build
npm run test:proton
npm run test:proton-experimental
npm run test:proton-experimental -- --fresh
```
