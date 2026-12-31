# Chemica 0.11.3 · Individual proton lines and multiplet identification

## What changed

A line is one measured intensity maximum. A multiplet is a group of lines with an apparent splitting pattern. An assigned chemical shift may represent the entire group. We score those three quantities separately.

**Adaptive** adds local maxima for review. **Fixed** is the 0.11.2 detector. Extra candidates are unchecked and grouped separately so that they cannot displace the centres used for automatic assignment. No shift model was trained. The [NMR guide](../NMR.md#identify-proton-multiplets) shows how to examine the extra lines and export them.

## Same experimental data

We reran the [0.11.2 benchmark](nmr-0.11.2.md) against the same nmrshiftdb2 SQL and XML snapshots. The previous build reproduced its original per-file CSV byte for byte. The same 580 readable files represented 232 distinct real channels, 75 proton and 157 carbon. Exact duplicates were removed by nucleus and decoded x and y arrays. Fifty-four proton spectra had both an eligible ppm line table and multiplet annotations. Line detection receives the real trace, nucleus and observation frequency. The evaluator reads the reference tables separately.

The comparison uses the same one-to-one pairing rule within ±0.01 ppm, maximizing the number paired before minimizing the total absolute ppm difference. Every additional review candidate is counted, including candidates left unchecked. The reference tables can omit real lines or include fitted components that lack separate visible maxima. Unpaired lines require review.

| Individual ¹H line metric | Fixed | Adaptive |
| --- | ---: | ---: |
| Reference lines | 2,273 | 2,273 |
| Detected lines | 1,103 | 1,868 |
| Matched lines | 897 | 1,526 |
| Unpaired detections | 206 | 342 |
| Reference lines recovered | 39.46% | 67.14% |
| Detections paired to a listed line | 81.32% | 81.69% |
| F1, harmonic mean of the two rates | 53.14% | 73.70% |
| Mean recall with equal weight per spectrum | 68.32% | 78.01% |
| Recovery at the tighter ±0.001 ppm check | 39.29% | 65.24% |

The additional 765 candidates produced 629 more matches and 136 more unpaired detections. **The 67.14% result includes the review rows.** The main selection alone retains the 39.46% baseline. Of 54 spectra, 22 gained at least one match and 32 were unchanged. The five largest gains account for 516 of 629 extra matches. Spectrum 60017032 remained difficult, with only 14 of 206 lines recovered. Spectrum 60006789 had 95 unpaired detections. These are substantial limitations.

Resampling whole spectra 10,000 times in pairs gave a 95% percentile interval of +12.20 to +40.70 percentage points for the pooled recall change. Each draw sampled 54 CSV rows with replacement using Python `random.Random(113).choices` and recomputed the total additional hits divided by total listed lines. The bounds are sorted draws 250 and 9,750. The interval describes variation within the archive. It excludes detector tuning and annotation errors.

### How the detector was selected

We assigned exact traces to a 36-spectrum development subset and an 18-spectrum check subset by hashing the concatenated decoded x and y arrays with SHA-256. A first byte divisible by three defined the check subset. An early version reached 67.31% recall overall but on the 18 check traces its paired fraction fell to 36.29% and F1 fell from 57.88% to 42.44%. We used that failure to restrict recovery of weak candidates. **The final check is a recheck on known data.** Another independent archive is needed to measure generalization.

| Subset | Reference lines | Fixed recall | Final recall | Fixed F1 | Final F1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 36 development spectra | 1,633 | 37.05% | 73.67% | 51.12% | 77.86% |
| 18 rechecked spectra | 640 | 45.63% | 50.47% | 57.88% | 61.47% |

The [additional pass](../src/proton-lines.js) requires a usable observation frequency, at least 256 evenly spaced points, a 0.005–0.5 Hz sampling interval and nonzero noise estimates. It checks for a drop on both sides of each local extremum within 5 Hz or 128 samples, whichever is smaller. In the ordinary case, the apex must already exceed the main height threshold. A lower prominence requirement can recover shoulders that the original pass merged.

Below-threshold searches are confined to sparse traces with evidence for either a slowly drifting baseline dominated by a few intense lines, or broadening with agreement between the noise estimates. The drift test compares median changes across approximately 1 Hz to the global spread. Broadening is estimated from local curvature. All parameters are empirical. The added peaks use signed local prominence. The code does not fabricate missing lines under an unresolved envelope.

## Multiplet labels

We parsed the archive’s recorded multiplet centres and labels. Record 60017031 contained one nonnumeric centre, which we excluded. The remaining 269 labelled groups were paired to the **primary** detected centres within ±0.04 ppm using the same ordered pairing objective, without consulting pattern names or J values. Of 422 suggested groups, 257 paired to labels, 165 were unpaired and 12 reference groups lacked a match. Every reference group, including unsupported patterns and unmatched centres, contributes to the overall score. Only the equivalent spellings `quin` and `hept` were normalized to `quint` and `sept`.

| Recorded type | Correct centre and pattern | Recorded |
| --- | ---: | ---: |
| Singlet | 60 | 75 |
| Doublet | 27 | 44 |
| Triplet | 20 | 22 |
| Quartet | 4 | 5 |
| Quintet | 1 | 1 |
| Sextet | 3 | 3 |
| Septet | 0 | 2 |
| Doublet of doublets | 16 | 24 |
| Generic multiplet (m) | 55 | 71 |
| Other labels, including broad and complex patterns | 0 | 22 |
| **All** | **186** | **269** |

Overall agreement was **69.14%**. The eight named types alone scored 131 of 176 (74.43%). Generic m counts as correct only against a recorded m. A matching m does not resolve individual couplings. Small counts for several patterns limit conclusions. The option to try wider doublets matched 189 of 269 labels, but paired only 417 XML positions versus the default 422. It starts disabled.

For 71 correctly labelled groups with usable recorded and estimated J values, the mean absolute difference was 0.056 Hz, median 0.016 Hz and maximum 1.947 Hz. We averaged repeated spacings within a simple pattern and compared both couplings in descending order for a dd, weighting each group once. This is conditional on a pattern match. It cannot establish accuracy for arbitrary coupling estimates.

## Regression checks and reproduction

The default selected centres retained 422/499 assigned proton positions and 1,081/1,117 carbon positions. Carbon line recovery stayed at 988/1,410. The mean integration difference remained 0.358 percentage points over 136 regions. The fixed detector and the selected main lines were checked against 0.11.2 on every readable file. The synthetic tests include the simple patterns, an asymmetric dd spacing, irregular intervals and heights, inverted signals, missing MHz, non-merged wide pairs and repeated-index checks.

Run the following from the repository root with the existing browser test environment. For the optional archive step, reuse the [same extracted data](nmr-0.11.2.md#reproduce).

```sh
npm run build
npm run test:nmr-spectrum
npm run test:nmr-comparison
npm run test:nmr-comparison-validation
npm run test:nmr-spectrum-validation -- /path/to/work/spectra /path/to/work/spectra.csv
```

The [offline evaluator](nmr-spectrum-validation.mjs) and [line and multiplet report](proton-line-report.mjs) write `spectra.csv`, `regions.csv`, `proton-lines.csv` and `multiplets.csv`. The latter two give the paired line counts for each trace and a row for each numeric multiplet label. The small real-spectrum fixtures run in CI. The large archive stays outside Git. Reference data and derived benchmark tables use the [nmrshiftdb2 Database License](../demo/spectra/LICENSE-nmrshiftdb2.txt).
