# Chemica 0.10.0 · 3D validation

The [browser suite](conformers.py) ran the built Chemica library in Chromium. It generated **194 candidates from 80 drawings**. All candidates passed optimization and the worker checks. The alignment filter removed 23 near-duplicates. RDKit 2025.09.6 independently checked the **171 retained conformers and 2,710 bonds**.

## Procedure

The samples are listed in `SAMPLES` in the test. The suite requested up to five candidates per drawing, except hexane, where it requested 20. It compared the editor's KET before and after each call. Additional checks covered blank inputs, invalid options, mixtures, queries, radicals, enhanced stereo groups, the size limit, original atom maps and unsupported elements.

| Check | What passed |
| --- | --- |
| Molecular identity | RDKit parsed every exported V2000 record, checked the explicit hydrogen and bond counts, and compared canonical SMILES with the source. Atom elements, charge, isotope labels and coordinate order matched the API result. |
| Stereochemistry | The test cleared stereo annotations and reassigned them from 3D coordinates. All 21 drawings with tetrahedral labels and eight with directed double-bond geometry preserved the specified configuration. Two drawings include both kinds. Examples include opposite lactic acid and ibuprofen enantiomers, two sugar anomers and E/Z alkenes. |
| Open configurations | Unspecified ibuprofen and 2-butene emitted warnings. The test checked their connectivity and consistency across each ensemble. It did not assume which configuration was intended. |
| Geometry | For each bond the RDKit length was between 0.70 and 1.32 times the sum of the covalent radii. Non-bonded atom pairs were more than 1.1 Å apart on this set. All coordinates agreed with the exported files. |
| Local geometry | Methane's H–C–H angle was within 1° of 109.47°. Acetylene and acetonitrile angles exceeded 178°. Benzene's six ring bonds were 1.36–1.43 Å and its tested torsion was within 1° of planar. Ethanol's C–C and C–O bonds passed separate bounds. |
| Ranking | Energies were finite and ordered. Each relative energy equaled the difference from the sampled minimum. Butane retained the anti geometry followed by two gauche geometries at about 0.78 kcal/mol above the minimum. |
| Duplicates | The worker aligns heavy atoms by rigid translation and proper rotation using fixed atom correspondence. Independent RDKit alignments of retained pairs passed the 0.30 Å cutoff within 0.001 Å tolerance. A [unit test](conformers.mjs) distinguishes a mirror image from a rotation. |

Acetylene and acetonitrile exposed an optimizer failure in the initial run. Exactly collinear starting coordinates could give an undefined energy or a nonzero minimization status. For molecules containing a triple bond, the worker now perturbs the starting positions by at most 0.001 Å per axis before optimization. The same convergence and geometry requirements still apply to the final coordinates. The suite includes propyne, 2-butyne and propionitrile as additional controls.

## Browser and integration checks

The 3D tab loaded on demand and recovered after an intentionally failed resource request. Tests covered mouse and keyboard rotation, zoom, reset, both render styles, hydrogen visibility, picking an oxygen, selection in both directions and measurement values checked against RDKit. Downloads reopened as one selected MOL and a multi-record SDF with matching coordinates and relative energies. Layout checks covered widths of 1,024, 768, 390 and 320 pixels. The suite switched drawings, cleared the canvas and left the 3D tab.

The local run passed 135 editor API checks, 44 simulated APEX checks, 5,000 independent 2D structure round trips, NMR, ionization, pKa, logD and package checks. The 5,000 round trips and the 5,000-molecule carbon NMR benchmark serve separate purposes. Neither contributes to the 80-drawing 3D sample.

## Reproduction

Install the [project dependencies and Chromium](../README.md) first. Run from the repository root.

```sh
npm run build
npm run test:3d
# Optional output directory for geometry.csv and desktop and mobile screenshots
npm run test:3d -- ../chemica-3d-results
```

Each CSV row corresponds to a retained conformer. It includes the input and coordinate-derived SMILES, rank, bond count, shortest and longest bond lengths, and absolute and relative MMFF94 energies.

## Limits

The checks establish internal consistency and chemical plausibility for a targeted set. They do not establish agreement with measured crystal structures, solution populations or experimental energies. The fixed-order RMSD filter can retain symmetry-related permutations and merge hydrogen-only changes. The force field can fail for unsupported chemistry. See [the 3D guide](../3D.md) for input limits and the meaning of unassigned stereochemistry. Browser checks used Chromium and simulated APEX locally. Safari, Firefox and a live Oracle deployment were outside this run.
