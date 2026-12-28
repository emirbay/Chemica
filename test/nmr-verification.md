# Chemica 0.8.1 · ¹³C NMR verification

This report records the 0.8.1 results. See the [0.8.2 release report](nmr-0.8.2.md) for the current method, corrected SD import and independent evaluation. To reproduce the results below, use the 0.8.1 sources and index.

The corrected match radius changes the confidence of **11 of 273** matched
signals in the 40-drawing survey. All chemical shifts stayed the same.
On 615 molecules held out of a separately built index, the mean absolute
error was **3.30 ppm**. High-confidence signals had substantially lower
errors on average. The distributions overlap, especially for Medium and Low.

## Experimental validation

The shipped reference index contains aggregated HOSE statistics without
compound IDs. A direct comparison can therefore include lookups of the very
measurements being tested. To measure performance on unseen structures,
[the holdout script](nmr-holdout.mjs) builds a separate index in memory and
runs the same [prediction code](../src/nmr-model.js) as the browser worker.
The packed data shipped with Chemica are unchanged.

### Results on unseen structures

**615 test structures, 17,686 reference structures.** The temporary index
matched 9,039 of 9,045 carbons and 7,996 of 8,002 equivalent-carbon groups.
All carbons matched in 610 of the 615 structures. Missing groups contribute
to coverage only. Each matched group counts once. Its error is the mean
absolute difference between the prediction and the measured shifts of its
assigned carbons. All errors in the table are in ppm.

| Confidence | Matched groups | Mean absolute error | Median | 90th percentile | Within 2 ppm |
| --- | ---: | ---: | ---: | ---: | ---: |
| High | 1,288 | 0.78 | 0.32 | 1.90 | 91.30% |
| Medium | 3,324 | 2.90 | 1.70 | 7.30 | 53.97% |
| Low | 3,384 | 4.66 | 2.35 | 11.72 | 47.34% |
| **All** | **7,996** | **3.30** | **1.50** | **8.60** | **57.18%** |

The radius fix reclassified 252 of these groups. With the old radius, the
High group contained 1,387 signals with mean error 0.83 ppm. The corrected
group is smaller. The overall error is unchanged because the fix only
changes labels and coverage flags. No thresholds were fitted to these data.

**Limits.** No held-out match covered its entire query. These results test
partial matches. They cannot establish how reliable a single observation is
when the whole query matches. The test includes neutral compounds in CDCl₃,
and related structures can span both sets. Database assignments may contain
errors. Twelve test records mention prediction or calculation in their
assignment metadata. Excluding these records leaves 7,840 matched groups
and the same mean error of 3.30 ppm. This is one split from one database.

### How the test set was made

