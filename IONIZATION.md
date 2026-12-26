# Chemica · Ionization and pKa

## Try the preview

The preview includes a built `dist/` directory. In the folder containing this file, run `node serve.mjs 8184` and open [the ionization demo](http://127.0.0.1:8184/demo/index.html#ionization). A static HTTP server is sufficient. The calculations and drawings run locally in the browser. Opening a source citation takes you to the publisher.

1. Start with aspirin. Click its pKa to put the two populations at 50% each. Move the pH slider or click the chart to see the predicted mean charge and logD change.
2. Under **Load example**, choose **Pyridine** and try the acidic and basic pH presets. Choose **Glycine** to see the net-zero form with two opposite charges.
3. Use **pKa library** under the panel to search 44 reference compounds by name or SMILES. Each record links to a source. Loading a compound or SMILES replaces the drawing in this demo. Adjusting pH leaves it intact.
4. Try **Estimate · ibuprofen** for a structure outside the library. Select the group name to locate the corresponding atom. **CSV** exports a row every 0.1 pH unit with mean charge, predicted logD when available and fractions for each net charge.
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
  console.log(result.sites, result.current, result.curve);
  // Call panel.destroy() before removing the host from a single-page app.
</script>
```

As an ES module, import `createEditor` and `mountIonization` from `/chemica/chemica.mjs`. An application can use the numerical API without mounting a panel.

| Call | Purpose |
| --- | --- |
| `await editor.getPkaReferences()` | Returns records with `name`, `smiles`, `pKa`, `citation` and `url`. |
| `await editor.getIonization({ pH: 7.4, images: true })` | Analyzes a copy of the drawing. The defaults are pH 7.4 and images off. |
| `await editor.showIonization()` | Opens the dialog. Pass `false` to close it. |
| `Chemica.mountIonization(hostElement, editor, { pH: 7.4 })` | Mounts a panel that follows structure changes. The controller exposes `getPH()`, `setPH(value)`, `refresh()` and `destroy()`. |

The analysis returns `null` for an empty drawing. Invalid pH, impossible valences and unsupported inputs reject with a message. A structure with no recognized group returns `method: 'unsupported'`, an empty curve, `current: null` and an explanation in `issues`. This result leaves open the possibility of ionization by another mechanism.

- `reference` is the matched record or `null`. Each entry in `sites` has a one-based `atom`, `group`, `type`, `pKa` and `source`.
- `forms` contains representative site labels, protonation flags, individual charges and total charge. With `images: true` an SVG is included where possible. Explicit site hydrogens or more than eight forms use labels only.
- `current.fractions` corresponds to `forms` in order. `dominant` is a zero-based index of a leading form. `chargeFractions` groups populations by net charge. Values are fractions from zero to one. `siteFractions` gives the protonated fraction of each modeled site.
- `curve` contains 141 samples from pH 0 to 14 inclusive. Each includes `pH`, `chargeFractions`, `meanCharge` and `logD`. Predictions should be interpreted alongside `issues`.

## Scientific scope

**Reference values.** The library contains selected aqueous dissociation constants for small molecules. For a base, pKa describes the conjugate acid. Each record includes its source in [pka-data.js](src/pka-data.js). Sources include [OpenStax on carboxylic acids](https://openstax.org/books/organic-chemistry/pages/20-2-structure-and-properties-of-carboxylic-acids), [amines](https://openstax.org/books/organic-chemistry/pages/24-3-basicity-of-amines) and [amino acids](https://openstax.org/books/organic-chemistry/pages/26-1-structures-of-amino-acids), and a [table of acid dissociation constants at 25 °C](https://courses.lumenlearning.com/suny-introductorychemistry/back-matter/appendix-selected-acid-dissociation-constants-at-25c-2/). Sources can differ in rounding and experimental conditions.

The matcher neutralizes recognized sites on a copy and checks the complete molecular graph, including elements, bond types and hydrogen counts. It ignores stereochemistry. Alternate tautomers can miss a match. For a reference with multiple pKa values, the constants describe successive proton losses. The displayed atoms and drawings illustrate one representative sequence. Experimental macroscopic constants alone cannot determine individual site populations.

**Estimates.** For unmatched structures the estimates use one value per functional group, with a few neighbor adjustments. Sites are treated independently. This can miss groups and give errors of two to three units for coupled sites, conjugated systems or strongly substituted molecules such as nitrophenols. The estimates have no established accuracy on an independent experimental dataset.

| Group | Type | Value used |
| --- | --- | --- |
| Carboxylic acid, sulfonic acid, phenol, thiol | acid | as in 0.8.0 |
| Tetrazole N–H | acid | 4.9 |
| Triazole N–H | acid | 10 |
| Sulfonamide N–H | acid | 10.1 on an aromatic sulfonyl, 10.9 on an alkyl one; 11.4 with an alkyl group on N, 8.3 with an aromatic ring on N, 6.5 if that ring has a nitrogen next to the attachment, 5 next to a carbonyl |
| Phosphoric acid | acid | 2.1, 7.2, 12.3 |
| Phosphonic acid | acid | 2.4, 7.7; 1.8, 7.1 on an aromatic ring |
| Phosphate ester, diester | acid | 1.5, 6.3; 1.3 |
| Phosphonate ester, phosphinic acid | acid | 2.0; 3.0 |
| Amines, anilines, pyridine, imidazole | base | as in 0.8.0 |
| Guanidine | base | 13.6; 12.5 with an alkyl group |
| Amidine | base | 12.4; 11.6 on an aromatic ring |
| Pyrazole, thiazole, oxazole nitrogen | base | 2.5, 2.5, 0.8 |
| Triazole nitrogen | base | 2.5 (1,2,4), 1.2 (1,2,3) |
| Pyridazine, pyrimidine, pyrazine nitrogen | base | 2.3, 1.3, 0.6 |

Checked against a published value when they were added: [tetrazole](https://en.wikipedia.org/wiki/Tetrazole), guanidinium in the [UMass pKa table](https://owl.oit.umass.edu/departments/OrganicChemistry/appendix/pKaTable.html), phosphoric acid, phosphate esters and phosphonic acids in the [Williams compilation](https://warwick.ac.uk/fac/sci/chemistry/research/clark/clarkgroup/groupmeetings2010/pkas.pdf), and pyrazole, the triazole bases and the diazines in the [Tartu table of nitrogen heterocycles](https://analytical.chem.ut.ee/HA_UT/pKa_values_of_nitrogen_heterocycles.pdf). The sulfonamide, amidine, triazole N–H, thiazole, oxazole, phosphonate ester and phosphinic acid values are common textbook figures that were not checked against a source.

Not estimated, and reported as having no recognized group: tetrazoles and tetrazines as bases, isoxazoles, triazines, guanidines and amidines that carry a carbonyl, an aromatic ring or another heteroatom on nitrogen (metformin, acylguanidines), sulfonamides without N–H, imides, hydroxamic acids and carbon acids.

**Equilibrium.** The model uses the [Henderson–Hasselbalch relation](https://openstax.org/books/organic-chemistry/pages/26-2-amino-acids-the-henderson-hasselbalch-equation-isoelectric-points). Each proton lost contributes `pH − pKa` to the log-base-10 weight relative to the fully protonated form. The program normalizes the weights and sums fractions at equal charge. It enumerates one form per successive loss for measured steps and all combinations for independent estimates.

**Distribution.** The approximation is `logD = logP + log10(fraction with all sites uncharged)`. Chemica calculates neutral logP using its Wildman–Crippen implementation. The model assumes negligible partitioning of charged species and omits ion pairing. Results can be especially uncertain at very high ionization. Compounds with acidic and basic sites, additional formal charges, or no recognized sites have no reported logD. A net charge of zero can still describe a zwitterion.

**Limits.** Use one connected small molecule, up to 300 drawn atoms and six detected sites. The model covers ordinary organic structures with H, C, N, O, F, P, S, Cl, Br and I. Remove counterions first. Reactions, metals, boron and silicon compounds, queries, isotopes, radicals, special bonds and several conjugated ring systems including caffeine are outside the scope of this preview.

## Build and verify

To rebuild from source, run `npm ci`, `npm run build` and `npm run build:apex`. The source patch omits generated distribution and plug-in files. The preview ZIP includes them.

For automated tests, use a Python virtual environment with Playwright, Chromium and RDKit.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install playwright rdkit
python3 -m playwright install chromium
npm run test:lock
npm run test:ionization
npm test
python3 apex_plugin/test/test.py
```

The ionization tests match the 44 reference structures, check 6,204 curve values against an independent equilibrium calculation and compare 27 neutral logP values with RDKit. They also check charged inputs, site assignments, unsupported structures, unchanged editor content, the dialog, plotting, CSV and screen widths down to 320 pixels. They verify implementation consistency. Experimental validation on unseen molecules remains separate.

To extend the library, add a sourced neutral SMILES and ordered pKa values in `src/pka-data.js`, run `python3 test/build-pka-index.py`, verify the site assignments, update the test counts and rebuild. RDKit is needed for regenerating the index and running tests only.
