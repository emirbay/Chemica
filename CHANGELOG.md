# Chemica release notes

## 0.11.3 · ¹H line detection and apparent multiplets

- In the NMR tab, inspect additional local peaks, apparent singlets through septets and doublets of doublets, and estimated J values in Hz. Click a centre to zoom to its lines. See the [1-bromobutane example](NMR.md#identify-proton-multiplets).
- The original detector remains available as **Fixed**. **Adaptive** keeps added candidates unchecked until review. **Lines CSV** includes them all. **Peaks CSV** retains selected groups. Embedders can read the rows with `panel.getSpectrumPeaks()`.
- On [54 measured traces](test/nmr-0.11.3.md), individual line recovery increased from 897 to 1,526 of 2,273. Unpaired detections increased from 206 to 342. Apparent patterns agreed with 186 of 269 recorded labels. The default selected centres, shift predictions, carbon detector and integral calculations are unchanged.

## 0.11.2 · Processed ¹H and ¹³C NMR spectra

- Choose **1-Bromobutane** and **Load measured spectrum** in the demo, or open a processed 1D JCAMP-DX file in **NMR → Experimental**. Zoom, filter detected lines, review possible solvent peaks and measure relative areas. Compare selected centres with the predicted sticks and correct assignments on the drawing.
- Export selected peaks and integration regions as CSV. The original peak-list workflow remains available. Embedders can use `readNMR`, `pickNMRPeaks` and `integrateNMR` directly. See the [guide](NMR.md#open-a-measured-spectrum).
- On [archived measurements](test/nmr-0.11.2.md), default detection recovered 84.57% of assigned ¹H positions and 96.78% of assigned ¹³C positions. Individual proton line recovery was 39.46%. Review extra and missing peaks. This release uses the existing shift and assignment models.

## 0.11.1 · Automatic assignment of overlapping NMR peaks

- **Adaptive** matching uses measured errors by HOSE level for ¹³C and a model for exchanging two competing ¹H assignments. **Distance only** retains the 0.11.0 result. Switch methods without releasing manual locks. The comparison CSV records both pairings.
- Try **¹H overlap** or **¹³C overlap** in the demo. See the [NMR guide](NMR.md#review-overlapping-peaks) for examples and the `matching` API option.
- At unchanged coverage, the [experimental comparison](test/nmr-0.11.1.md) found 323 additional compatible ¹³C assignments and 4 additional compatible ¹H assignments across two panels. The ¹H change was too small to establish a general improvement. The predicted shifts are unchanged.

## 0.11.0 · Compare experimental ¹H and ¹³C NMR shifts

- Choose **Ethyl acetate** in the **NMR** tab, open **Compare experimental shifts** and try the published CDCl₃ measurements. Paste your own peak centres or open a CSV or TXT file. Select a peak to find its atoms on the drawing.
- Review suggested pairs, adjust the tolerance, lock or exclude a row, and export a comparison CSV. The table reports signed deviations, mean absolute error and root mean squared error in ppm.
- Added `Chemica.compareNMR`, its named module export and comparison methods for the mounted panel. See the [NMR guide](NMR.md#compare-experimental-shifts). The prediction models and reference indexes are unchanged.
- [Validation](test/nmr-0.11.0.md) covers published examples, 386 ¹H structures across two panels and 5,000 ¹³C structures. Competing shifts were the main source of wrong assignments. Review automatic matches before interpreting the errors.

## 0.10.3 · Molecular alignment and experimental overlays

- The **3D** tab fits predicted conformers or a supplied structure to a reference MOL or SDF. Try **Aspirin crystal** in the demo. Toggle the layers, inspect matched atoms and compare distances or angles.
- Display heavy-atom RMSD per conformer, jump between the independently suggested shape and the closest match, or sort by RMSD. Export scores as CSV and the fitted prediction with its reference as a two-record SDF. Existing exports retain the original coordinates.
- Added `Chemica.align3D`, `panel.compare3D`, `panel.getComparison` and `panel.clearComparison`. See the [3D guide](3D.md). Generation, ML ranking, NMR and ionization models are unchanged.
- Checked 49,106 saved conformers against independent calculations. Two phosphorus–nitrogen rings needed a separate comparison using the same bond conventions. The [validation report](test/conformers-0.10.3.md) includes these differences and an additional 100-molecule Chromium check.

## 0.10.2 · Conformer search and ML ranking

- Try **Octane** in the 3D tab. Automatic sampling now tries up to 10, 20, 32 or 50 candidates depending on size and flexibility. A timed-out search offers a five-candidate retry.
- **ML + diversity** uses a local XGBoost model with empirical torsion statistics. The API keeps energy-sorted rows and adds an optional `mlOrder`. SDF exports include the ML rank when available. See the [3D guide](3D.md).
- Added a check against the drawn wedges to catch reversed handedness in symmetric ring systems.
- On 4,949 valid pairs from 5,000 experimental crystals, mean first-choice RMSD went from 0.989 to 0.969 Å. Full-set coverage within 1 Å went from 87.78% to 88.66%. The [evaluation](test/conformers-0.10.2.md) includes failures and a separate 100-molecule browser test.

## 0.10.1 · Separate fragments, imported coordinates and conformer ranking

- The 3D tab shows up to eight fragments independently. Select a component to inspect its shapes. The overview labels arbitrary spacing, blocks cross-fragment measurements and omits combined energies. Metal coordination requires supplied coordinates.
- **Open 3D file** reads Cartesian MOL and SDF records, including metal complexes. Try the [experimental Gd example](test/fixtures/gd-2010799.mol). JavaScript hosts can call `Chemica.read3D(text)` or `panel.load3D(text)`. See the [integration guide](3D.md).
- Auto sampling increases the candidate limit from 10 to 20 at three rotatable bonds. The panel can show a representative choice and diverse alternatives, or strict energy order. The API retains energy order and exposes `diverseOrder`.
- Fixed a sulfur double bond being interpreted as a single bond, empty torsion searches and globally reversed stereocenters. The worker checks original bond orders, charges and isotopes before returning a model.
- On 297 paired experimental structures the number with a shape within 1 Å rose from 256 to 260. First-choice hits stayed at 176. The corrected build produced valid results for 300/300 and a further 50/50 unused crystals. See [methods, results and limitations](test/conformers-0.10.1.md).

## 0.10.0 · 3D viewer and conformer generation

- The new **3D** tab generates and optimizes up to 20 candidates for a connected organic molecule. It ranks distinct shapes by relative MMFF94 energy and flags unspecified stereochemistry. The calculation runs locally and leaves the drawing intact.
- Rotate, zoom, toggle hydrogens and display style, link selections to the 2D editor, measure distances and angles, or export 3D MOL and SDF files.
- Embed the panel with `Chemica.mount3D` or request coordinates through `editor.generateConformers`. Serve the entire `dist/` tree including `conformers/`. See [integration and limitations](3D.md).
- The new `npm run test:3d` CI step checks the browser and exports with RDKit. The [local validation](test/conformers-0.10.0.md) retained 171 conformers from 80 drawings and checked 2,710 bonds. Existing NMR and ionization models are unchanged.

## 0.9.3 · Carbon NMR prediction

- Added six ridge regression models for partial ¹³C HOSE matches. The worker runs locally in the browser. Whole-molecule, level 5 and High-confidence matches keep their reference values. Charged molecules, the ¹H predictor and pKa are unchanged.
- On the same 5,000 withheld structures, mean absolute error fell from 2.705 to 1.858 ppm. Errors above 10 ppm fell from 2,160 to 612. Both methods matched 43,068 of 43,131 groups. The [validation report](test/nmr-0.9.3.md) documents the split, improvements and remaining errors.
- Try `CCOc1ccc(Cl)c(O)c1` in **¹³C Carbon**. Adjusted rows show the signed change in ppm. The API reports `HOSE+ridge` when a correction applies. The CSV adds `reference_ppm`, `ridge_correction_ppm` and `ridge_family`. See the [NMR guide](NMR.md#¹³c-javascript-api).
- Deploy the entire `dist/` directory together and refresh caches. The additional `nmr/13c-ridge.json.gz` file is about 172 KiB. If it fails to load, the worker returns HOSE predictions with a warning and retries on the next uncharged request.

## 0.9.2 · Proton shifts and reference support

- The ¹H fallback distinguishes alcohol, ether and ester environments. Aromatic C–H predictions can use a ridge regression correction fitted on 7,992 assignments. The browser applies it locally. See the [NMR guide](NMR.md).
- Equivalent donors share one exchangeable row. Try `OCCO` for ethylene glycol or `Oc1cc(O)ccc1` for resorcinol. Selecting the 2H row highlights both oxygens. Distinct sites retain separate rows.
- Both nuclei show **Limited reference data** for a single observation. Existing confidence rules, ¹³C predictions and pKa predictions are unchanged. The CI job now allows 70 minutes.
- On the original 86 molecules, ¹H MAE fell from 0.2473 to 0.2432 ppm. On the additional 300 it fell from 0.2100 to 0.1868 ppm. Above 8.5 ppm on the larger panel, MAE fell from 0.3787 to 0.3226 ppm. In the published two-solvent comparison, pooled error fell from 0.1391 to 0.1276 ppm and error with the solvent requested rose from 0.1215 to 0.1260 ppm. See [validation and caveats](test/proton-0.9.2.md).
- Deploy the entire `dist/` folder and invalidate cached files together. The worker now requires the version 3 proton index. Integrations that inspect `result.method` should accept `HOSE+ridge` as well as `HOSE`. CSV exports append fields. Read column names and use the reported counts when working with exchangeable groups.

## 0.9.1 · Proton NMR references and solvents

- The ¹H index now covers **3,950 structures** and 27,169 assigned carbon sites. The revised lookup considers bond types, hydrogen counts and ring sizes at the edge of the local environment.
- In the NMR tab select **¹H Proton** and choose a solvent. Rows indicate when the estimate uses pooled data. The API and CSV also record the solvent and support for each CH₂ separation. See the [integration guide](NMR.md).
- **Pair** means either proton on that carbon could be responsible for the higher shift. **Tied** means the model has insufficient evidence to separate the two. Equivalent protons still share a row.
- On the original 86 structures, 572 of 574 targets had estimates. Mean absolute error fell from 0.316 to 0.247 ppm. The model returned distinct estimates for 69 of 72 reported CH₂ pairs. The [validation report](test/proton-0.9.1.md) includes 300 additional structures and two external comparisons.
- Deploy the complete `dist/` folder and refresh caches. The ¹H worker now reads a version 2 index. ¹³C remains the default nucleus. All solvents remain pooled unless a solvent is selected.

## 0.9.0 · Proton NMR

The **NMR** tab now switches between ¹³C and ¹H on the same drawing. Proton results include expected hydrogen counts, predicted chemical shifts, linked atoms, confidence ratings and a separate CSV. The browser downloads the ¹H index when first needed. Existing calls continue to use ¹³C.

- **Try it.** Load ethanol and choose **¹H Proton**. The two predicted shifts account for five carbon-bound protons. The OH proton is listed separately. ²H and ³H are excluded from the count.
- **Use it in an app.** Pass `{ nucleus: '1H' }` to `editor.predictNMR` or as the third argument of `Chemica.mountNMR`. Deploy the complete `dist/` folder including `nmr/1h.json.gz`, the updated worker and notices. See the [NMR guide](NMR.md).
- **Limits.** The first ¹H model supports one molecule with no formal charges and at most 40 non-hydrogen atoms. Counts reflect the structure. The display omits coupling and splitting. Distinct protons on one carbon can receive the same estimate and share one stick.
- **Results.** On 86 held-out structures the model returned 569 of 574 numerical targets with a mean absolute error of 0.316 ppm. Counting each of the 72 tied pairs only once gives 497 of 574. See the [validation report](test/proton-0.9.0.md) for scoring, sources and a separate ten-site comparison.

## 0.8.4 · Ionization and pKa

This release expands the reference library from 317 to **1,030 compounds** and adds confidence information to fitted pKa estimates. It runs in the existing **Ionization & pKa** panel in the browser.

### What changed

- **Reference lookup.** The library now includes 975 single-site aqueous measurements and 55 curated compounds. All eleven new curated compounds have multiple dissociation steps. Search the demo library by name, SMILES or DataWarrior ID. Entries without a verified name use the chemical family and source ID.
- **Estimates.** Six fitted models cover selected single-site environments, including thiols. High, Medium and Low show how often comparable estimates were within one pKa unit during cross-validation. Functional-group rules remain unrated. Reference values link to their sources.
- **Protonation.** Multiple losses on a phosphate follow their chemical order. The model also handles charge-separated phosphoryl drawings and molecules with other ionizable centers. Moving the pH slider leaves the original drawing intact.
- **Predicted logD.** The panel warns when less than 1% is uncharged. The approximation can substantially underestimate logD in this range. Some molecules, including glycine, have no logD prediction.

### Upgrading a web app

1. Replace the complete `dist/` directory, including `NOTICE-pka.txt`, the license files and the worker assets. Refresh cached files together. The browser entry points and API default of pH 7.4 are unchanged. The demo sets its starting pH to 4.0.
2. Use `result.reference` or `site.source` to identify measured pKa values. The `stepwise` method also applies to some estimated phosphorus compounds. Handle `mixed` for ordered losses combined with other centers.
3. Allow `site.confidence` and `current.logD` to be `null`. Display `current.logDWarning` alongside a numerical logD when present. The panel’s CSV omits warnings. Use the API for exports that need them.

### Validation

On 352 reserved single-site compounds, Chemica returned 351 pKa estimates. **309 were within one pKa unit** of experiment. Mean absolute error on the 351 paired results fell from 0.622 in 0.8.3 to 0.450. These panels were checked during development. They do not establish performance on new polyprotic molecules.

Chemica returned 173 predictions for 231 measured logD values. Mean absolute error was 1.395 log units overall, 2.493 for the 76 flagged points and 0.535 for the other 97 predictions. The warning threshold was chosen after reviewing these measurements.

See the [working example and API](IONIZATION.md), [experimental results and reproduction steps](test/pka-0.8.4.md) and [data sources](data/pka/NOTICE.txt).

## Earlier reports

- [0.8.3 · Ionization and experimental pKa](test/pka-0.8.3.md)
- [0.8.2 · ¹³C NMR accuracy and reliability](test/nmr-0.8.2.md)
