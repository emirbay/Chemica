# Chemica 0.11.2 · Checking processed 1D NMR spectra

The question here is how well Chemica can locate measured peaks in an existing spectrum. The reference files come from [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal). Chemica reads only a real 1D channel for peak detection. The offline evaluator separately reads the recorded shifts, peak tables and integration ranges. No shift prediction or atom assignment enters the detection score. The [0.11.1 assignment tests](nmr-0.11.1.md) cover the next step.

## Archive and exclusions

The pinned SQL snapshot contained 585 JCAMP-labelled records. Record 60001351 had no JCAMP title block. Of 584 extracted files, 580 opened. Record 20229185 had an incomplete data row, 60003477 was multidimensional, and 60017493 and 60018570 each contained multiple candidate channels for a nucleus. Seventeen files had rounded or imprecise x checkpoints. Chemica flags them and uses the declared first and last x values. The parser rejects a mismatch beyond its checkpoint allowance.

| Nucleus | Readable files | Distinct traces | Distinct traces with XML assignments | Distinct traces with peak tables |
| --- | ---: | ---: | ---: | ---: |
| ¹H | 95 | 75 | 64 | 54 |
| ¹³C | 485 | 157 | 151 | 123 |

Deduplication uses the nucleus and SHA-256 of both decoded Float64 arrays. Each evaluation takes the first eligible spectrum ID in filename order per exact trace. The same trace can be eligible for different evaluations. The XML join uses the spectrum ID and nucleus. Record 60006642 disagrees on nucleus and is excluded from the XML evaluation. The archive provided fewer than 100 distinct ¹H traces. Different measurements of the same molecule can remain. These samples come from one archive, with some compounds potentially also present in prediction data.

## Can the detector find assigned shifts?

The XML reference contains unique shift positions with atom references, in ppm. The extractor excludes records marked as program predictions. We used the panel defaults of positive peaks, a 6σ noise threshold and a 1% minimum relative height. Consecutive proton maxima up to 0.02 ppm apart are joined and the centre is halfway between the outermost lines. Carbon maxima stay separate.

We pair positions one to one within ±0.04 ppm for ¹H or ±0.20 ppm for ¹³C. The evaluator maximizes pair count and then minimizes total absolute difference with an ordered dynamic program. Recall includes all reference positions. The mean absolute difference uses only paired positions.

| Nucleus | Assigned positions found | Recall | Detected centres | Unpaired centres | Paired mean absolute difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| ¹H | 422 / 499 | 84.57% | 657 | 235 | 0.00641 ppm |
| ¹³C | 1,081 / 1,117 | 96.78% | 2,428 | 1,347 | 0.00796 ppm |

Of all detections, 64.23% for protons and 44.52% for carbon paired to an assigned position. A position match alone cannot establish the corresponding atom. The reference can omit solvents, impurities and unassigned lines. Nearby groups can merge, a single signal can yield several maxima, and a coincidental nearby peak can receive credit. Check the peak list before using automatic assignments.

## How many individual lines survive filtering?

Separately, compare ungrouped maxima to distinct positions from a single matching ppm peak table embedded in a file. The windows here are tighter, ±0.01 ppm for ¹H and ±0.05 ppm for ¹³C.

| Nucleus | Listed lines found | Recall | Detected lines | Unpaired detections | Paired mean absolute difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| ¹H | 897 / 2,273 | 39.46% | 1,103 | 206 | 0.00016 ppm |
| ¹³C | 988 / 1,410 | 70.07% | 1,953 | 965 | 0.00108 ppm |

Individual proton lines are the weakest result. Detection thresholds, polarity, resolution and noise can affect this comparison. Lower the height and noise thresholds to inspect weak lines, then check what else appears. The detector does not assign multiplicities or determine coupling constants.

## Integrals

For 32 distinct proton traces with at least two recorded positive integrals, we reused the exact archived ppm boundaries. For each region we integrated the original samples with fractional endpoints and a linear baseline. Within each trace, divide each area by the sum of that trace’s regions and compare with the corresponding recorded fraction. Across 136 regions the mean absolute difference was **0.358 percentage points**, the median 0.214 and the maximum 3.986 (spectrum 60007480). This tests area calculation using supplied boundaries. It does not test automatic boundary selection or absolute concentrations.

The [two demo channels](../demo/spectra/NOTICE.txt) are the original real data for 1-bromobutane in CDCl₃. Their decoded positions and intensities equal the original arrays point for point. We removed the instrument parameters, peak tables and original integration metadata. The browser test uses manually chosen boundaries, with the first integral scaled to 2.

| ¹H range (ppm) | Signed area | Relative area |
| --- | ---: | ---: |
| 3.48 to 3.36 | 16.193 | 2.00 |
| 1.90 to 1.77 | 16.221 | 2.00 |
| 1.52 to 1.40 | 16.120 | 1.99 |
| 1.00 to 0.86 | 24.765 | 3.06 |

After reviewing the [example peaks](../NMR.md#open-a-measured-spectrum), comparison found four pairs for each nucleus. The paired differences averaged 0.135 ppm for ¹H and 0.70 ppm for ¹³C. Several assignments compete. These two selected examples demonstrate the interface and are unsuitable for estimating prediction accuracy.

## Reproduce

```sh
npm run build
npm run test:nmr-spectrum
npm run test:nmr-comparison
npm run test:nmr-comparison-validation
```

The first NMR suite covers numeric, packed and compressed JCAMP data, Hz conversion and referencing, NTUPLES, invalid records, signed peaks, fractional integration and the two real channels. The Chromium tests check interactive selection, assignments, zoom, downloads, switching nuclei, stale imports, both JavaScript entry points and a 320-pixel viewport.

For the optional full archive check, use a directory containing the pinned files `nmrshiftdb.sql.gz` and `nmrshiftdb2.xml`. [The extractor](spectra-extract.py) checks their SHA-256 digests and reads the dump as data. Use an empty private folder for the extracted files. Source files can contain instrument and operator metadata.

```sh
python3 test/spectra-extract.py /path/to/snapshot /path/to/work/spectra
npm run test:nmr-spectrum-validation -- /path/to/work/spectra /path/to/work/spectra.csv
```

The [evaluator](nmr-spectrum-validation.mjs) writes a row per readable file and a companion `regions.csv`. A blank status means no eligible reference. A duplicate is reported but omitted from totals. The large snapshot stays outside the repository and CI. The example data and derived benchmark tables are subject to the [nmrshiftdb2 Database License](../demo/spectra/LICENSE-nmrshiftdb2.txt).