- The input was the [nmrshiftdb2 SD export with spectra](https://nmrshiftdb.nmr.uni-koeln.de/nmrshiftdbhtml/t1.html),
  `nmrshiftdb2withsignals.sd`, containing 58,187 records. Its uncompressed
  SHA-256 is `0e86688360e23c88ccf0eb82a1251315fa57ec6f5b376dc8886f3311793a0afe`.
- Use `Spectrum 13C 0` and omit records with program metadata. Require a
  connected V2000 structure with 2–40 heavy atoms from the supported elements.
  Exclude explicit hydrogens, formal charges, radicals and isotope labels.
  Require exactly one numeric assignment between −50 and 300 ppm for every
  carbon. These filters leave 18,686 records before deduplication.
- Reserve eligible CDCl₃ spectra with a positive recorded field frequency first.
  In source order, keep the first occurrence of each connectivity block
  (first 14 InChIKey characters) and each stereo-stripped OpenChemLib graph.
  Skip a reference if **either** identifier has already been used. The other
  eligible records form the reference pool and may have unreported conditions.
- Use OpenChemLib 9.26.0 and one observation per assigned reference carbon.
  For each level 2–5 code, store the median ppm, count and sample standard
  deviation, rounding ppm and SD to two decimals. A singleton has no SD.
  The temporary index contains 559, 18,112, 64,636 and 91,068 codes at the four
  levels, respectively.
- Preserve SD atom numbers through molfile maps. Match each experimental
  assignment by atom identity. Check that every carbon appears once across
  matched and unmatched groups. Recheck the coverage flag using shortest
  bond paths. The CSV uses one-based positions and gives observed values in
  the same order as the listed atoms.

For comparison, using the **shipped** index on the same 615 molecules matched
7,841 groups and gave 0.78 ppm mean error and 0.05 ppm median error. It had
741 whole-query matches. Overlap with the source data is unknown, so this
number cannot estimate performance on unseen structures. The two indexes
also differ in size, reference selection and coverage.

Contains information from [nmrshiftdb2](https://www.nmrshiftdb.org), made
available under the [nmrshiftdb2 Database License](../data/nmr/LICENSE-nmrshiftdb2.txt).
Database rights remain with the contributors.

## Published shifts

The browser benchmark checks 15 compounds against 29 assigned CDCl₃ shifts
from [Gottlieb, Kotlyar and Nudelman, *J. Org. Chem.* 1997, Table 2](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=3).
The test checks the atom groups directly so swapping predicted peaks cannot
pass just because their sorted values agree. The shipped index may contain
these molecules.

| Metric | Result |
| --- | ---: |
| Mean absolute error | 0.30 ppm |
| Median absolute error | 0.18 ppm |
| Largest error | 0.91 ppm (ethanol CH₃) |
| Within 2 ppm | 29 of 29 |
| High / Medium / Low | 3 / 26 / 0 |

## Confidence and coverage

OpenChemLib's first code contains the center alone. A match at level `L`
reaches **L − 1 bonds**. A match is `saturated` when this covers every heavy
atom in the query. The previous walk included one extra bond. Checking the
length of the code list would also fail because it is capped at five.
[The model tests](nmr-model.mjs) decode fragments at every level and check
the coverage flag even when a shallow fallback is forced.

In acetate, the methyl's level 2 fragment contains two carbons. Both oxygen
atoms are two bonds away. The match remains Low with 34,309 observations
and SD 6.21 ppm. The carboxylate carbon is unmatched. Chloroform's level 2
fragment reaches all three chlorines and remains Medium. Coverage describes
the query, and the reference compounds cannot be identified from this flag.

The [40-molecule survey](nmr-benchmark.py) measures coverage and support.
Both the previous and corrected workers produced **273 matched groups**
on the saved inputs. The earlier figure of 275 could not be reproduced.
Of 382 carbons, 364 matched (95.3%). The other 18 carbons form 12 unmatched
groups. The number of matched groups at levels 5, 4, 3 and 2 was 147, 81,
35 and 10 respectively.

| Radius | Whole query | High | Medium | Low |
| --- | ---: | ---: | ---: | ---: |
| Previous, L bonds | 118 | 55 (20.1%) | 183 (67.0%) | 35 (12.8%) |
| Corrected, L − 1 bonds | 88 | 50 (18.3%) | 182 (66.7%) | 41 (15.0%) |

Five signals moved from High to Medium and six from Medium to Low.
The changed ratings were in aspirin, ibuprofen, caffeine, morphine and
naproxen. The corrected median reference SD among groups reporting it
was 0.57 ppm for High, 1.00 for Medium and 5.54 for Low. These SDs describe
the spread of the reference observations.

| Drawing | Whole-query matches before | After |
| --- | ---: | ---: |
| Chloroform | 1/1 | 1/1 |
| Toluene | 5/5 | 5/5 |
| Pyridine | 3/3 | 3/3 |
| Aspirin | 6/9 | 3/9 |
| Ibuprofen | 2/11 | 0/11 |
| Cholesterol | 0/27 | 0/27 |

## Reproduce the checks

Run from the repository root with Node and Python. The browser run used
Playwright 1.58.0 and Chromium in a temporary Python environment. With a
Python virtual environment active, install the browser dependency with
`python3 -m pip install playwright==1.58.0` and `python3 -m playwright install chromium`.
The Node holdout script runs without Python or a browser.

Both browser lists are in [nmr-benchmark.py](nmr-benchmark.py), under
`PUBLISHED` and `SURVEY`. The holdout accepts either a plain or gzip-compressed
SD file. A newer export may change the counts. Compare the printed digest.

```sh
npm ci
npm run build
npm run test:nmr
npm run test:nmr-benchmark -- --csv benchmark.csv
npm run test:nmr-holdout -- /path/to/nmrshiftdb2withsignals.sd.gz holdout.csv
```

## Deuterium

| Input | Result |
| --- | --- |
| CDCl₃ as `[2H]C(Cl)(Cl)Cl` | 77.4 ppm, `deuterated: true`, warning shown |
| CDCl₃ drawn with the `D` label | 77.36 ppm, `deuterated: true`, warning shown |
| Methanol-d₁ and methanol-d₄ | 50.2 ppm, same as methanol |
| Benzene-d₆ | 128.5 ppm, same as benzene |
| Acetone-d₆ | 206.7 and 30.7 ppm, types `C` and `CH3` |
| Partially deuterated ethane | One group, as the two carbons become equivalent |
| Tritium, ¹⁵N | Rejected with a message listing the supported isotope labels |

CDCl₃ and CHCl₃ return byte-identical shifts and types, as expected.
The predictor counts deuterium as hydrogen and warns that it omits isotope shifts.

Both the `D` atom label and an isotope of 2 on hydrogen are handled, which
covers the periodic-table button and an imported file. The earlier misleading
message about metals and unusual elements is gone.

## Charged species

| Input | Result |
| --- | --- |
| Acetate anion | CH₃ 20.5 ppm, carboxylate unmatched, charge warning and experimental comparison shown |
| Acetate with the atoms in reverse order | Identical, so matching does not depend on atom order |
| Acetic acid, neutral | No comparison offered, no charge warning |
| Methylammonium | No HOSE match, experimental comparison shown |
| Trimethylammonium | 50.8 ppm, charge warning, no comparison |
| Propionate | Three shifts, charge warning, no comparison |
| Deuterated acetate | No comparison, as documented |
| Glycine zwitterion | Two shifts, charge warning |

The two experimental comparisons are offered only for the exact ion and are
kept out of the predicted sticks, so they cannot be mistaken for the model's
own output. The [ion references](../NMR.md#charged-structures) give the experimental details.

- The patent reports `13C NMR (75 MHz, DMSO-d6), d: 25.00 (ppm)` for
  methylammonium iodide, as cited.
- The NMIA QNMR006 certificate for sodium acetate reports `δ 23.1, 181.4 ppm`
  in D₂O, as cited.

Drawing sodium acetate with its counterion, `CC(=O)[O-].[Na+]`, is
rejected as a disconnected structure. Remove the counterion to compare the isolated ion.

## Regression

| Suite | Result |
| --- | --- |
| `test/nmr-model.mjs` | Decoded fragments and confidence boundaries pass |
| `test/nmr-benchmark.py` | All assignments, ratings and coverage checks pass |
| `test/nmr-holdout.mjs` | Two runs agree on the 7,996 matched groups and all reported mean errors |
| `test/nmr.py` | All three blocks pass |
| `test/api.py` | 135/135 |
| `test/ionization.py` | All blocks pass |
| `apex_plugin/test/test.py` | 44/44 |
| `test/lockfile.mjs` | Covers macOS, Windows and Linux |

A previous review recorded one intermittent failure in five API runs and did
not capture the test name. The current run passed all 135 checks in Chromium.
The APEX tests use a simulated host. Safari and Firefox were not tested.

The browser checks also cover same-origin requests, lazy loading,
repeatable predictions and preservation of the drawing.
