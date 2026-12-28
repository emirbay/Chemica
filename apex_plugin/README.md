# Chemica plug-ins for Oracle APEX

For APEX 24.1 or later.

| File | Adds |
| --- | --- |
| `item_type_plugin_chemica_structure_editor.sql` | Page item **Chemica Structure Editor**: draw, edit and save a structure |
| `template_component_plugin_chemica_structure_image.sql` | Template component **Chemica Structure Image**: pictures in reports |

Status: the files were checked with a PL/SQL grammar and against real APEX exports, and the page code was tested in a browser with a stand-in for APEX. **They have not yet been imported into a real APEX instance.** Import them into a test application first.

## Limits

A page item holds the structure as text, up to 32,767 characters, which is the
VARCHAR2 limit for APEX session state. The editor accepts at most 300 atoms, and
even a 290-atom chain stays inside that limit in every format the plug-in
writes: 16 KB as MOL V3000, 27 KB as MOL V2000 and 32 KB as MRV. Ordinary
molecules are far smaller, around 1 to 2 KB. Choose MOL V3000 rather than MRV if
your structures are unusually large.

The plug-in does not use CLOB session state. Do not tick **Session State
Supports CLOB** on it: the value is read from the VARCHAR2 field, so a CLOB item
would arrive empty.

## Install

1. Copy the contents of `../dist` to your web server so that `/chemica/chemica.js` opens in the browser, on the same domain as APEX. The library is not inside the plug-ins because it is about 21 MB.
2. In your application open **Shared Components > Plug-ins > Import** and import both files.
3. If you used another folder, change **Chemica Folder URL**: for the editor in the plug-in's component settings, for the picture in its attributes. `#APP_FILES#chemica/` can be used if you upload the folder as static application files (untested).

## Editor item

Create a page item, set **Type** to *Chemica Structure Editor*, and use it like any other item.

| Setting | Meaning |
| --- | --- |
| Storage Format | MOL V3000 (default), MOL V2000, MRV or SMILES. SMILES does not keep the layout. Values in any of the formats are opened |
| SMILES Item | Optional item that receives the SMILES whenever the structure changes, by drawing or by `setValue()`. It is not touched when the page loads |
| Editor Height (px) | 500 by default |
| Page Items to Fill | Optional. One line per page item, as `P1_INCHIKEY = inchikey`. The value is an export format (`smiles`, `cxsmiles`, `inchi`, `inchikey`, `mol`, `mol:V3`, `mrv`, `sdf`) or a property (`formula`, `molecularWeight`, `exactMass`, `charge`, `hBondDonors`, `hBondAcceptors`, `rotatableBonds`, `logP`, `tpsa`, `molarRefractivity`, `heavyAtoms`, `rings`, `aromaticRings`, `fractionCsp3`). Use it to keep indexed columns beside the structure, for duplicate checks and filtering. `examples.sql` has the table, the validation and the queries |
| Toolbars | Which tools the editor offers: all of them (default), *Simple* for one structure, or one of the other layouts in the main README |
| Buttons to Hide | Optional, in addition: names separated by commas, such as `file, settings` |
| Check Structure | *Only with the button in the editor* (default), *Show problems, allow saving*, or *Show problems, do not save errors*. The last one keeps the old value and blocks the page until the errors are corrected. Warnings never block |

- **Racemic (`&`) and either/or stereo:** MOL V2000 and SMILES cannot store it. With one of these as storage format, such a drawing is not saved: the user gets an error and the page cannot be submitted. MOL V3000 and MRV have no such limit. The SMILES item receives CXSMILES for these drawings, for example `C[C@H](O)CC |&1:1|`.
- **CLOB columns:** edit the imported plug-in, tick **Session State Supports CLOB** under Standard Attributes, and save. Then set the item's **Session State > Data Type** to CLOB. Without this, values are limited to 32k (or 4k, depending on the database).
- **Read only** shows a picture, and the value is not submitted.
- The page cannot be submitted while a drawing is still being processed or cannot be saved. A stored value that cannot be opened is reported and left unchanged unless the user draws something new.
- After changing the drawing from code, wait for the call before you read or submit: `await editor.clear()` returns once the item is up to date. Until then the item reports itself as not valid.
- If code sets a value that is not a readable structure, the item reports itself as not valid until it gets a readable one, is cleared, or something is drawn. An unreadable value that was already stored is reported but does not block the page.
- **Page Items to Fill** writes the values when the drawing is changed, not when a stored row is opened, so a row nobody edits keeps what it was loaded with. A value the drawing cannot provide, such as properties of a reaction, leaves its item empty rather than stale. The same molecule drawn in different ways always gives the same InChIKey, which is what makes it usable as a duplicate check; a text comparison of the structure itself is not.
- **Check Structure** looks at a drawing when it changes. A structure with errors that was already stored is marked but does not block the page. The check runs in the browser, so add a server-side validation where the data must be safe.
- In JavaScript, `apex.item('P1_STRUCTURE').getValue()` and `.setValue('CCO')` work. For anything else: `chemicaApex.editor('P1_STRUCTURE').then((e) => e.exportStructure('png'))`.

## Pictures in reports

Set the report column's **Type** to *Chemica Structure Image* and choose the column under **Structure**. It accepts SMILES, MOL, RXN and MRV. Pictures are drawn when scrolled into view and again after a report refresh.

Where a column cannot use a template component, use this HTML expression, on a page that has one of the two plug-ins:

```html
<span class="chemica-image" data-structure="#SMILES!ATTR#" data-width="200" data-height="140" data-base="/chemica/"></span>
```

## If an import fails

Create the plug-in by hand under **Plug-ins > Create > From Scratch**:

- **Editor:** type *Item*, PL/SQL code from `src/render.plsql`, render procedure `render`, file `src/chemica-apex.js`, file URL `#PLUGIN_FILES#chemica-apex.js`. Attributes: application 1 = Folder URL; component 1 = Storage Format (`mol:V3` as default, `mol`, `mrv`, `smiles`), 2 = SMILES Item, 3 = Editor Height, 4 = Check Structure (`none`, `report`, `block`), 5 = Page Items to Fill, 6 = Toolbars (`standard`, `simple`, ...), 7 = Buttons to Hide.
- **Picture:** type *Template Component*, partial template from `src/image-template.html`, the same JavaScript file. Attributes: `STRUCTURE`, `WIDTH`, `HEIGHT`, `BASE_URL`.

## Change and rebuild

Edit the files in `src`, then run `npm run build:apex`. Test the page code with `python3 apex_plugin/test/test.py`.
