# Chemica 0.9.1 · ¹H reference data and validation

This report describes the 0.9.1 source tree and its reproduction commands. See [0.9.2 results](proton-0.9.2.md) for the revised model.

Chemica 0.9.1 uses 3,950 training structures. On the original 86 molecules, **mean absolute error fell from 0.3164 to 0.2473 ppm**. On 300 additional molecules held out before indexing, the error was **0.2100 ppm**. Both panels come from the same archive as training. The two external checks below use measurements from other sources.

See the [NMR guide](../NMR.md) for the panel and JavaScript API. The [0.9.0 report](proton-0.9.0.md) describes the earlier model.

## What changed the error?

The comparison holds molecule membership, measured shifts and scoring rules fixed. The middle row of each group uses the new prediction rules with just the original training structures. All rows use the default pooled estimates.

| Test panel | Predictor | Training structures | Estimated / measured | MAE, ppm | Median absolute error | 90th percentile |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Original 86 | 0.9.0 | 692 | 569 / 574 | 0.3164 | 0.171 | 0.780 |
| Original 86 | 0.9.1 control | 692 | 569 / 574 | 0.2695 | 0.145 | 0.695 |
| Original 86 | 0.9.1 | 3,950 | 572 / 574 | 0.2473 | 0.125 | 0.623 |
| Additional 300 | 0.9.0 | 692 | 1,978 / 1,985 | 0.3536 | 0.210 | 0.905 |
| Additional 300 | 0.9.1 control | 692 | 1,978 / 1,985 | 0.3435 | 0.210 | 0.845 |
| Additional 300 | 0.9.1 | 3,950 | 1,982 / 1,985 | 0.2100 | 0.102 | 0.531 |

For the control, the [index builder](../data/proton-index.mjs) received contributions only from the `train` partition. The old model used its original index. Restricting all three comparisons to the same 569 targets on the original panel gives 0.3164, 0.2695 and 0.2470 ppm. On 1,977 common targets from the additional panel, the corresponding errors are 0.3538, 0.3437 and 0.2098 ppm.

- **Original panel.** 84 drawings had complete coverage. Among 572 predictions, 490 were within 0.5 ppm and 17 missed by more than 1 ppm. The largest miss was 3.94 ppm for source 60009027, parent 12. The reported value was 9.99 ppm and the level 3 estimate was 6.05. Weighting each molecule equally gave an MAE of 0.3220 ppm.
- **Additional panel.** 298 drawings had complete coverage. One molecule had no estimate. Of 1,982 predictions, 1,760 were within 0.5 ppm and 53 missed by more than 1 ppm. Molecule-weighted MAE was 0.2536 ppm on 299 molecules. All 300 records lack a reported solvent and field strength. They test transfer to other drawings from the archive, with limited evidence about conditions.
- **Calibration.** The separate 86 calibration molecules were used to compare lookup order and thresholds. All 577 targets received estimates with an MAE of 0.1927 ppm. These results are excluded from both test panels.

### Two shifts on a single carbon

The [model](../src/proton-model.js) first groups equivalent H atoms. If two groups share the same CH₂ parents, their common environment supplies a midpoint. An observed pair contributes an unordered separation. At least three distinct training structures with two recorded values must support a gap. The estimate is the midpoint plus or minus half the median gap. The model leaves the rows tied when the evidence is insufficient. The two least specific neighbor patterns cannot supply gaps. Equivalent CH₂ protons in one group retain one shift.

| Measured pairs | Distinct estimates | Tied | Incomplete | Gap MAE | MAE if every gap were zero |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original 72 | 69 | 3 | 0 | 0.1610 ppm | 0.3635 ppm |
| Additional 65 | 55 | 8 | 2 | 0.1310 ppm | 0.3008 ppm |

Gap errors cover complete pairs, including ties. On the original panel, 0.9.0 tied all 72 pairs. In 0.9.1 the individual shifts of these 144 targets have an MAE of 0.2347 ppm. Distinct estimates do not establish stereospecific assignments or experimental peak resolution. The model omits J coupling. It also gave two distinct estimates for 36 single reported values on the original panel and 154 on the additional panel. A single recorded value can reflect overlap or limited assignment detail. This benchmark cannot determine how often those extra separations are real.

### Solvent selection

Of 3,950 training structures, 753 have a solvent label, 724 have both solvent and field strength and 479 have a positive recorded temperature. Six exact solvent labels qualify for lookup. The index includes 1,017 environments for CDCl₃, 189 for D₂O, 198 for CD₃OD, 62 for DMSO-d₆, 49 for CCl₄ and 36 for acetone-d₆. Each solvent entry requires at least three distinct structures with the same environment. A solvent-specific separation independently requires three paired structures. Mixed, missing or ambiguous conditions only contribute to pooled estimates.

Of the 574 original targets, 446 had one of the six eligible solvent labels. The model used solvent-specific shifts or midpoints for 122, used pooled values for 322 and missed two. The other 128 used pooled data. Requesting the recorded solvent gave **0.2479 ppm** overall versus **0.2473 ppm** with pooling. On the 122 targets that obtained a specific midpoint or shift, the respective errors were 0.2124 and 0.2088 ppm. Solvent selection remains optional. These results do not demonstrate a general accuracy gain.

### External measurements

