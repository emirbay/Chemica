# Chemica · Ionization and pKa

## Try Chemica 0.8.4

See the [release notes](CHANGELOG.md) for upgrade guidance and the [validation report](test/pka-0.8.4.md) for experimental results.

The repository includes a built `dist/` directory. In the folder containing this file, run `node serve.mjs 8184` and open [the ionization demo](http://127.0.0.1:8184/demo/index.html#ionization). A static HTTP server is sufficient. The calculations and drawings run locally in the browser. Opening a source citation takes you to the publisher.

1. The demo opens with aspirin at pH 4.0. Click its pKa of 3.49 to put the two populations at 50% each. Move the pH slider or click the chart to see the predicted mean charge and logD change.
2. Under **Load example**, choose **Pyridine** and try the acidic and basic pH presets. Choose **Glycine** to see the net-zero form with two opposite charges.
3. Use the demo’s **pKa library** under the panel to search 1,030 reference compounds by name or SMILES. New records also support family and source ID searches. Try `10892` for 2,6-dibromo-4-nitrophenol. **Method and references** shows the measurement source. Loading a compound or SMILES replaces the drawing in this demo. Adjusting pH leaves it intact.
4. Try **Ibuprofen** for a group-based estimate. Paste `Oc1ccc([N+](=O)[O-])cc1` to see an estimate with a confidence band. Load citric acid from the library for a three-step example. Select the group name to locate the corresponding atom. **CSV** exports a row every 0.1 pH unit with mean charge, predicted logD when available and fractions for each net charge.
5. In the standard editor, draw a molecule and use **Calculated Values** (Alt+C) → **Ionization & pKa** to open the same analysis.

## Use in a web app

Host the complete `dist/` folder at `/chemica/`. The client loads the editor, worker and WebAssembly files from this folder. No Python service or API key is required.

```html
<script src="/chemica/chemica.js"></script>
<div id="drawing" style="height:560px"></div>
<aside id="analysis"></aside>
<script type="module">
  const editor = await Chemica.createEditor('drawing');
  await editor.importStructure('smiles', 'CC(=O)O');
  const panel = Chemica.mountIonization(
    document.getElementById('analysis'), editor, { pH: 4.76 }
  );
  const result = await editor.getIonization({ pH: panel.getPH() });
  if (!result) {
    console.info('Draw a molecule first.');
  } else if (!result.current) {
    console.info(result.issues);
  } else {
    const { meanCharge, logD, logDWarning } = result.current;
    console.log(result.sites, meanCharge, logD ?? 'Unavailable');
    if (logDWarning) console.warn(logDWarning);
  }
  // Call panel.destroy() before removing the host from a single-page app.
</script>
```

As an ES module, import `createEditor` and `mountIonization` from `/chemica/chemica.mjs`. An application can use the numerical API without mounting a panel.

| Call | Purpose |
| --- | --- |
| `await editor.getPkaReferences()` | Returns records with `name`, `smiles`, `pKa`, `citation` and `url`. |
| `await editor.getIonization({ pH: 7.4, images: true })` | Analyzes a copy of the drawing. The defaults are pH 7.4, images off and reference lookup on. |
| `await editor.getIonization({ useReferences: false })` | Bypasses exact reference lookup to inspect the estimate. This option does not remove data from the fitted model. |
| `await editor.showIonization()` | Opens the dialog. Pass `false` to close it. |
| `Chemica.mountIonization(hostElement, editor, { pH: 7.4 })` | Mounts a panel that follows structure changes. The panel uses pH increments of 0.001. The controller exposes `getPH()`, `setPH(value)`, `refresh()` and `destroy()`. |

### Reading a result

The analysis returns `null` for an empty drawing. If the model detects no ionizable group, it returns `method: 'unsupported'`, an empty curve, `current: null` and an explanation in `issues`. Neither outcome establishes that the molecule is neutral. Catch rejected calls for invalid valences, disconnected fragments and inputs outside the model’s scope.

If you supply an initial pH to `getIonization` or `mountIonization`, use a finite number from 0 to 14. After mounting, `panel.setPH(value)` rounds to three decimal places, clamps numbers to that range and ignores nonfinite values. The panel updates as you edit. Call `getIonization` again for a fresh numerical result.

- `reference` is the matched record or `null`. Each entry in `sites` has a one-based `atom`, `group`, `type`, `pKa` and `source`. The `model` field identifies a matched reference value (`reference`), a fitted correction (`ridge`) or a functional-group rule (`group`). DataWarrior references also contain `id`, `temperature` in °C, `type`, `family`, `measurement` and `technique`. Some published technique fields are empty.
- `site.confidence` is `null` for a reference or an uncalibrated group estimate. For a fitted estimate, `level` is `high`, `medium` or `low`. The fields `withinOne` and `total` count cross-validation predictions in that band. This frequency does not guarantee an individual error bound. On the [reserved panels](test/pka-0.8.4.md#reading-confidence), High, Medium and Low were within one unit in 91.5%, 89.2% and 86.3% of cases. Mean absolute errors were 0.360, 0.508 and 0.476 units respectively. The bands describe the chance of being within one unit. They do not rank the size of every miss.
- `method` is `stepwise` for reference transitions and for successive estimated losses on one phosphorus center. It is `mixed` when an ordered sequence combines with another center, `independent` for unrelated estimates and `unsupported` when no site is recognized. For a multistep phosphorus group, `site.sequence` identifies the phosphorus atom by its one-based index.
- `forms` contains representative site labels, protonation flags, individual charges and total charge. With `images: true` an SVG is included where possible. Explicit site hydrogens or more than eight forms use labels only.
- `current.fractions` corresponds to `forms` in order. `current.dominant` is a zero-based index of a leading form. The panel’s dominant charge uses `current.chargeFractions`, which adds together all forms with the same net charge. Values are fractions from zero to one. `current.siteFractions` gives the protonated fraction of each modeled site.
- `curve` contains 141 samples from pH 0 to 14 inclusive. Each includes `pH`, `chargeFractions`, `meanCharge`, `logD`, `neutralFraction` and `logDWarning`. When logD is unavailable, `logD`, `neutralFraction` and `logDWarning` are all `null`. Read `issues` for the reason. A numerical logD may still carry a warning.
- The panel’s `chemica-ionization.csv` exports `pH`, `mean_charge`, `predicted_logD` and one fraction column per net charge. An empty logD cell means unavailable. Use `curve` if your application also needs the warnings or neutral fractions.

### Examples to verify an installation

Import each SMILES separately and call `editor.getIonization()` at the default pH of 7.4. The source tells you where a pKa came from. The method tells you how Chemica combined the sites.

| Input | Expected in 0.8.4 |
| --- | --- |
| Acetate · `CC(=O)[O-]` | Matches the acetic acid reference at 4.76. The predicted logD carries a warning. |
| 4-Nitrophenol · `Oc1ccc([N+](=O)[O-])cc1` | Fitted estimate of 7.1 with Medium confidence. |
| Methyl phosphate · `COP(=O)(O)O` | `stepwise` with two group estimates, 1.5 and 6.3. No reference match. |
| Phosphoethanolamine · `NCCOP(=O)(O)O` | `mixed` with two ordered phosphate losses and an independent amine, giving six forms. |
| Glycine · `NCC(=O)O` | Two reference values, 2.34 and 9.60. Charge fractions are available and logD is `null`. |
| Thiocyanic acid · `N#CS` | `unsupported` with a reason in `issues`. |
| Sodium acetate · `CC(=O)[O-].[Na+]` | The call rejects because the drawing contains disconnected fragments. Analyze the acetate ion alone. |

## Scientific scope

**Reference values.** The library contains selected aqueous dissociation constants for small molecules. For a base, pKa describes the conjugate acid. The [975 DataWarrior records](src/pka-aqueous.json) use published aqueous measurements at 15–35 °C from [Mansouri et al., Supplement 1](https://doi.org/10.6084/m9.figshare.9877349.v1) and names from [Supplement 3](https://doi.org/10.6084/m9.figshare.9877367.v1). The citation gives the acid or base training file and the source ID. The [55 separately curated entries](src/pka-data.js) include the original 44 compounds plus eleven new polyprotic references. Entries labeled DW use a family and numeric source ID when a verified name is unavailable. Sources include [OpenStax on carboxylic acids](https://openstax.org/books/organic-chemistry/pages/20-2-structure-and-properties-of-carboxylic-acids), [amines](https://openstax.org/books/organic-chemistry/pages/24-3-basicity-of-amines) and [amino acids](https://openstax.org/books/organic-chemistry/pages/26-1-structures-of-amino-acids), and a [table of acid dissociation constants at 25 °C](https://courses.lumenlearning.com/suny-introductorychemistry/back-matter/appendix-selected-acid-dissociation-constants-at-25c-2/). Sources can differ in rounding and experimental conditions.

The matcher neutralizes recognized sites on a copy and checks the complete molecular graph, including elements, charges, bond types and hydrogen counts. It recognizes equivalent nitro and phosphoryl drawings and both imidazole proton positions of histidine. It ignores stereochemistry. Other tautomers can miss a match. For a reference with multiple pKa values, the constants describe successive proton losses. The displayed atoms and drawings illustrate one representative sequence. Experimental macroscopic constants alone cannot determine individual site populations.

**Estimates.** The browser applies the group rules below, then uses a fitted correction for certain single-site amines, anilines, pyridines, phenols, thiols and carboxylic acids with at most 30 heavy atoms. Six ridge regressions fitted on 917 structures use substituent counts by bond distance. The larger series use robust weighting to limit the influence of outliers. Simple saturated carboxylic acids, unsupported environments and multiple sites keep the group rules.

**Experimental comparison.** The [0.8.4 report](test/pka-0.8.4.md) compares 352 reserved molecules with experimental pKa values. Chemica gave 351 estimates, of which 309 were within one unit. The original 256 paired estimates averaged 0.426 absolute error, down from 0.470. Additional examples include difficult sulfonamides. These single-site results do not establish accuracy for polyprotic molecules.

| Group | Type | Starting pKa before any fitted correction |
| --- | --- | --- |
| Carboxylic acid | acid | 4.8, or 4.2 on an aromatic ring. An alpha amino group gives 2.4, oxygen gives 3.9 and one, two or three halogens give 2.9, 1.4 or 0.6 |
| Sulfonic acid, phenol | acid | −1, 10 |
| Thiol | acid | 6.6 on an aromatic ring, otherwise 10.4 |
| Tetrazole N–H | acid | 4.9 |
| Triazole N–H | acid | 10 |
| Sulfonamide N–H | acid | 10.1 on an aromatic sulfonyl, 10.9 on an alkyl one; 11.4 with an alkyl group on N, 8.3 with an aromatic ring on N, 6.5 if that ring has a nitrogen next to the attachment, 5 next to a carbonyl |
| Phosphoric acid | acid | 2.1, 7.2, 12.3 |
| Phosphonic acid | acid | 2.4, 7.7; 1.8, 7.1 on an aromatic ring |
| Phosphate ester, diester | acid | 1.5, 6.3; 1.3 |
| Phosphonate ester, phosphinic acid | acid | 2.0; 3.0 |
| Ammonia, primary, secondary and tertiary amines | base | 9.3, 10.6, 10.8 and 9.8. An adjacent carbon bearing a carbonyl group gives 9.6 |
| Aromatic amine, pyridine-like N, imidazole | base | 4.6, 5.2, 6.9 |
| Guanidine | base | 13.6; 12.5 with an alkyl group |
| Amidine | base | 12.4; 11.6 on an aromatic ring |
| Pyrazole, thiazole, oxazole nitrogen | base | 2.5, 2.5, 0.8 |
| Triazole nitrogen | base | 2.5 (1,2,4), 1.2 (1,2,3) |
| Pyridazine, pyrimidine, pyrazine nitrogen | base | 2.3, 1.3, 0.6 |

Checked against a published value when they were added: [tetrazole](https://en.wikipedia.org/wiki/Tetrazole), guanidinium in the [UMass pKa table](https://owl.oit.umass.edu/departments/OrganicChemistry/appendix/pKaTable.html), phosphoric acid, phosphate esters and phosphonic acids in the [Williams compilation](https://warwick.ac.uk/fac/sci/chemistry/research/clark/clarkgroup/groupmeetings2010/pkas.pdf), and pyrazole, the triazole bases and the diazines in the [Tartu table of nitrogen heterocycles](https://analytical.chem.ut.ee/HA_UT/pKa_values_of_nitrogen_heterocycles.pdf). The sulfonamide, amidine, triazole N–H, thiazole, oxazole, phosphonate ester and phosphinic acid values are common textbook figures that were not checked against a source.

The group rules omit thiocyanic acid, cyanamides, ynamines, tetrazoles and tetrazines as bases, isoxazoles, triazines, guanidines and amidines that carry a carbonyl, an aromatic ring or another heteroatom on nitrogen (metformin, acylguanidines), sulfonamides without N–H, imides, hydroxamic acids and carbon acids.

**Equilibrium.** The model uses the [Henderson–Hasselbalch relation](https://openstax.org/books/organic-chemistry/pages/26-2-amino-acids-the-henderson-hasselbalch-equation-isoelectric-points). Each proton lost contributes `pH − pKa` to the log-base-10 weight relative to the fully protonated form. The program normalizes the weights and sums fractions at equal charge. It enumerates successive losses for measured steps. For estimates, it only permits the second or third proton loss on a phosphorus center after the preceding steps. Combinations across centers remain independent.

**Distribution.** The approximation is `logD = logP + log10(fraction with all sites uncharged)`. Chemica calculates neutral logP using its Wildman–Crippen implementation. The model assumes negligible partitioning of charged species and omits ion pairing. When the uncharged fraction falls below 1%, the panel displays a caution. In a comparison with 173 experimental logD measurements, the 76 flagged points had a mean absolute error of 2.49, compared with 0.54 on the other 97. This threshold is a warning heuristic. Compounds with acidic and basic sites, additional formal charges, or no recognized sites have no reported logD. A net charge of zero can still describe a zwitterion.

**Limits.** Use one connected small molecule, up to 300 drawn atoms and six detected sites. The model covers ordinary organic structures with H, C, N, O, F, P, S, Cl, Br and I. Remove counterions first. Reactions, metals, boron and silicon compounds, queries, isotopes, radicals, special bonds and several conjugated ring systems including caffeine are outside this model.

## Build and verify

To rebuild from source, run `npm ci`, `npm run build` and `npm run build:apex`. For distribution include `NOTICE-pka.txt` along with all other files in `dist/`.

For automated tests, use a Python virtual environment with Playwright, Chromium and RDKit.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r test/requirements-ci.txt
python3 -m playwright install chromium
npm run test:lock
npm run test:ionization
npm run test:pka
npm run test:logd
npm test
python3 apex_plugin/test/test.py
```

The ionization tests match all 1,030 reference structures, check 145,230 curve values against an independent equilibrium calculation and compare 1,013 neutral logP values with RDKit. They also check charged inputs, site assignments, unsupported structures, unchanged editor content, the dialog, plotting, CSV and screen widths down to 320 pixels. The separate `test:pka` benchmark measures estimate errors against experimental values after verifying that no reserved structure appears in the reference or training data. The `test:logd` benchmark checks both prediction coverage and absolute error against 231 shake-flask measurements.

To extend the original curated list, add a sourced neutral SMILES and ordered pKa values to `legacy` in `src/pka-data.js`. Regenerate the index with `python3 test/build-pka-index.py`, verify site assignments, update the test counts and rebuild. Follow the [data preparation steps](test/pka-0.8.4.md) to regenerate the additional records and coefficients. Python, NumPy and RDKit are only needed for development.
