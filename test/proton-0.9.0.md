# Chemica 0.9.0 · ¹H NMR validation

This is the historical 0.9.0 report. The commands below describe the 0.9.0 source tree. For current files, see [0.9.1 results and reproduction](proton-0.9.1.md).

The browser estimates chemical shifts of carbon-bound protons for one small organic molecule with no formal charges. For usage, isotope handling and the response format, see the [NMR guide](../NMR.md). This report measures the first version of the proton model. The [¹³C benchmark](nmr-0.8.2.md) has its own data, algorithm and results.

## How well did it work?

On **86 held-out structures**, the model returned **569 estimates for 574 measured targets**. The mean absolute error (MAE) on paired results was **0.316 ppm**. Individual compounds varied substantially. Giving each molecule equal weight produced a higher MAE of **0.445 ppm**.

| Evaluation | Structures | Numerical estimates | MAE, ppm | Median absolute error | 90th percentile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Calibration | 86 | 575/577 (99.65%) | 0.256 | 0.146 | 0.595 |
| Held out, levels 5 and 4 alone | 86 | 452/574 (78.75%) | 0.250 | 0.140 | 0.632 |
| Held out, including the level 3 fallback | 86 | 569/574 (99.13%) | 0.316 | 0.171 | 0.780 |

The fallback added 117 estimates. Complete numerical coverage was achieved for 81 of 86 drawings. Of the 569 matched targets, 449 were within 0.5 ppm and 32 missed by more than 1 ppm. The largest error was 4.59 ppm at nmrshiftdb2 ID 60009027, parent 12. The source reports 9.99 ppm and the model returned 5.40. This record remains in the score.

**Numerical coverage and peak resolution are different.** The data included 72 pairs of distinct measured shifts on one carbon. All 72 received tied estimates, yielding 144 comparisons but only 72 distinct predictions within those pairs. Counting each such pair once gives **497/574 (86.6%)**. This adjustment concerns same-parent ties only. Other coincident shifts may also share a stick. The panel retains separate rows, marks ties and warns about them. Coupling constants, multiplets, measured areas, exchangeable shifts and solvent-specific adjustments are outside this model.

### Confidence and match level

The calibration set was used to select the support rules before running the held-out comparison. Confidence is a qualitative description. The small High subset warrants caution.

| Band | Calibration targets | Calibration MAE | Held-out targets | Held-out MAE |
| --- | ---: | ---: | ---: | ---: |
| High | 52 | 0.113 | 52 | 0.140 |
| Medium | 184 | 0.170 | 179 | 0.235 |
| Low | 307 | 0.346 | 297 | 0.417 |
| Pooled for scoring | 32 | 0.122 | 41 | 0.165 |

Pooled comparisons arise when two model groups correspond to one reported value. They are evaluated at their mean without choosing the more favorable prediction. The UI retains the individual groups. On the held-out set, single-group estimates at levels 5, 4 and 3 averaged 0.184, 0.343 and 0.591 ppm absolute error respectively.

Solvents also vary. The largest stratum, CDCl₃, had 276/280 predictions with MAE 0.334 ppm. DMSO-d₆ had 50/51 with MAE 0.425 and D₂O had 17/17 with MAE 0.516. Different compounds and small samples limit comparisons. The script prints every solvent category, including mixtures.

### Small external check