The [literature test](proton-literature.mjs) compares 22 sites in 15 molecules from [Gottlieb, Kotlyar and Nudelman, Table 1](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=2), [DOI 10.1021/jo971176v](https://doi.org/10.1021/jo971176v). It uses one parent per equivalent group and only the methyl assignment for toluene. The 15 connectivity keys are absent from all archive partitions. Both solvents are tested on the same sites.

| Conditions | Estimated / measured | Solvent-specific | Pooled MAE | Requested solvent MAE |
| --- | ---: | ---: | ---: | ---: |
| CDCl₃ | 20 / 22 | 13 | 0.0910 | 0.0762 |
| DMSO-d₆ | 20 / 22 | 1 | 0.1872 | 0.1668 |
| Both | 40 / 44 | 14 | 0.1391 | 0.1215 |

Chloroform and dichloromethane were unmatched in both solvents. One specific match in DMSO-d₆ is too little evidence for a general conclusion. The separate [BMRB check](proton-model.mjs) compares [ten sites in five alcohols](proton-0.9.0.md#small-external-check) in D₂O. MAE was 0.1659 ppm pooled and 0.1423 ppm with D₂O requested. Both external sets cover small molecules and remain outside the browser database.

### Confidence and scoring

| Band | Original targets | MAE, ppm | Additional targets | MAE, ppm |
| --- | ---: | ---: | ---: | ---: |
| High | 61 | 0.1044 | 604 | 0.1091 |
| Medium | 265 | 0.2015 | 560 | 0.2073 |
| Low | 205 | 0.3642 | 633 | 0.3083 |
| Two estimates averaged for scoring | 41 | 0.1711 | 185 | 0.2109 |

The [scorer](proton-experimental.mjs) counts equivalent assignments once when their group IDs and measured values agree. It sorts measured and predicted pairs within their parent. When a pair has only one estimate, the nearer target gets that estimate and the other counts as missing. A single measurement for two predicted groups is compared to their mean. The last line of the table covers those cases. The displayed bands are qualitative. Level 3 shifts on the original panel averaged 0.5979 ppm error. An individual error can be much larger.

## Where the records come from

The [data notice](../data/nmr/NOTICE.txt) pins each source by SHA-256. The SD, CML and SQL files are different exports of [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/nmrshiftdbhtml/t1.html). The [download archive](https://sourceforge.net/projects/nmrshiftdb2/files/data/) can change. The [database license](../data/nmr/LICENSE-nmrshiftdb2.txt) covers the derived index and fixtures.

1. The [SD screening script](../data/proton-prepare.py) recreates the original 692 training, 86 calibration and 86 evaluation structures. The two reserved files are byte-identical to 0.9.0. Graph, key, element, valence of assigned sites, assignment count and shift range checks apply to the expansion too. Program fields and calculation or prediction indicators are excluded.
2. The [cross-check](../data/proton-sources.py) requires the molecule ID and full multiset of assigned peak values rounded to five decimals to identify a unique CML ¹H spectrum. It reads metadata as text from the archived SQL dump and never executes SQL. The same spectrum and molecule IDs must identify a reviewed ¹H record with measurement-class condition types and no calculation-class conditions. All indexed C–H assignments must agree by parent and shift with the SD export.
3. Archive agreement supports provenance. It cannot prove how each spectrum was acquired. Many measurement fields contain unknown values. Missing temperatures, fields and solvents remain unknown. Of the original 692 records, 417 carry an NMR method indicator. A partial new record needs a method indicator, solvent and field strength. Only its assigned sites enter the index.
4. Outside the frozen partitions, 3,617 spectra passed the checks. Deduplicating by connectivity key or canonical graph without stereo left 3,558 structures. A deterministic hash selected 300 complete structures for testing before indexing. The other 3,258 added 22,192 assigned C–H parent sites. They include 3,226 complete and 32 partial records. Related scaffolds may occur in more than one partition.
5. The [generator](../data/proton-index.mjs) combines 27,169 sites, including 1,524 parents with two recorded shifts. At each environment a structure gets one vote for its median shift and, where available, one for its median separation. The index contains 42,410 pooled keys. [Bond patterns](../src/proton-context.js) retain hydrogen count, bonding, aromaticity and ring size. Level 5 and 4 patterns precede their respective plain HOSE codes. Level 3 retains parent and neighbor information.
6. The compressed training manifest contains connectivity key, canonical graph, molecule ID, SD spectrum number, archived spectrum ID when cross-checked, solvent, field, temperature, completeness, method evidence and CML literature flag. The tests verify split fingerprints, training index integrity and separation by key and graph. A second build reproduced the same index and fixtures.

## Reproduce the checks

Use Node 24 and Python 3.13. Install dependencies as described in the [project README](../README.md). The ordinary tests use the checked-in data and make no calls to an external NMR service.

```sh
npm run build
npm run test:proton
results=$(mktemp -d)
npm run test:proton-literature -- --csv "$results/literature.csv"
npm run test:proton-experimental -- --calibration --csv "$results/calibration.csv"
npm run test:proton-experimental -- --csv "$results/evaluation.csv"
npm run test:proton-experimental -- --solvents --csv "$results/solvents.csv"
npm run test:proton-experimental -- --fresh --csv "$results/fresh.csv"
echo "$results"
```

The [push workflow](../.github/workflows/chemica-ci.yml) checks the original and additional panels, solvent selection, literature measurements and browser behavior. It requires at least 99% numerical coverage, MAE below 0.28 ppm, distinct estimates for at least 80% of measured pairs and gap MAE below 0.22 ppm on comparable pairs. These are regression limits for these fixtures.

To regenerate from matching archive snapshots, use the pinned RDKit version 2025.09.6. The final indexing command rewrites the index and fixtures. Rebuild the browser bundle afterward.

```sh
work=$(mktemp -d)
sd=/path/to/nmrshiftdb2withsignals.sd.gz
python3 data/proton-prepare.py "$sd" "$work"
python3 data/proton-sources.py "$sd" /path/to/nmrshiftdb2.xml /path/to/nmrshiftdb.sql.gz "$work"
node data/proton-index.mjs "$work"
npm run build
```
