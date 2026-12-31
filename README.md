# Chemica

Chemica is a browser-based chemical structure editor designed for seamless integration into web applications. It enables users to draw, edit, visualize, import, and export molecular structures and chemical reactions.

Built on Ketcher and Indigo WebAssembly, Chemica performs chemistry operations directly in the browser without requiring external chemistry services. It provides a JavaScript API compatible with common Marvin JS workflows and dedicated Oracle APEX plug-ins.
The drawing engine is [Ketcher](https://github.com/epam/ketcher) with Indigo (Apache 2.0).

## New in 0.11.3 · Proton lines and multiplets

Choose **1-Bromobutane → ¹H Proton → Load measured spectrum** in the [NMR demo](demo/index.html#nmr). Expand **Detected peaks** and click **1.4641** to inspect a sextet with an estimated spacing of 7.42 Hz. Amber candidates stay out of the comparison until selected. Export individual lines or selected groups.

The [same 54 experimental spectra](test/nmr-0.11.3.md) gave **67.14%** individual line recovery including review candidates, up from 39.46%. A few spectra account for most of the gain. Treat the [multiplet labels](NMR.md#identify-proton-multiplets) as suggestions.

## Measured NMR spectra

Choose **1-Bromobutane** in the [demo](demo/index.html#nmr) and select **Load measured spectrum**. Switch between **¹H** and **¹³C** to try either experimental trace. Open a processed 1D JCAMP-DX file, review detected peaks, drag to integrate a region and compare selected centres to the predicted positions. Each file is processed locally in the browser.

The [NMR guide](NMR.md#open-a-measured-spectrum) includes a worked example and the JavaScript API. The [validation report](test/nmr-0.11.2.md) covers 232 distinct measured traces, including missed lines, additional detections and a check of 136 integration regions.

## Overlapping NMR peaks

Choose **¹H overlap** or **¹³C overlap** in the [demo](demo/index.html#nmr). Open **Compare experimental shifts** and select **Use measured shifts**. Switch between **Adaptive** and **Distance only** to see which assignments changed. Both keep manual corrections and the same number of matched peaks.

On [the same experimental panels](test/nmr-0.11.1.md), Adaptive yielded 323 more compatible ¹³C assignments across 5,000 molecules. The ¹H gain was small and uncertain. See the [matching controls and examples](NMR.md#review-overlapping-peaks).

## Experimental NMR comparison

Open the [NMR tab](demo/index.html#nmr), choose **Ethyl acetate** and expand **Compare experimental shifts**. Try **Use CDCl₃ example** for ¹³C and ¹H, or import your own measured peak centres from CSV, TXT or the clipboard. Select a peak to find its atoms. Correct competing assignments and export a report with per-peak differences, MAE and RMSE.

Web apps can call `Chemica.compareNMR(prediction, measuredShifts)` directly. See [examples and input format](NMR.md#compare-experimental-shifts) and the [experimental validation](test/nmr-0.11.0.md) for the limits of automatic matching.

## 3D structure and conformers

Open the [3D tab](demo/index.html#3d) in the demo. Choose **Aspirin**, then **Aspirin crystal** to overlay the prediction on measured coordinates. Blue shows the prediction and orange shows the reference. Switch between **Suggested** and **Closest** to see which atoms moved. For your own comparison, load a 3D MOL or SDF with **Reference file**. See the [alignment guide](3D.md#compare-a-prediction-with-a-crystal) and [validation against independent calculations](test/conformers-0.10.3.md).

Choose **Octane** to try the local ML ranker, or **Butane** to compare three optimized shapes. Pick two atoms for a distance, or three for an angle with the vertex second. Rotate, zoom, switch between ball and stick and space filling, or export the current MOL or all retained conformers as SDF.

Choose **Sodium acetate** to inspect separate components. The space between them is arbitrary. For measured metal complexes use **Open 3D file** with a Cartesian MOL or SDF, such as the [gadolinium example](test/fixtures/gd-2010799.mol). Chemica reads those positions directly and leaves the drawing unchanged. The generator cannot predict metal coordination.

```js
// Live panel for a host page with a <div id="viewer"></div>
const viewer = Chemica.mount3D(document.getElementById('viewer'), editor);

// Or generate coordinates directly without mounting a viewer.
const shapes = await editor.generateConformers();
if (shapes) console.log(shapes.conformers[(shapes.mlOrder ?? shapes.diverseOrder)[0]].molfile, shapes.warnings);
```

The worker loads OpenChemLib and its parameter tables from `dist/conformers/` on demand. Automatic sampling tries 10–50 candidates depending on flexibility and size. For eligible molecules, **ML + diversity** suggests a first shape using an XGBoost model and crystal torsion statistics. You can also select **Diverse first** or **Lowest energy first**. Relative MMFF94 energies apply within one generated component. Unspecified stereochemistry can produce one possible configuration in the 3D export. See the [3D guide](3D.md) and [evaluation on 5,000 experimental crystals](test/conformers-0.10.2.md).

## Ionization and pKa

Use **Calculated Values** → **Ionization & pKa** in the editor or open [the Ionization & pKa tab of the demo](demo/index.html#ionization) on your local server. The panel detects acidic and basic groups, distinguishes 1,030 reference compounds from estimates and previews protonation, charge distribution and predicted logD across pH 0–14. All calculations run in the browser.

**[Version 0.8.4](CHANGELOG.md)** adds confidence ratings for fitted estimates, ordered proton losses on phosphate groups and a logD warning when less than 1% of a compound is uncharged. Mean absolute pKa error was 0.426 units on 256 compounds shared with the 0.8.3 benchmark and 0.516 on 95 additional compounds. See the [experimental validation report](test/pka-0.8.4.md) for results and limitations, or the [integration guide](IONIZATION.md) to add the panel to a web app.

## ¹H and ¹³C NMR

Open the [NMR tab](demo/index.html#nmr) beside Ionization & pKa. Choose **Ethanol** and switch to **¹H Proton**. The two predicted carbon-bound shifts account for 3H and 2H. The OH proton appears separately as exchangeable. Select a peak or assignment to locate its atoms. The reported counts come from the drawing. The predicted sticks omit splitting and measured intensities.

[Version 0.9.2](CHANGELOG.md) distinguishes alcohol, ether and ester environments in the ¹H fallback and adds a correction for aromatic protons. Try `OCCO` to see two equivalent OH sites share a 2H row. Selecting a solvent shows where the estimate uses pooled data. The [validation report](test/proton-0.9.2.md) gives mean absolute errors of 0.243 ppm on 86 molecules and 0.187 ppm on 300 additional molecules. The 3,950 training structures and both test panels come from the same archive.

**¹³C Carbon** remains the default. Choose **Acetone**, then select the methyl peak to see both equivalent carbons in the drawing. Drag across the spectrum to zoom, use **Full range** to reset it, or download the assignments as CSV. Each prediction shows its HOSE level and a qualitative confidence rating. The panel flags limited coverage of charged environments and explains when deuterium is treated as hydrogen.

**Version 0.9.3** adds local ridge regression to partial ¹³C HOSE matches. Paste `CCOc1ccc(Cl)c(O)c1` to see the signed corrections. On [5,000 withheld structures](test/nmr-0.9.3.md), mean absolute error fell from 2.705 to 1.858 ppm with unchanged coverage. Seven charged drawings still show separate experimental comparisons. Deploy the full `dist/` folder, including `nmr/13c-ridge.json.gz`. See the [NMR guide](NMR.md) for API and export details.

```js
const result = await editor.predictNMR({ nucleus: '1H' });
if (result) console.log(result.signals, result.unmatched);

// Optional live panel for a host page with a <div id="spectrum"></div>
const panel = Chemica.mountNMR(document.getElementById('spectrum'), editor, { nucleus: '1H' });
// Use panel.setNucleus('13C') to switch to carbon.
// Call panel.destroy() when the view closes.
```

The worker and the selected [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal) reference index load on demand from `dist/nmr/`. The dataset is distributed under the [nmrshiftdb2 Database License](data/nmr/LICENSE-nmrshiftdb2.txt). See [NMR.md](NMR.md) for the method, caveats, test command and deployment files.

## Try it

**[Live demo](https://chemica-modeler.netlify.app)**

Or run it locally:

```
npm start          # then open http://localhost:8080
```

It must be served over http(s); opening the HTML file directly does not work.

## Use it

Copy `dist/` to your web server, for example as `/chemica/`.

```html
<script src="/chemica/chemica.js"></script>
<div id="sketch" style="height:600px"></div>
<script>
  Chemica.createEditor('sketch').then(async (editor) => {
    await editor.importStructure('smiles', 'CC(=O)Oc1ccccc1C(=O)O');
    editor.on('molchange', async () => console.log(await editor.exportStructure('mrv')));
  });
</script>
```

It also works as a module, from the same folder:

```html
<script type="module" src="/chemica/chemica.js"></script>
<chemica-editor id="structure"></chemica-editor>
```

```js
import { createEditor } from '/chemica/chemica.mjs';
```

Chemica loads `editor.html` and `engine/` from the folder its own file is in. If a bundler such as Vite or webpack puts `chemica.mjs` into your own bundle, copy `dist` to your public files and pass that address: `createEditor('sketch', '/chemica/')` or `<chemica-editor base="/chemica/">`.

The custom element `<chemica-editor>` has `getStructure(format)`, `setStructure(text)` and a `molchange` event.

### Moving the editor in the page

Browsers reload an iframe when it is moved, for example into a dialog. `createEditor` and `<chemica-editor>` then restore the drawing, settings, buttons and listeners by themselves; only the undo history is lost. With your own `<iframe>` and `getEditor`, save the structure first and call `getEditor` again.

## Replace Marvin JS in an existing page

`dist/` has the same file names as a Marvin JS installation (`editor.html`, `editorws.html`, `js/marvinjslauncher.js`, `js/client/client.js`), and `chemica.js` defines the same globals. Either put `dist/` where the Marvin JS folder was, or change the paths. This code then runs unchanged:

```js
MarvinJSUtil.getEditor('#sketch').then((sketcher) => sketcher.exportStructure('mrv'));
ChemaxonMarvinJs.createEditor('sketch').then((editor) => editor.importStructure('mol', molfile));
```

If the page and the editor are on different domains, list the page's domain in `dist/js/origin.js`. Turn on gzip on the server: the first load is about 21 MB raw and about 5.5 MB compressed.

## Oracle APEX

Plug-ins for a structure editor item and for pictures in reports are in [`apex_plugin`](apex_plugin/README.md).

## Compatibility with Marvin JS

| Marvin JS | Status |
| --- | --- |
| `createEditor`, `getEditor`, `getPackage` | Works |
| `importStructure`, `pasteStructure`, `exportStructure`, `isEmpty`, `clear`, `getSupportedFormats` | Works. A failed import rejects and leaves the drawing alone; damaged or cut-off files are errors, never an empty drawing. The editor's own Open, paste and drop go through the same checks and show the reason under the drawing. `clear()` cancels imports still in progress |
| `on` / `off`: `molchange`, `selectionchange`, `undo`, `redo`; `addMolImportListener` | Works |
| `getSelection`, `setSelection`, `addButton`, `addTemplate` | Works |
| `setHighlight` | Works with `indexes`; `uids` is rejected |
| `new marvin.ImageExporter(...).render()` | Works for PNG, JPEG and SVG. Damaged files are refused, as in the editor |
| `ImageExporter.molToDataUrl()` / `mrvToDataUrl()` | **Not supported** (synchronous). Use `render()` |
| `new marvin.Sketch('id')` directly in a page | **Not supported**. Use `createEditor` |
| `setDisplaySettings` | Works: `carbonLabelVisible`, `cpkColoring`, `implicitHydrogen`, `valenceErrorVisible`, `atomIndicesVisible` (numbering differs from Marvin), `chiralFlagVisible`, `backgroundColor`, `toolbars` (see [Toolbars](#toolbars)). Chemica adds `hiddenButtons` and `viewOnly`. Other settings are accepted but do nothing, with a console warning |
| `setServices`, `license`, request interceptors | Accepted, nothing to do |
| `exportStructure` options `extra`, `hasUID` | Ignored, with a console warning |

Formats. Import: MOL and RXN (V2000, V3000), MRV, SMILES, CXSMILES, SMARTS, InChI, CML, CDXML, CDX, SDF, RDF, KET. Export: the same plus InChIKey, PNG, JPEG, SVG. Compound names are not supported.

`Chemica.version` is the version of the library, for example `"0.8.0"`.

### Toolbars

```js
const editor = await Chemica.createEditor('sketch', '/chemica/', { toolbars: 'simple', hiddenButtons: ['file', 'settings'] });
await editor.setDisplaySettings({ toolbars: 'reaction' }); // can be changed at any time
```

Also as `<chemica-editor toolbars="simple" hidden-buttons="file, settings">`, and as `<iframe src="/chemica/editor.html" data-toolbars="simple">` (same site only).

| `toolbars` | Shows |
| --- | --- |
| `standard` | Everything |
| `simple` | One structure: no reactions, R-groups, S-groups, query atoms, text or shapes. Not a Marvin JS name |
| `education` | As `simple`, with reactions, CIP labels and the 3D viewer |
| `reaction` | As `education`, with atom mapping |
| `markush` | R-groups, S-groups and query atoms, no reactions, text or shapes |
| `search` | Everything for queries, no text or shapes |
| `basicSearch` | As `simple`, with query atoms and bonds |
| `reporting` | Reactions, S-groups, text and shapes, no mapping, R-groups or query atoms |

The other names are those of Marvin JS. Its documentation does not say which buttons each layout has, so the contents are not the same button for button. `view3d` does not exist here; an unknown name shows everything, with a console warning.

`hiddenButtons` hides more, as a list or as text with commas. Groups: `reactions`, `mapping`, `graphics`, `query`, `file`. Buttons with a menu: `bonds`, `rgroup`, `arrows`, `reaction-mapping-tools`, `shapes`, `copies`. Buttons: `clear`, `open`, `save`, `paste`, `cut`, `undo`, `redo`, `arom`, `dearom`, `layout`, `clean`, `cip`, `check`, `analyse`, `explicit-hydrogens`, `miew` (3D viewer), `settings`, `help`, `about`, `fullscreen`, `hand`, `erase`, `chain`, `enhanced-stereo`, `charge-plus`, `charge-minus`, `sgroup`, `reaction-plus`, `text`, `images`, `template-lib`, `functional-groups`, `period-table`, `any-atom`, `extended-table`, `create-monomer`. The atoms on the right and the rings at the bottom cannot be hidden one by one.

Hiding a button also turns off its shortcut. It is there to keep the editor simple, not to forbid anything: files and pasted structures may contain all features, the right-click menu still offers query properties, and the letters `A` and `Q` still give query atoms. To refuse such drawings, use `validateStructure()`.

`viewOnly: true` shows the drawing without letting the user change it. Before 0.7.0 `toolbars: 'reporting'` did that, which was wrong: in Marvin JS it is a layout to draw with.

### Keyboard shortcuts

Press `?` or the Help button for the list, or call `editor.showShortcuts()`. Letters, digits, `+` and `-` go by what is printed on the key, so undo is Ctrl+Z on a QWERTZ keyboard too. Combinations with Alt go by the position of the key.

### Check Structure

The **Check Structure** button (Alt+S) looks for likely mistakes, marks the atoms in the drawing (red for errors, yellow for warnings) and lists the findings below it. Choosing a line selects its atoms. The list follows the drawing until it is closed. From code:

```js
const result = await editor.validateStructure();
// { valid: false,
//   errors: [{ atom: 2, atoms: [2], bonds: [], code: 'INVALID_VALENCE', message: 'Carbon (atom 2) has five bonds, which is not possible.' }],
//   warnings: [] }

await editor.validateStructure({ format: 'mol' });     // also: what would this format lose?
await editor.validateStructure({ show: true });        // also mark the atoms and open the list
await editor.validateStructure({ show: 'problems' });  // the same, but only if there are any
```

`valid` is false only if there are errors. Atoms are numbered from 1, as in `getSelection` and `setHighlight`; `atom` is the first of `atoms`, or null. Bonds are given as `"2-3"`. An empty drawing is valid; use `isEmpty()` to reject it.

| Code | Found when |
| --- | --- |
| **Errors** | |
| `INVALID_VALENCE` | An atom has more bonds than possible |
| `INVALID_AROMATICITY` | An aromatic ring cannot exist as drawn, or needs a hydrogen that is not stated |
| `DUPLICATE_ATOM_MAP` | A map number is used twice in a molecule, or twice on one side of a reaction |
| **Warnings** | |
| `UNUSUAL_VALENCE` | More bonds than usual, but in a place where that is normal: on a metal, on an atom bonded to a metal, or on a boron in a cage. None of these is a settled rule, so this is never an error |
| `UNUSUAL_CHARGE`, `RADICAL` | A charge that is rare for the element, equal charges on neighbours, an unpaired electron |
| `QUESTIONABLE_AROMATICITY` | A single aromatic ring without 4n+2 electrons |
| `UNDEFINED_STEREOCENTER`, `UNDEFINED_DOUBLE_BOND` | The configuration is not stated |
| `WEDGE_WITHOUT_STEREOCENTER` | A wedge bond that says nothing |
| `OVERLAPPING_ATOMS`, `OVERLAPPING_BONDS` | Atoms on top of each other, crossing bonds, an atom on a bond it does not belong to |
| `DISCONNECTED_FRAGMENT` | A separate organic part that does not look like a salt |
| `UNBALANCED_CHARGE` | The charges of separate parts do not add up to zero |
| `QUERY_FEATURE` | Query atoms or bonds: a search, not one compound |
| `THREE_D_COORDINATES` | The drawing has 3D coordinates and is shown as a flat projection. Stereochemistry and crossing bonds are then not checked, since both follow from the coordinates |
| `IMPORT_INFORMATION_LOST`, `EXPORT_INFORMATION_LOST` | Something in the opened file could not be kept, or the named format cannot store it |

Dative (coordination) and hydrogen bonds use up no valence, so a metal complex such as vitamin B12 is read as drawn. It finds likely mistakes, not all of them. It runs in the browser, so a database still needs its own validation.

### Molecular properties

The **Calculated Values** button (Alt+C) opens a panel under the drawing that follows it while you draw. From code:

```js
await editor.showProperties();       // open the panel; showProperties(false) closes it
const p = await editor.getProperties();
// { formula: 'C9H8O4', molecularWeight: 180.159, exactMass: 180.04226, charge: 0,
//   hBondDonors: 1, hBondAcceptors: 3, rotatableBonds: 2, logP: 1.31, tpsa: 63.6,
//   molarRefractivity: 44.71, heavyAtoms: 13, rings: 1, aromaticRings: 1, fractionCsp3: 0.11 }
```

`getProperties()` returns null for an empty drawing, and rejects for a reaction, R-groups, query atoms or an impossible valence.

| Property | Meaning |
| --- | --- |
| `formula`, `molecularWeight`, `exactMass` | Hill formula, average mass in g/mol, monoisotopic mass in Da |
| `charge`, `heavyAtoms`, `rings`, `aromaticRings` | Net charge; atoms other than hydrogen; smallest set of smallest rings |
| `hBondDonors`, `hBondAcceptors`, `rotatableBonds` | Lipinski-style counts |
| `logP`, `molarRefractivity` | Wildman–Crippen, J. Chem. Inf. Comput. Sci. 1999, 39, 868 |
| `tpsa` | Topological polar surface area over N and O, Ertl et al., J. Med. Chem. 2000, 43, 3714 |
| `fractionCsp3` | Carbons with four single bonds, as a fraction of all carbons |

The definitions follow RDKit, so the values can be compared with it; `test/api.py` checks that on a set of molecules. Three differences are expected: the masses use the engine's current IUPAC atomic weights, where RDKit has older ones (up to about 0.05 g/mol for heavy halogens); the exact mass of an ion is given without the electrons it lost, as mass spectrometry states it, and RDKit keeps them; and for symmetric cages RDKit counts one ring more, because it adds rings that are equal by symmetry. The values are calculated in the browser from the drawing alone, so logP and TPSA are estimates, like any prediction of this kind.

### Racemic and either/or stereo

MOL V2000, RXN V2000, SDF, CML, plain SMILES, SMARTS and InChI cannot store "racemic" (`&`) or "one of two enantiomers" (`or`) groups: such a drawing would come back as one definite enantiomer. Exporting it in one of these formats, by code or from the Save dialog, shows a notice under the drawing and a console warning. Use `mol:V3`, `rxn:V3`, `mrv` or `cxsmiles` to keep them. To check before saving:

```js
const losses = await editor.getExportWarnings('mol');   // [] when nothing is lost
```

### Double bonds

A double bond whose E/Z geometry the source does not state, such as `CC=CC`, is drawn crossed and stays unspecified in ordinary 2D exports. The 3D conformer panel warns when it chooses one possible geometry for an export. A stated geometry (`C/C=C/C`) is drawn and kept. This holds for SMILES, InChI and files without coordinates; in a file with coordinates the drawing states the geometry. A wavy bond likewise means "unknown" and never becomes a definite stereocenter.

Plain SMILES and SMARTS are written without the cis or trans of double bonds in rings of eight or more atoms. Exporting such a drawing shows a notice; use `cxsmiles`, `mol` or `mrv` to keep it.

### Aromatic N-H

An aromatic ring such as pyrrole, imidazole or pyridone does not show which nitrogen has the hydrogen, and most programs cannot read it from MOL or MRV. A drawing with such a ring is therefore written with single and double bonds in MOL, RXN, SDF, RDF and MRV. Other drawings, such as benzene and pyridine, are written as drawn.

### Atom map numbers

Map numbers are kept in every format that has them, SMILES included (`[CH3:1][CH2:2][OH:3]`), and when a 3D structure is flattened. In a 3D structure with more than 499 atoms they are dropped, with a console warning.

### SDF

Each record keeps its properties, and the parts of a salt stay in one record. Properties are not recalculated when a structure is edited, so a stored molecular weight can become outdated. A molecule drawn next to a single record becomes part of that record; next to several records it becomes a record of its own. Files added one after the other stay separate records, even if their properties are equal. In KET, records are told apart by an extra property, `chemica:record`. The name on the first line of a record is not kept, and only SDF (and KET) store properties.

### MRV limits

Text boxes, coloring, lone pairs and atom aliases are dropped, with a console warning for text boxes and aliases.
These are refused with an error, because dropping them would change the molecule:

- repeating groups (`MultipleSgroup`) and multicenter groups
- trivalent radicals, R-group definitions, and atom query properties other than atom lists
- several reactions in one document

3D structures (MRV and MOL) are redrawn in 2D with matching wedges.
One kind is not redrawn: a 3D structure with coordination or hydrogen bonds is shown as a projection of its own coordinates, because redrawing it makes the engine rewrite those bonds as charged covalent ones. The drawing then looks as it did in the file, and a warning says so.
Deuterium and tritium (`D`, `T`) count as hydrogen, so heavy water is a compound with a formula and a weight, not a query. Enhanced stereo (`or`/`and`) is kept on atoms, also from 3D files, but not on hindered-rotation (atropisomer) bonds.
A carbon atom that donates a coordinate bond loses its implicit hydrogens on import; other donor atoms were not affected in the one case tested.
In a drawn reaction, put a `+` between separate reactants or products; without it they are exported as one molecule.

## Build and test

```
npm ci && npm run build
python3 -m pip install -r test/requirements-ci.txt
python3 -m playwright install chromium
npm run test:lock                          # lockfile covers macOS, Windows, Linux
npm test                                   # API, buttons and round trips
npm run test:3d                           # 3D geometry, stereochemistry, viewer and exports
npm run test:ionization                   # pKa, protonation, charts and panel
npm run test:pka                          # 352 pKa measurements and historical comparison
npm run test:logd                         # 231 experimental shake-flask measurements
npm run test:proton                       # ¹H counts, BMRB comparisons and browser panel
npm run test:proton-literature            # ¹H measurements for 15 compounds in two solvents
npm run test:proton-experimental          # original 86 structures with ¹H assignments
npm run test:proton-experimental -- --fresh     # 300 additional structures
npm run test:proton-experimental -- --solvents  # use eligible reported solvents
npm run test:nmr                          # ¹³C HOSE and ridge models, browser panel
npm run test:nmr-comparison               # peak list import, matching, correction and browser tests
npm run test:nmr-comparison-validation    # 386 proton and 5,000 carbon structures
npm run test:nmr-benchmark                # 29 reference shifts and a survey of 40 drawings
npm run test:nmr-ions                     # 221 withheld net ions
npm run test:nmr-experimental             # 5,000 withheld structures with assigned shifts
python3 test/reference_molecules.py --workers 3  # separate structure round trips
python3 test/fuzz.py <folder of .mol/.mrv> # damages files at random and checks the result
python3 test/corpus.py <folder of .mrv>    # your own files, compared by RDKit
```

`src/mrv.js` MRV and V3000 conversion · `src/validate.js` and `src/gate.js` checks on everything that is read or saved · `src/check.js` Check Structure · `src/properties.js`, `src/smarts.js` and `src/aromatic.js` molecular properties · `src/sdf.js` SDF records · `src/reaction.js` reaction roles · `src/service.js` engine wrapper · `src/sketch.js` editor API · `src/chemica.js` host library.

The logP and polar surface area patterns in `src/properties.js` come from [RDKit](https://github.com/rdkit/rdkit) (BSD 3-Clause); see `LICENSE-rdkit.txt` in `dist`.

Chemica is not affiliated with Chemaxon or Certara; Marvin is their trademark. Keep the license files in `dist/` when you redistribute it.
