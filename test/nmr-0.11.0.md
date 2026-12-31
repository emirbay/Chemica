# Chemica 0.11.0 · Experimental NMR comparison

Chemica can suggest assignments from a list of measured chemical shifts. **Check competing matches before interpreting the errors.** In the 300-molecule ¹H panel, 300 of 312 suggestions with no competition agreed with the measured group. Only 880 of 1,433 suggestions with competition agreed. The comparison feature leaves both prediction models unchanged.

## Published examples

We removed atom labels from the literature peak lists, ran automatic matching and checked the suggestions against the original assignments. Values come from [Gottlieb, Kotlyar and Nudelman, Tables 1 and 2](https://doi.org/10.1021/jo971176v). The ¹H check uses 22 sites from 15 compounds in each of two solvents. The ¹³C check uses 29 groups in 15 compounds. Both use the distributed prediction data.

| Published panel | Measured | Suggested | Compatible | Flagged for review | Assigned MAE (ppm) | Assigned RMSE (ppm) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ¹H, CDCl₃ and DMSO-d₆ | 44 | 40 | 40 | 4 | 0.1260 | 0.1575 |
| ¹³C, CDCl₃ | 29 | 29 | 29 | 3 | 0.2966 | 0.3870 |

Dichloromethane and chloroform lacked ¹H predictions in both solvents. These four missing sites do not contribute to the mean. Solvent requests used 13 CDCl₃-specific ¹H estimates and pooled data elsewhere. The ¹H compounds are outside the archive training and evaluation partitions. The ¹³C production index can contain these compounds. These simple examples verify the workflow and the labels. They give an optimistic picture of complicated spectra.

**Ethyl acetate** is the demo example. Its CDCl₃ carbonyl carbon is measured at 171.36 ppm and predicted at 170.76 ppm, giving Δ = −0.60 ppm. At the CH₂ site the ¹H estimate is 4.234 ppm against 4.12 ppm, giving +0.114 ppm. The four ¹³C matches have MAE 0.23 ppm after rounding. The three ¹H matches have MAE 0.061 ppm with CDCl₃ requested.

## Larger experimental panels

The [comparison benchmark](nmr-comparison-validation.mjs) reuses frozen nmrshiftdb2 assignments. The [original 86](proton-test.json.gz) and [additional 300](proton-fresh.json.gz) use the pooled [¹H model](proton-0.9.2.md). The [5,000 carbon molecules](nmr-5000.json.gz) use the [0.9.3 evaluation index](nmr-0.9.3.md) built from 14,451 other structures, plus the same ridge coefficients. The production carbon lookup database is excluded. The checks pin the datasets, check disjoint training keys and run the original model benchmarks in CI. The panels were used in earlier development. This is a regression study of recorded shifts, with no newly collected spectra.

### Can the automatic suggestions identify the right group?

For each molecule, we kept one measured peak per distinct reported ppm value, stripped all atom labels and supplied the descending list to the CSV importer. The routine used only shift proximity and the default ±0.5 ppm (¹H) or ±5 ppm (¹³C) window. It maximizes the number of one-to-one pairs and then minimizes total absolute deviation. No manual assignments were used in this test.

A suggestion is **compatible** if that recorded shift belongs to the predicted atom group. For an unordered pair either value measured on that parent qualifies. Equal measured values on multiple atoms cannot identify which atom contributed a peak. Agreement therefore measures group compatibility, without establishing a unique assignment or a specific hydrogen's stereochemistry.

| Panel | Predicted rows | Distinct measured | Paired | Unpaired predictions¹ | Extra measured | Compatible / paired |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ¹H · 86 | 609 | 537 | 498 | 111 | 39 | 291 / 498 (58.4%) |
| ¹H · 300 | 2,153 | 1,848 | 1,745 | 408 | 103 | 1,180 / 1,745 (67.6%) |
| ¹³C · 5,000 | 43,068 | 42,682 | 40,042 | 3,026 | 2,640 | 30,819 / 40,042 (77.0%) |

¹ **Missing** counts predicted rows with no paired measurement. Groups with no numerical prediction are excluded from this column. Unresolved pairs can supply two predictions for one observed position. An extra peak can arise from incomplete prediction coverage, peak overlap, the chosen tolerance or the wrong pairing.

| Agreement by competition | No competing candidates | Competing candidates |
| --- | ---: | ---: |
| ¹H · 86 | 77 / 81 (95.1%) | 214 / 417 (51.3%) |
| ¹H · 300 | 300 / 312 (96.2%) | 880 / 1,433 (61.4%) |
| ¹³C · 5,000 | 14,628 / 14,786 (98.9%) | 16,191 / 25,256 (64.1%) |

**Review** means that multiple measured shifts fall inside the row's window or another available row can match its peak. Some candidates cannot participate in an equally good global assignment. The flag is a prompt for inspection. Even an isolated match can be wrong.

### How large are the shift errors?

The second pass uses measured atom labels to lock the known pairs, even outside tolerance. It retains distinct assignments with equal ppm across different groups. Equivalent atoms with identical measurements share one target. For two shifts on the same parent, only the pair within that parent is ordered. Groups with unequal numbers of predicted and reported shifts have no unambiguous one-to-one correspondence and are excluded from these error averages. The benchmark independently recalculates MAE and RMSE from the locked assignments and checks both against the API.

| Panel | Auto MAE / RMSE (ppm) | Known pairs / assigned targets | Locked MAE / RMSE (ppm) |
| --- | ---: | ---: | ---: |
| ¹H · 86 | 0.1181 / 0.1639 | 523 / 574 | 0.2494 / 0.4390 |
| ¹H · 300 | 0.1097 / 0.1541 | 1,773 / 1,985 | 0.1836 / 0.3220 |
| ¹³C · 5,000 | 1.2102 / 1.6773 | 42,956 / 43,243 | 1.8586 / 3.2370 |

Automatic pairing favors nearby peaks and drops some large errors. It can give a small deviation on the wrong atom. The two columns also use different subsets. For example, in ¹H record 10016048, the estimate for parent 1 is 5.94 ppm and the measurement is 4.92 ppm. The 1.02 ppm error appears only in the locked calculation. Automatic pairing leaves it unmatched.

The original predictor benchmarks handle unequal numbers of shifts differently. Their unchanged MAEs are 0.2432 ppm (572 ¹H targets), 0.1868 ppm (1,982 ¹H targets) and 1.858 ppm (43,068 ¹³C groups). The comparison results above measure the behaviour of the new workflow. They do not establish a change in predictor accuracy.

## Reproduce

Use the repository's [test environment](../README.md) with Chromium and the Python requirements. From the repository root, run the following after installing dependencies.

```sh
npm run build
npm run test:nmr-comparison
mkdir -p ../output/nmr-comparison
npm run test:nmr-comparison-validation -- ../output/nmr-comparison
npm run test:proton-literature -- --csv ../output/nmr-comparison/1h-published.csv
npm run test:nmr-benchmark -- --csv ../output/nmr-comparison/13c-published.csv
```

The large benchmark writes two CSVs per panel. The molecule file includes counts and both sets of metrics. The assignment file includes every numerical prediction, known group shifts, suggested shift, compatibility, review flag and locked deviation. Carbon literature CSV rows marked `survey` come from a separate 40-drawing check without experimental assignments.

The [matching tests](nmr-comparison.mjs) compare 1,000 small random lists with exhaustive enumeration, including ties. The [browser tests](nmr-comparison.py) exercise both nuclei, literature examples, missing and extra peaks, malformed imports, manual corrections, exports, selection, zoom, delayed file reads and mobile widths down to 320 pixels. Peak lists alone cannot test raw spectral processing, integrations, multiplet analysis or compound identity.
