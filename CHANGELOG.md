# Chemica release notes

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
