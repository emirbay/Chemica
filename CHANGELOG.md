# Chemica release notes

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
