# Chemica 0.10.2 · Conformer ranking against experimental crystals

On **4,949 molecules with valid results in both versions**, mean first-choice heavy-atom RMSD went from **0.989 to 0.969 Å**. A lower RMSD indicates a closer match. At the 1 Å threshold, the first choice matched 57.47% of crystals with the earlier policy and 58.27% with the new policy. The closest shape in the full ensemble matched 87.78% and 88.66% respectively. The full-ensemble result measures the search. It requires knowing the experimental structure to identify that closest shape.

## All 5,000 attempts

| Outcome | 0.10.1 policy | 0.10.2 release |
| --- | ---: | ---: |
| Verified molecules | 4,950 | 4,950 |
| Failed or unverifiable | 50 | 50 |
| Retained poses in verified molecules | 41,256 | 49,106 |
| First choice ≤1 Å, failures count as misses | 2,844 (56.88%) | 2,885 (57.70%) |
| Any shape ≤1 Å, failures count as misses | 4,345 (86.90%) | 4,389 (87.78%) |

Each policy yielded 4,950 valid molecules. One case differed in each direction. The new guard fixed [COD 2201022](https://www.crystallography.net/cod/2201022.html). The repeated search on [COD 2231660](https://www.crystallography.net/cod/2231660.html) returned no valid shape after an earlier success. These two cases explain the paired denominator of 4,949. The release had 44 failures to find a valid optimized shape and six drawings with ambiguous wedges. All 49,106 retained poses passed the independent graph and stereo check.

The comparison covers single neutral organic molecules with 6–32 heavy atoms. The ML ranker ordered 4,738 of the verified sets. The rest had a single shape. The new search budget increased on 1,256 paired cases. Invalid ensembles are excluded from RMSD averages. Their individual status and experimental DOI are retained in the validation CSV.

## Separating search from ranking

Each hit column counts pairs with at least one shape within 1 Å among the indicated suggestions. Mean and median RMSDs use ångströms. All three 0.10.2 rows use identical coordinates. The last two rows isolate the effect of changing the ordering.

| Policy | Mean first | Median first | First | First 3 | First 5 | Any | Mean closest |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.10.1 · Diverse first | 0.989 | 0.864 | 2,844 (57.47%) | 3,774 (76.26%) | 4,054 (81.92%) | 4,344 (87.78%) | 0.519 |
| 0.10.2 · Energy | 1.012 | 0.866 | 2,828 (57.14%) | 3,625 (73.25%) | 3,946 (79.73%) | 4,388 (88.66%) | 0.508 |
| 0.10.2 · Diverse first | 0.991 | 0.866 | 2,831 (57.20%) | 3,783 (76.44%) | 4,058 (82.00%) | 4,388 (88.66%) | 0.508 |
| 0.10.2 · ML + diversity | 0.969 | 0.845 | 2,884 (58.27%) | 3,796 (76.70%) | 4,080 (82.44%) | 4,388 (88.66%) | 0.508 |

- Across versions, first-choice RMSD changed by -0.0207 Å (95% interval -0.0332 to -0.0089). First-choice hits changed by +0.81 percentage points (95% interval -0.08 to +1.72). There were 273 newly successful cases and 233 losses at 1 Å.
- On the same extended sets, replacing the diversity heuristic with ML + diversity changed mean first-choice RMSD by -0.0226 Å (95% interval -0.0340 to -0.0106). Its effect on the first-choice hit rate was +1.07 percentage points (95% interval +0.18 to +1.92).
- Across versions, mean closest RMSD changed by -0.0107 Å (95% interval -0.0130 to -0.0086). Full-set coverage changed by +0.89 percentage points (95% interval +0.63 to +1.15). Ranking alone cannot improve this measure.
- Intervals use 5,000 paired bootstrap samples over molecules, seed 102. They describe variation across this panel and omit run-to-run search variability. An interval crossing zero leaves the direction uncertain.

| RDKit rotatable bonds | Pairs | Mean first RMSD | First ≤1 Å | Any ≤1 Å |
| --- | ---: | ---: | ---: | ---: |
| 0–2 | 1,962 | 0.676 → 0.678 | 76.40% → 75.84% | 94.29% → 94.29% |
| 3–5 | 2,310 | 1.090 → 1.061 | 50.35% → 52.08% | 87.88% → 88.79% |
| 6 or more | 677 | 1.557 → 1.498 | 26.88% → 28.51% | 68.54% → 71.94% |

The largest full-set gain was 3.40 percentage points for molecules with at least six rotatable bonds. This remains the hardest group. In the least flexible group, first-choice hits fell slightly and full-set coverage was unchanged.

The arrows show 0.10.1 → 0.10.2. The independent RDKit descriptor can differ from OpenChemLib’s rotor count used to choose the search budget.

## Data and method

1. We used the [processed conformer archive](https://github.com/dkoes/conformer_analysis) derived from the [Crystallography Open Database](https://www.crystallography.net/cod/). We retained one record per paper and connectivity block in archive order. We required diffraction metadata, R-factor up to 0.075, wavelength 0.70–0.72 or 1.53–1.55 Å, a single neutral component, no isotope or radical, no unresolved stereochemistry, a matching connectivity key and plausible heavy-atom distances. The [selection code](conformer-ml/select_panel.py) records all filters. The processed SDF coordinates were used as supplied.
2. The 650 earlier cases supplied 4,695 candidate labels. The 614 molecules with multiple poses supplied 4,659 poses for pairwise XGBoost training. Separate torsion statistics came from 1,974 crystals. Five-fold cross-validation grouped by publication selected 36 depth-three trees and the display weights. The 5,000-molecule panel and subsequent 100-molecule audit were disjoint from each other and both training sets by COD number, connectivity key and DOI. Similar scaffolds may occur across sets. Prior use of this archive in third-party libraries is unknown.
3. The 5,000-molecule experiment ran the JavaScript worker functions in Node with OpenChemLib 9.26.0. Each input came from a fresh mapped 2D V2000 drawing generated with RDKit from isomeric SMILES. Neither the ranker nor the generator received the measured 3D coordinates. This bulk test bypasses editor conversion, worker startup and the 40-second browser timeout.
4. The baseline uses the first 10 or 20 attempts of the same candidate stream, including rejected attempts. Each budget gets independent energy sorting, duplicate removal and ranking. New attempts cannot displace old candidates in the baseline. On the same recorded streams the saved 0.10.1 pruning and ordering code reproduced the baseline exactly for all 4,951 generated ensembles, including the one later excluded for stereochemistry. In 40 full independent reruns of 0.10.1, 32 reproduced the exact coordinates and ordering. Seeded searches can vary. The stored streams allow the comparison to be replayed.
5. RDKit 2025.09.6 independently recovered stereochemistry from each retained 3D MOL. A graph or stereo mismatch invalidates the ensemble. Symmetry-aware heavy-atom RMSD allows translation and proper rotation only. The verifier also checks each chosen mapping with an independent SVD fit. For highly symmetric structures it enumerates up to 250,000 mappings in batches. For equivalent alternative bond assignments with identical isomeric SMILES, it translates automorphisms through canonical atom order. Five structures exceeded the original verifier’s mapping capability. Their stored samples and orders were identical before and after rescoring. No candidate coordinates change during verification.

## Frozen evaluation and subsequent fix

The primary frozen comparison gave 4,950 valid pairs. Mean first RMSD was 0.9895 → 0.9679 Å and first-choice hits were 2,844 → 2,882. The ranking model, weights, thresholds and candidate budgets stayed fixed.

The original generator returned the opposite handedness for [COD 2201022](https://www.crystallography.net/cod/2201022.html). Its symmetric ring centers retained identical relative parity labels. We added a signed-volume comparison against the mapped wedges and tested both enantiomers in Chromium. We repeated all 271 drawings with possible pseudo-parity flags, including previously successful cases. Of these, 246 returned verified structures and 25 returned no model. The release figures above include these repeats. The reruns can also differ due to generator variability. This panel has now informed a bug fix.

## Fresh end-to-end browser check

After the fix we locked another 100 structures from the next archive segment. Each entered the built Chromium editor as SMILES. All 100 returned results and the 993 retained MOL records preserved the molecular graph and assigned stereochemistry. Exported editor drawings remained unchanged. The ML order applied to 94 molecules.

| Measure | Result |
| --- | ---: |
| Mean first RMSD, energy / diverse / ML + diversity | 0.958 / 0.931 / 0.865 Å |
| Median first RMSD, ML + diversity | 0.712 Å |
| First within 1 Å, energy / diverse / ML + diversity | 62 / 63 / 66 |
| First three within 1 Å, ML + diversity | 77 |
| Any retained shape within 1 Å | 89 |

This smaller check includes the real editor conversion and browser timeout. It is a separate sample. The 5,000 cases remain the larger policy comparison. Crystal packing, solvent, temperature and conformer populations are outside the model. Results do not establish accuracy for solution structures, salts, metal coordination or binding poses.

## Regression tests and reproduction

The standard 80-drawing browser regression verified 171 unique conformers and 2,710 bonds. Additional tests cover stereochemistry, ML fallback, energy order, SDF ranks, automatic budgets, timeout retry and mobile controls. All 4,695 model scores agreed exactly between XGBoost, ONNX Runtime and the compiled JavaScript tables. The [reproduction guide](conformer-ml/README.md) describes the data, tools and commands. The portable model and worker run locally.
