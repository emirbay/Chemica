# Chemica 0.10.1 · 3D validation

The main result is better coverage of possible shapes. **The new ranking has no clear first-choice advantage.** Three newly discovered conversion and generation issues were fixed and retested. A separate 50-structure check followed those fixes.

## Same-molecule comparison

The earlier 300-crystal sample guided the choice of the ranking heuristic. For this evaluation we locked a new list of 300 organic crystal structures before generation and ran the built 0.10.0 and 0.10.1 APIs in Chromium. Both received only isomeric SMILES. No reference coordinates were supplied to generation or ranking.

The first comparison yielded 297 valid pairs. Both versions missed the same three cases, detailed below. On those 297 the final build reproduced the initial 0.10.1 conformers, energies and display ordering exactly.

| Measure on 297 valid pairs | 0.10.0 | 0.10.1 |
| --- | ---: | ---: |
| Mean first-choice RMSD | 1.029 Å | 1.006 Å |
| Median first-choice RMSD | 0.845 Å | 0.844 Å |
| First choice within 1 Å | 176 | 176 |
| Any of the first three within 1 Å | 229 | 229 |
| Any of the first five within 1 Å | 245 | 243 |
| Any retained shape within 1 Å | 256 | 260 |
| Mean closest RMSD | 0.568 Å | 0.539 Å |
| Median closest RMSD | 0.452 Å | 0.410 Å |

Paired bootstrap resampling of molecules with 10,000 draws gave a 95% percentile interval of −0.074 to +0.028 Å for the change in first-choice mean RMSD. The corresponding interval for the closest sampled shape was −0.045 to −0.015 Å. This reflects variation within this panel. Additional sampling costs more computation. The closest shape is identified using the crystal after generation, so its error measures coverage and cannot be assumed for a new query.

| RDKit rotatable bonds | Pairs | First within 1 Å, old → new | Any within 1 Å, old → new |
| --- | ---: | ---: | ---: |
| 0–2 | 126 | 100 → 97 | 120 → 120 |
| 3–5 | 130 | 65 → 70 | 115 → 117 |
| 6+ | 41 | 11 → 9 | 21 → 23 |

The most flexible group is still challenging. A single crystal environment can favor a different arrangement from an isolated molecule. These numbers cannot establish accuracy for solution populations, binding poses, disconnected components, ions or metal complexes.

## Issues exposed by the first run