The [model tests](proton-model.mjs) separately compare ten aliphatic C–H assignments across five [BMRB](https://bmrb.io/metabolomics/data_policy.shtml) experimental entries. Each parent connectivity key is absent from training. These measurements are from D₂O experiments at pH 7.4 and 298 K. Repeated equivalent assignments count once. For 2-phenylethanol this check excludes the aromatic assignments with ambiguity code 4.

| Source | Measured ppm | Predicted ppm |
| --- | --- | --- |
| [Methanol · bmse000294](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000294) | 3.346 | 3.792 |
| [Ethanol · bmse000297](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000297) | 1.175, 3.645 | 1.280, 3.930 |
| [1-Propanol · bmse000446](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000446) | 0.882, 1.535, 3.546 | 0.985, 1.756, 3.665 |
| [Glycerol · bmse000184](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000184) | 3.591, 3.768 | 3.735, 3.890 |
| [2-Phenylethanol · bmse000659](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000659) | 3.831, 2.854 | 3.665, 2.715 |

The external MAE was **0.185 ppm**. These five alcohols are a narrow check. The measurements stay in the tests and never enter the shipped index.

## Source, exclusions and split

The [preparation script](../data/proton-prepare.py) starts from the same [nmrshiftdb2 SD export](https://nmrshiftdb.nmr.uni-koeln.de/nmrshiftdbhtml/t1.html) as the carbon work. The two indexes use separate observations and code paths. The proton model uses no pretrained fallback. The [data notice](../data/nmr/NOTICE.txt) records the uncompressed SHA-256 and the [database license](../data/nmr/LICENSE-nmrshiftdb2.txt) applies to the derived data.

| Step | Remaining |
| --- | ---: |
| All numbered ¹H fields in the snapshot | 18,222 |
| Eligible V2000 records with key, solvent and field, after program and method exclusions | 1,225 spectra |
| Valid graph, every proton-bearing carbon represented and plausible assignment counts | 960 spectra |
| After grouping duplicate structures | 864 structures |
| Training | 692 structures, 4,977 C–H sites |
| Calibration | 86 structures, 612 C–H sites |
| Final evaluation | 86 structures, 586 C–H sites |

1. Match solvent, field strength and assignment method by the numeric spectrum suffix. Exclude records carrying program fields and spectra indicating calculation, simulation or prediction. Require a reported solvent and positive field strength.
2. Require one neutral connected component with 2–40 heavy atoms, matching connectivity key, supported elements and no isotopes, formal charges or radicals. Map explicit H assignments to the parent atom. Accept one row per carbon or one per attached proton. Reject inconsistent methyl assignments and shifts outside −5 to 20 ppm.
3. Merge all structures connected by either the first InChIKey block or the canonical graph without stereo. Choose one record per component, preferring an NMR method. Sort by a fixed hash of the connectivity key. Reserve two panels of 86 method-documented structures before indexing. The scripts verify the split hashes and reject any repeated graph or connectivity key.
4. All 172 reserved spectra include an NMR method indicator, such as 1D shift positions, COSY or HSQC. Of the 692 training spectra, 417 have this indicator. The other 275 have solvent and field metadata only or a less specific method. This screen cannot prove experimental origin for every entry. Related scaffolds can occur across partitions, and the held-out data come from the same archive as training.

### Building and scoring

The [index generator](../data/proton-index.mjs) uses the [same atom grouping](../src/proton-context.js) as the browser. At each key it takes one median per training structure, then stores the median, count of structures and sample standard deviation across structures. A single structure gives a null spread. When two observed shifts share a parent without a stereospecific assignment, the index uses their midpoint for parent-level fallback only. It does not assign one of those shifts arbitrarily to a deeper stereo key. The [index](../data/nmr/1h.json.gz) contains 3,470 entries in 44,333 compressed bytes.

The [benchmark](proton-experimental.mjs) counts a repeated assignment once when both the predicted group identity and the recorded shifts agree across equivalent parents. Distinct recorded shifts on one carbon are sorted and paired within that parent. If only one shift is returned for a measured pair, one target remains missing. Missing estimates count against coverage. The MAE uses paired values only. The [browser suite](proton.py) independently imports all 86 final structures without their source atom maps and verifies 1,072 hydrogens against RDKit, including exchangeable and unmatched groups.

## Reproduce

Run from the repository root with Node 24 and Python 3.13. The ordinary tests use the checked-in fixtures. The [push workflow](../.github/workflows/chemica-ci.yml) checks that numerical coverage exceeds 95% and paired MAE stays below 0.40 ppm. Those thresholds apply only to this panel and scoring convention.

```sh
npm ci --ignore-scripts --no-audit --no-fund
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r test/requirements-ci.txt
python3 -m playwright install chromium
npm run build
npm run test:proton
results=$(mktemp -d)
npm run test:proton-experimental -- --calibration --csv "$results/calibration.csv"
npm run test:proton-experimental -- --csv "$results/test.csv"
echo "$results"
```

To regenerate the data, obtain the pinned `nmrshiftdb2withsignals.sd` snapshot. Newer deposits may differ. The preparation script accepts the original file or its gzip archive and verifies the uncompressed digest. The second command writes the proton index and the training manifest, calibration and evaluation fixtures in the working tree.

```sh
work=$(mktemp -d)
python3 data/proton-prepare.py /path/to/nmrshiftdb2withsignals.sd.gz "$work"
node data/proton-index.mjs "$work"
npm run build
npm run test:proton
npm run test:proton-experimental
```
