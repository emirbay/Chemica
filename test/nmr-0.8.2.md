# Chemica 0.8.2 · ¹³C NMR release and validation

The new shallow-match refinement reduced mean absolute error from **2.833 to
2.705 ppm** on 5,000 withheld molecules. The number of matched carbon groups
with errors above 10 ppm fell from 2,395 to 2,160. Both calculations use the
same 14,451 reference structures. This isolates the effect of refinement.

## What changed

- Added 47,728 ordinary and 13,234 refined entries to the 309,329 original
  entries. The browser downloads one compressed file with 370,291 entries.
  Original medians and counts are preserved. New observations are never
  pooled with potentially overlapping legacy counts.
- At levels 2 and 3, partial matches can use extra information about the
  carbon and outer shell. This helps distinguish differently substituted
  groups that share a truncated fragment. The [method and confidence rules](../NMR.md#level-and-confidence)
  document how matches are selected.
- Added experimental comparisons for five charged drawings, bringing the
  total to seven. The [source table](../NMR.md#charged-structures) gives
  the measurements and sample conditions. The panel and CSV keep these
  values separate from the predicted shifts.
- Fixed spurious aliphatic assignments for aromatic ions such as tropylium.
  Standardized the temporary layout of structures with ambiguous relative
  stereochemistry. Preserved zero valence for isolated bracket carbon on import.
- Fixed a race that let a destroyed NMR panel keep listening to drawing
  changes and start an unnecessary worker download.

## Independent evaluation

The [5,000-molecule fixture](nmr-5000.json.gz) contains 50,567 assigned
carbons in 43,131 groups. The model matched 50,495 carbons and 43,068 groups.
It matched every carbon on 4,941 structures. Unmatched groups contribute to
coverage only. The predictor groups equivalent carbons. Each group counts once,
using the mean absolute error of its assigned atoms. Comparisons use the SD
atom numbers, with no peak sorting or reassignment.

| Rating | Matched groups | Mean absolute error | Median | 90th percentile | Within 2 ppm | Above 10 ppm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| High | 9,536 | 0.743 | 0.40 | 1.70 | 92.47% | 13 |
| Medium | 17,956 | 1.732 | 0.90 | 4.50 | 72.60% | 223 |
| Low | 15,576 | 5.027 | 3.25 | 11.30 | 35.16% | 1,924 |
| **All** | **43,068** | **2.705** | **1.15** | **7.00** | **63.46%** | **2,160** |

Errors are in ppm. The frequencies describe this sample only. A High label
cannot guarantee an individual error. The evaluation set is separate from the
615 CDCl₃ calibration molecules. Both come from the same source and similar
structures can appear across sets. Most evaluation records lack reported
solvent or field strength. Treat this as a benchmark against database
assignments, with limited information about experimental conditions.

The full browser index can contain the test compounds. The accuracy tests
load only aggregates built from the disjoint reference pool. They do not
load the browser index. Differences from the [0.8.1 report](nmr-verification.md)
also reflect different molecule sets and reference counts. The plain HOSE
comparison above uses the current structure handling, the same compounds
and the same training pool as the refined calculation.

### Errors above 10 ppm

The 0.8.1 calibration review found 511 of 576 large errors at levels 2 and
3. That motivated the new outer-shell comparison. In the independent
evaluation, refinement applied to 5,092 groups. Their average error fell
from 5.598 to 4.516 ppm. Of these, 436 crossed from above 10 ppm to within
10 ppm and 201 moved the other way. All remain in the reported metrics.

| Level | Matched groups | Mean absolute error in ppm | Above 10 ppm |
| --- | ---: | ---: | ---: |
| 2 | 3,289 | 8.873 | 1,009 |
| 3 | 12,315 | 3.836 | 852 |
| 4 | 11,677 | 2.094 | 244 |
| 5 | 15,787 | 0.989 | 55 |

The remaining 2,160 large errors affect 1,582 molecules. In nmrshiftdb2
records 88823 and 88821, atom 2 is a carbon double-bonded to sulfur. Both
level 2 lookups returned 51.3 ppm, against 184.7 and 173.4 ppm respectively.
In record 10009292 the substituted ketene carbon at atom 2 was assigned
42.1 ppm and received 128.6 ppm. All three were Low. These cases illustrate
the risk of shallow fallback on unusual bonding. Calibration review also
found six source records with double-bond stereo flag 3 on explicit single
bonds. The importer clears that conflicting flag while keeping the bond
single, then verifies every imported bond order. No evaluation record needed
this repair.

### Charged structures

The [ion fixture](nmr-ions.json.gz) holds out all 221 net ions from the
14,451-structure pool. The remaining 14,230 net-neutral references include
1,550 molecules with formal charges. The 5,000 evaluation molecules and
615 calibration molecules stay out of this comparison.

| Metric | Plain HOSE | Refined HOSE |
| --- | ---: | ---: |
| Matched groups | 1,468 / 1,609 | 1,468 / 1,609 |
| Mean absolute error | 5.309 ppm | 5.066 ppm |
| Median absolute error | 3.10 ppm | 2.93 ppm |
| Within 2 ppm | 38.69% | 39.24% |
| Above 10 ppm | 244 | 226 |

Only 125 of 221 ions had complete coverage. Cations averaged 5.72 ppm
error and anions 3.53 ppm. Localized formal charges can give unequal
assignments for delocalized ions. Methylammonium and the acetate carboxylate
carbon still lack HOSE predictions. Their measured comparisons appear
separately. Glycine's zwitterionic CH₂ is an example of a weak match at
56.70 ppm versus 44.133 ppm in the [BMRB glycine record](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000089).

### Calibration and browser checks

The 615 CDCl₃ calibration structures accounted for 9,045 carbons and 7,993
matched groups. Average error fell from 3.450 to 3.352 ppm with refinement.
We used these structures to select the depth, count and dispersion rules.
Whole-query coverage on unseen compounds is too sparse to validate the
special rule for small molecules independently.

In the browser, the 40-drawing survey matched **382 of 382 carbons**, up from
364. Of 285 predicted groups, 58 were High, 202 Medium and 25 Low. All 29
assigned shifts for 15 compounds from [Gottlieb et al., Table 2](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=3)
were within 2 ppm. Mean error was 0.30 ppm. All were Medium after adjusting
for repeat observations from equivalent sites. These are coverage and lookup
checks. The browser index may include the same records.

## Reproduction

The [push workflow](../.github/workflows/chemica-ci.yml) uses Node 24,
Python 3.13 and pinned [browser test requirements](requirements-ci.txt).
After installing the project dependencies, the commands below use the
checked-in fixtures. The second group includes the separate [5,000 editor
round trips](reference-molecules.md).

```sh
npm ci
npm run build
npm run test:lock
npm run test:nmr
npm run test:nmr-benchmark -- --csv survey.csv
npm run test:nmr-experimental -- test/nmr-5000.json.gz evaluation.csv
npm run test:nmr-ions -- ions.csv

npm run test:ionization
npm test
python3 apex_plugin/test/test.py
python3 test/reference_molecules.py --workers 3
```

### Local release checks

The Node and Chromium NMR tests, the 29 published shifts, both held-out
panels, the lockfile check and the ionization suite passed locally. All 135
editor API checks and 44 simulated APEX checks passed. The 5,000 editor
structures matched in both SMILES and MOL V3000. The APEX test uses a mock
host. This run did not exercise an Oracle installation, Safari or Firefox.

### Rebuilding the data

The [nmrshiftdb2 SD export](https://nmrshiftdb.nmr.uni-koeln.de/nmrshiftdbhtml/t1.html)
contains 58,187 records. The scripts require the uncompressed SHA-256
`0e86688360e23c88ccf0eb82a1251315fa57ec6f5b376dc8886f3311793a0afe`.
A newer export will need a fresh review. The prepared cache and CSVs are
local working files. Keep them outside the repository.

```sh
work=$(mktemp -d)
node data/nmr-prepare.mjs /path/to/nmrshiftdb2withsignals.sd.gz "$work/cache.gz"
node data/nmr-expand.mjs "$work/cache.gz" calibration "$work/calibration.gz"
node test/nmr-experimental.mjs "$work/calibration.gz" "$work/calibration.csv"
node data/nmr-expand.mjs "$work/cache.gz" evaluation "$work/evaluation.gz"
node data/nmr-expand.mjs "$work/cache.gz" ions "$work/ions.gz"
node data/nmr-expand.mjs "$work/cache.gz" release "$work/release.gz"
node test/nmr-experimental.mjs "$work/evaluation.gz"
node test/nmr-experimental.mjs "$work/ions.gz"
```

[Record selection](../data/nmr-records.mjs) uses spectrum 0, V2000,
2–40 connected heavy atoms from supported elements and one assignment per
carbon between −50 and 300 ppm. It excludes isotope labels, radicals,
explicit hydrogens and program metadata. It reserves CDCl₃ spectra with
positive frequency metadata first. It deduplicates using both the first
InChIKey block and the stereo-stripped OpenChemLib graph. Of 20,484
eligible records, 20,066 distinct structures remain.

[Preparation](../data/nmr-prepare.mjs) selects the first 5,000 remaining
uncharged structures ranked by SHA-256 of `chemica-082/` followed by the
connectivity block. It excludes assignment metadata mentioning prediction,
calculation or simulation. No shifts or model outputs determine this ranking.
[Aggregation](../data/nmr-expand.mjs) computes median, observation count,
sample SD and distinct structure count. A singleton has unknown SD. The
validation fixtures keep only training keys needed by the selected queries.
The release uses all eligible unique structures and retains the original
three-column entries from [the packed index](../data/nmr/13c.json.gz). Its
uncompressed JSON SHA-256 is
`8154e444754020b798d9e58aea201d3c78e105bc15665703538209591661be01`.
The [original packer](../data/pack-nmr.mjs) recreates only the legacy base.

The index and both fixtures contain information from
[nmrshiftdb2](https://www.nmrshiftdb.org) and are derivative databases under
the [nmrshiftdb2 Database License](../data/nmr/LICENSE-nmrshiftdb2.txt).
Database rights remain with the contributors.
