# Chemica

Chemica is a browser-based chemical structure editor designed for seamless integration into web applications. It enables users to draw, edit, visualize, import, and export molecular structures and chemical reactions.

Built on Ketcher and Indigo WebAssembly, Chemica performs chemistry operations directly in the browser without requiring external chemistry services. It provides a JavaScript API compatible with common Marvin JS workflows and dedicated Oracle APEX plug-ins.
The drawing engine is [Ketcher](https://github.com/epam/ketcher) with Indigo (Apache 2.0). 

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
| `setDisplaySettings` | Works: `carbonLabelVisible`, `cpkColoring`, `implicitHydrogen`, `valenceErrorVisible`, `atomIndicesVisible` (numbering differs from Marvin), `chiralFlagVisible`, `backgroundColor`, `toolbars: 'reporting'` (view only). Other settings are accepted but do nothing, with a console warning |
| `setServices`, `license`, request interceptors | Accepted, nothing to do |
| `exportStructure` options `extra`, `hasUID` | Ignored, with a console warning |

Formats. Import: MOL and RXN (V2000, V3000), MRV, SMILES, CXSMILES, SMARTS, InChI, CML, CDXML, CDX, SDF, RDF, KET. Export: the same plus InChIKey, PNG, JPEG, SVG. Compound names are not supported.

### Racemic and either/or stereo

MOL V2000, RXN V2000, SDF, CML, plain SMILES, SMARTS and InChI cannot store "racemic" (`&`) or "one of two enantiomers" (`or`) groups: such a drawing would come back as one definite enantiomer. Exporting it in one of these formats, by code or from the Save dialog, shows a notice under the drawing and a console warning. Use `mol:V3`, `rxn:V3`, `mrv` or `cxsmiles` to keep them. To check before saving:

```js
const losses = await editor.getExportWarnings('mol');   // [] when nothing is lost
```

### Double bonds

A double bond whose E/Z geometry the source does not state, such as `CC=CC`, is drawn crossed and stays unspecified in every format. A stated geometry (`C/C=C/C`) is drawn and kept. This holds for SMILES, InChI and files without coordinates; in a file with coordinates the drawing states the geometry. A wavy bond likewise means "unknown" and never becomes a definite stereocenter.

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

3D structures (MRV and MOL) are redrawn in 2D with matching wedges. Enhanced stereo (`or`/`and`) is kept on atoms, also from 3D files, but not on hindered-rotation (atropisomer) bonds.
A carbon atom that donates a coordinate bond loses its implicit hydrogens on import; other donor atoms were not affected in the one case tested.
In a drawn reaction, put a `+` between separate reactants or products; without it they are exported as one molecule.

## Build and test

```
npm ci && npm run build
pip install rdkit playwright && playwright install chromium
npm run test:lock                          # lockfile covers macOS, Windows, Linux
npm test                                   # API, buttons and round trips
python3 test/fuzz.py <folder of .mol/.mrv> # damages files at random and checks the result
python3 test/corpus.py <folder of .mrv>    # your own files, compared by RDKit
```

`src/mrv.js` MRV and V3000 conversion · `src/validate.js` and `src/gate.js` checks on everything that is read or saved · `src/sdf.js` SDF records · `src/reaction.js` reaction roles · `src/service.js` engine wrapper · `src/sketch.js` editor API · `src/chemica.js` host library.

Chemica is not affiliated with Chemaxon or Certara; Marvin is their trademark. Keep the license files in `dist/` when you redistribute it.
