# Chemica 0.10.3 · Alignment and RMSD validation

The 3D viewer now compares a moving structure to a fixed reference using all matched non-hydrogen atoms. This release checks whether that comparison is correct. It leaves the conformer search and prediction model unchanged. The [0.10.2 evaluation](conformers-0.10.2.md) measures prediction accuracy.

## Try the aspirin crystal

Open **3D**, choose **Aspirin** and click **Aspirin crystal**. The [reference SDF](../demo/aspirin-1515581.sdf) is a molecular record from the [processed COD archive](https://github.com/dkoes/conformer_analysis) for [COD 1515581](https://www.crystallography.net/cod/1515581.html), reported by [Varughese et al.](https://doi.org/10.1039/c1sc00430a). The demo uses the supplied Cartesian coordinates and a descriptive title. We did not refine the experimental data.

| Browser result | Suggested shape | Closest shape |
| --- | ---: | ---: |
| Matched heavy atoms | 13 | 13 |
| RMSD | 0.874 Å | 0.074 Å |
| Relative MMFF94 energy | 0.00 kcal/mol | 1.92 kcal/mol |

The carboxylic acid group explains most of the difference in this example. The single-bonded oxygen and the carbonyl oxygen sit close to one another's reference positions in the first shape. Their different bonds identify which is which. The largest matched displacement was about 2.26 Å. For the second shape the largest was about 0.18 Å. Enable **Offsets** to see the pairs. Other generation runs can vary.

A toolkit setting matters here. On the saved first pose, RDKit's default terminal-group symmetrization allowed the two oxygens to exchange and returned 0.063 Å. With `symmetrizeConjugatedTerminalGroups=False` it returned 0.874 Å. Chemica preserves the two bond orders. Use matching conventions when comparing software.

## Independent calculations

We replayed archived 0.10.2 predictions against the same experimental references. No conformers were refitted or retrained for this test. The original selection and development process are documented in the [earlier report](conformers-0.10.2.md). These molecules were used while debugging atom matching. This is a numerical agreement test.

| Check | Result |
| --- | ---: |
| Original structures | 5,000 |
| No usable prediction in 0.10.2 | 50 |
| Molecules aligned | 4,950 / 4,950 |
| Individual poses aligned | 49,106 / 49,106 |
| Raw agreement with archived RDKit scores within 0.00001 Å | 49,064 / 49,106 |
| Agreement using the same bond conventions within 0.00001 Å | 49,106 / 49,106 |
| Largest absolute difference with matched conventions | 0.00000311 Å or less |
| Additional Chromium worker comparisons | 100 molecules, 993 poses |
| Largest absolute difference in Chromium vs RDKit | Less than 0.000000001 Å |

**What differed.** The 42 raw differences occurred in two alternating phosphorus–nitrogen rings, [COD 4312079](https://www.crystallography.net/cod/4312079.html) and [COD 2104368](https://www.crystallography.net/cod/2104368.html). The maximum difference was 2.7894 Å. Chemica uses OpenChemLib's delocalized ring assignment. The original RDKit check used explicit alternating bonds or the canonical representation. This changes the set of admissible correspondences. The viewer warns when this convention applies.

We kept both scores and checked all 47 poses of those two molecules independently. The [separate verifier](conformer-ml/overlay-oracle.py) uses RDKit to enumerate candidate atom mappings and checks every bond order outside the alternating P–N ring. It checks signed tetrahedral volumes, then fits each permitted mapping with NumPy SVD and a positive rotation determinant. The maximum difference from Chemica was under 0.000000000001 Å. This establishes numerical agreement given the same mapping rules. It does not establish a single universal convention for P–N rings.

**Browser verification.** The built browser worker received 100 additional archived editor outputs and their reference structures from the separate 0.10.2 audit. All 993 distances agreed with independent RDKit comparisons within the stated tolerance. Every reported closest shape attained the minimum within tolerance. The inputs stayed unchanged. The aspirin UI test generated its own predictions from the current editor.

## How the fit works

1. Build labeled heavy-atom graphs and refine atom candidates by their neighborhoods. Match element, charge, isotope, bond type and connectivity. Normalize equivalent aromatic representations. Test tetrahedral handedness and double-bond orientation from coordinates under each candidate mapping.
2. Fit each pose independently using translation and a quaternion proper rotation. Minimize the root mean square separation over eligible permutations. Symmetric groups can have several equally good correspondences. In larger searches, the minimum squared error of a partially matched subset provides a lower bound for that branch.
3. Apply the winning transform to a copy of every moving coordinate, including attached hydrogens. Compute the reported RMSD directly from the displayed heavy-atom pairs. The [bulk check](conformer-ml/overlay.mjs) verifies a positive unit rotation determinant and unchanged bond lengths for every pose. The export test recomputes distances from the downloaded overlay without any further alignment, allowing 0.0001 Å for V2000 rounding. The regular SDF remains byte-identical.

The scope is a single connected covalent molecule with 3–80 heavy atoms. The search stops with an error after 2,000,000 search nodes, 250,000 complete mappings or 30 seconds in the browser. No approximate answer is substituted. See the [3D guide](../3D.md) for file, stereo and element limits.

## Reproduce

Run `npm run build` followed by `npm run test:3d` with the CI Python dependencies and Chromium installed. Tests cover rigid transforms, atom permutations, symmetry, aromatic encodings, enantiomers, E/Z changes, isotope and charge mismatches, invalid inputs, reference replacement, layer visibility, mobile layout, measurements, CSV and SDF downloads and cancellation.

For the larger replay, set `D` to the unpacked 0.10.2 validation archive and `OUT` to an output directory. Node 24, OpenChemLib 9.26.0 and RDKit 2025.09.6 were used.

```sh
python3 test/conformer-ml/overlay-oracle.py "$D" "$OUT"
node test/conformer-ml/overlay.mjs "$D" "$OUT"
python3 test/conformer-ml/overlay-browser.py "$D/audit" "$OUT"
```

`overlay.csv` contains the archived score, matched-convention score, Chemica result and absolute difference for every pose. `browser.csv` contains the separate browser results. The source panel metadata identifies each crystal by COD number and publication DOI.
