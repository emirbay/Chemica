# Chemica

A chemical structure editor for web pages that is called the same way as Marvin JS.
The drawing engine is [Ketcher](https://github.com/epam/ketcher) with Indigo (Apache 2.0). Everything runs in the browser, so no chemistry web services are needed.

## Try it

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

There is also a custom element, `<chemica-editor>`, with `getStructure(format)`, `setStructure(text)` and a `molchange` event.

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
| `importStructure`, `pasteStructure`, `exportStructure`, `isEmpty`, `clear`, `getSupportedFormats` | Works. A failed import rejects and leaves the drawing alone; damaged or cut-off files are errors, never an empty drawing. `clear()` cancels imports still in progress |
| `on` / `off`: `molchange`, `selectionchange`, `undo`, `redo`; `addMolImportListener` | Works |
| `getSelection`, `setSelection`, `addButton`, `addTemplate` | Works |
| `setHighlight` | Works with `indexes`; `uids` is rejected |
| `new marvin.ImageExporter(...).render()` | Works for PNG, JPEG and SVG |
| `ImageExporter.molToDataUrl()` / `mrvToDataUrl()` | **Not supported** (synchronous). Use `render()` |
| `new marvin.Sketch('id')` directly in a page | **Not supported**. Use `createEditor` |
| `setDisplaySettings` | Works: `carbonLabelVisible`, `cpkColoring`, `implicitHydrogen`, `valenceErrorVisible`, `atomIndicesVisible` (numbering differs from Marvin), `chiralFlagVisible`, `backgroundColor`, `toolbars: 'reporting'` (view only). Other settings are accepted but do nothing, with a console warning |
| `setServices`, `license`, request interceptors | Accepted, nothing to do |
| `exportStructure` options `extra`, `hasUID` | Ignored, with a console warning |

Formats. Import: MOL and RXN (V2000, V3000), MRV, SMILES, CXSMILES, SMARTS, InChI, CML, CDXML, CDX, SDF, RDF, KET. Export: the same plus InChIKey, PNG, JPEG, SVG. Compound names are not supported.

### Racemic and either/or stereo

MOL V2000, RXN V2000, SDF, CML, plain SMILES, SMARTS and InChI cannot store "racemic" (`&`) or "one of two enantiomers" (`or`) groups: such a drawing would come back as one definite enantiomer. Exporting it in one of these formats shows a notice under the drawing and a console warning. Use `mol:V3`, `rxn:V3`, `mrv` or `cxsmiles` to keep them. To check before saving:

```js
const losses = await editor.getExportWarnings('mol');   // [] when nothing is lost
```

### MRV limits

Text boxes, coloring, lone pairs and atom aliases are dropped, with a console warning for text boxes and aliases.
These are refused with an error, because dropping them would change the molecule:

- repeating groups (`MultipleSgroup`) and multicenter groups
- trivalent radicals, R-group definitions, and atom query properties other than atom lists
- several reactions in one document

3D structures are redrawn in 2D with matching wedges. Enhanced stereo (`or`/`and`) is kept on atoms but not on hindered-rotation (atropisomer) bonds.
A carbon atom that donates a coordinate bond loses its implicit hydrogens on import; other donor atoms were not affected in the one case tested.
In a drawn reaction, put a `+` between separate reactants or products; without it they are exported as one molecule.

## Build and test

```
npm install && npm run build
pip install rdkit playwright && playwright install chromium
npm test                                   # API and round trips
python3 test/corpus.py <folder of .mrv>    # your own files, compared by RDKit
```

`src/mrv.js` MRV and V3000 conversion · `src/reaction.js` reaction roles · `src/service.js` engine wrapper · `src/sketch.js` editor API · `src/chemica.js` host library.

Chemica is not affiliated with Chemaxon or Certara; Marvin is their trademark. Keep the license files in `dist/` when you redistribute it.