- [COD 7033402](https://www.crystallography.net/cod/7033402.html) had a wedge on S=O. The 3D reader interpreted it as a single bond and introduced two extra H atoms. The conversion now transfers that wedge on a three-neighbor center to a free single bond, preserving the determinant sign. It checks drawn bond orders, charges and isotope labels. Both sulfur configurations have regression tests.
- [COD 2217984](https://www.crystallography.net/cod/2217984.html) exhausted the torsion search before generating an initial geometry. An empty first search now triggers an adaptive search with 60° increments. The same optimization and geometry checks apply.
- [COD 4026030](https://www.crystallography.net/cod/4026030.html) had two bridgehead centers with reversed parities at the original atom indices. When every specified center is inverted and E/Z is unchanged, the worker tries the opposite handedness and verifies all stereo again from the coordinates. Partial inversions remain disallowed. Alignment during scoring always uses a proper rotation.

## Final build and extra check

The final 300-structure rerun includes the three cases used to debug the implementation. The next 50 eligible, previously unused structures were scored independently after the fixes. The ranking coefficients and sampling thresholds remained fixed.

| Result | Main rerun | Extra check |
| --- | ---: | ---: |
| Valid structures | 300/300 | 50/50 |
| Attempted candidates | 4,185 | 649 |
| Retained and independently verified | 2,424 | 384 |
| First displayed within 1 Å | 178/300 (59.3%) | 29/50 (58%) |
| Lowest energy within 1 Å | 174/300 (58.0%) | 31/50 (62%) |
| Any of first three within 1 Å | 232/300 | 39/50 |
| Any within 1 Å | 263/300 (87.7%) | 44/50 (88%) |
| Median first-choice RMSD | 0.842 Å | 0.862 Å |
| Median closest RMSD | 0.409 Å | 0.434 Å |

In the main rerun, first-choice mean absolute errors were 0.01545 Å for 7,330 heavy-atom bonds and 1.416° for 10,603 angles. In the extra check they were 0.01542 Å for 1,244 bonds and 1.456° for 1,757 angles. Local geometry can remain close as rotation moves entire groups.

## Selection, scoring and assumptions

The [Pitt processed COD collection](https://github.com/dkoes/conformer_analysis) provides experimental coordinates and original accession numbers. This evaluation used bytes 12582912–25165823 of [the tar archive](https://bits.csb.pitt.edu/files/cod.tgz), starting at the first complete header. The earlier comparison used the preceding range. This is a reproducible convenience sample from one archive. It does not represent the whole [Crystallography Open Database](https://www.crystallography.net/cod/).

Screening found 731 eligible records. We required a DOI, COD ID, no C1 problems flag, a positive all-data R factor ≤0.075, wavelength 0.70–0.72 or 1.53–1.55 Å, 6–40 heavy atoms, supported elements, one organic component and no formal charges, isotopes or radicals. Additional checks covered stable stereochemistry, connectivity keys and unusual distances. We sorted by SHA-256 of `chemica-xtal-v2/` plus the COD ID. Excluding accessions, connectivity keys and papers in the earlier panel and duplicates left 704. The first 300 formed the comparison and the following 50 the extra check. The experiments may share prior information with published torsion or force-field libraries.

- Main panel SHA-256 `6162d448e41a9817dc704b23c6e33ddd69dcbd13f14878fc8ceaad7f1c538ab6`
- Extra panel SHA-256 `d8b829348113988a67a097a2839a033206e9a969a9970587cca5bc068c52f71a`
- Final worker SHA-256 `889fd06a3d924afc02cca6db9dde5aac7373d39af5aa80d3d8a45d858c6fa7a2`

The first three converted records agreed with 847 original CIF heavy-atom distances within 0.001 Å. [2215364](https://www.crystallography.net/cod/2215364.html) required expanding its crystallographic twofold symmetry. [2239421](https://www.crystallography.net/cod/2239421.html) required omitting crystal water. [2226665](https://www.crystallography.net/cod/2226665.html) used the reported positions directly.

RDKit 2025.09.6 discarded stereo labels and reconstructed configuration from exported coordinates. Canonical isomeric SMILES had to match the input. Scoring minimized heavy-atom RMSD over stereo-preserving graph correspondences and proper rigid rotations and translations. NumPy independently verified the selected fits. Each molecule counts equally. The 1 Å threshold is descriptive.

The [ranking rule](../src/conformer-ranking.js) uses the RMS difference between heavy-atom pair distance matrices, averaged across all entries including the diagonal. The first choice minimizes relative MMFF94 energy plus 1.5 times mean distance to retained shapes minus 0.75 times the unweighted heavy-atom radius of gyration. Subsequent choices subtract three times the minimum distance to previous choices. These empirical coefficients were selected on the earlier panel. They carry no thermodynamic interpretation. The API keeps its original energy ordering. Sampling uses OpenChemLib's rotor count, while analysis groups use RDKit's definition.

## Browser and reader checks

Run `npm run test:3d` with the built distribution, CI requirements and Chromium. The 80-drawing regression retained 171 shapes from 194 candidates and checked 2,710 bonds. Additional tests exercise the three failures, opposite sulfur configurations, fragment exports, charges, maps, isolated ions, water, cross-fragment measurement blocking, malformed input, mobile layouts, energy and diversity ordering, mixed-record SDF round trips and recovery from missing resources.

The file reader retained all 10,521 atom coordinates in the main experimental SDF within 10⁻¹⁰ Å of RDKit. A separate [Gd chelate fixture](fixtures/gd-2010799.mol) uses [COD 2010799](https://www.crystallography.net/cod/2010799.html), [DOI 10.1107/S0108270199015632](https://doi.org/10.1107/S0108270199015632). Its nine Gd–N/O distances agreed with the published bond table within 0.003 Å. The fixture contains a converted heavy-atom subset with connectivity sticks and dashed metal contacts. This checks coordinate display and measurement only. No Gd coordination geometry was predicted.
