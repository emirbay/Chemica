# Chemica · ¹³C NMR

Run `npm start` and open [the NMR tab](http://127.0.0.1:8080/demo/index.html#nmr). It uses the same drawing as the other tabs. Try **Acetone** for equivalent methyl groups, **Benzene** for six equivalent carbons and **Aspirin** for closely spaced aromatic peaks.

## Interpretation

The spectrum shows predicted chemical shifts in parts per million (ppm). The axis decreases from left to right. Sticks have equal height. The chart does not model measured intensities, solvent peaks, coupling, line broadening or splitting. Choose a row to select the corresponding atoms. A peak shared by several groups selects all those groups. Drag to zoom, use the plus and minus buttons to zoom around the selected signal, or choose **Full range**.

Chemica builds a temporary atom-numbered copy of the drawing. It removes explicit hydrogens for matching and keeps the one-based editor indices for selection. OpenChemLib generates diastereotopic IDs to group equivalent carbons and HOSE codes describing increasingly large bonded environments. The worker tries levels 5 through 2 in descending order and returns the median shift of the first match. Different groups that happen to receive the same shift retain separate rows. An unmatched group has a blank shift in CSV and a dash in the panel.

**Refs** counts reference observations, which may include multiple equivalent carbons from the same structure. **SD** is their standard deviation in ppm. A single observation has no reported SD. A small SD, or even zero, does not establish accuracy on new molecules. Shorter matches can be much less specific. The library combines experimental conditions and solvents. The entered charge and bonding determine the match independently of the ionization slider. ¹³C labels are treated as ordinary carbon sites. For both D and [²H], the lookup uses ordinary H on a copy. The drawing retains the isotope. CH labels count D as H. The model omits isotope effects and C–D splitting.

### Level and confidence

**Level** identifies the matched OpenChemLib HOSE fragment. Its center carbon
is level 1, which Chemica skips for predictions. Level 2 includes the immediate
neighbors. Level 5 extends four bonds. A match has `saturated: true` when
every heavy atom in the drawing lies within `level - 1` bonds of that carbon.
The five-level cap alone says nothing about coverage.

For a partial match at level 2 or 3, the worker first looks for the same
HOSE code with additional information about the center and the atoms at the
edge of the fragment. It compares element, formal charge, hydrogen count,
aromaticity or π bonding, and the smallest ring size (8 or more is one
category). A refined median requires at least three distinct reference
structures. If none qualifies, the ordinary HOSE median remains available.

**Confidence** describes support for an assignment. We chose the rules using
615 CDCl₃ structures and evaluated them on a separate set of 5,000 assigned
spectra. They give no probability or individual error bound.

| Match | High | Medium | Low |
| --- | --- | --- | --- |
| Whole drawing | SD ≤ 2 ppm and support from three structures¹ | All other matches with SD ≤ 5 ppm or missing | SD > 5 ppm |
| Partial level 5 | SD ≤ 2 ppm and at least 3 observations | Other matches with SD ≤ 5 ppm or missing | SD > 5 ppm |
| Partial level 4 | SD ≤ 2 ppm and at least 10 observations | Other matches with SD ≤ 5 ppm or missing | SD > 5 ppm |
| Partial level 3 | Never | SD ≤ 2 ppm and at least 10 observations | All other matches |
| Partial level 2 | Never | Never | Always |

¹ New whole-drawing entries store a count of distinct structures. The original
index has only observation counts. In that case, High requires at least three
times as many observations as equivalent carbons in the group. This is a
proxy. Reaching every atom in the drawing does not identify the compounds
that supplied the observations.

Charged drawings and drawings with ambiguous relative stereochemistry
receive at most Medium. For multiple stereocenters with missing configurations,
Chemica maps a canonical copy back to the drawing to reduce layout dependence.
Draw explicit stereobonds wherever known. Individual assignments to prochiral
sites can still interchange under renumbering.

See the [0.8.2 validation report](test/nmr-0.8.2.md) for errors by rating,
the comparison against ordinary HOSE lookup and limitations.

### Charged structures

Formal charges are preserved, including opposite charges in the same molecule. Charged environments have limited coverage, so the panel flags them and lists any unmatched atoms. No neutral analog is substituted. If some carbons are unmatched, the summary counts matched carbon atoms separately from equivalent groups.

Seven charged drawings have a separate **Experimental comparison**. Chemica assigns the measurements to atom numbers even when there is no HOSE prediction. Measurements do not contribute to predicted sticks, confidence or match counts. The first two references are reported for the named salts.

- Methylammonium ion · [methylammonium iodide in DMSO-d₆, US 2025/0214937 A1](https://patents.google.com/patent/US20250214937A1/en) · 25.00 ppm
- Acetate ion · [sodium acetate in D₂O, NMIA QNMR006](https://www.lgcstandards.com/medias/sys_master/root/he9/h8d/11115651825694/COA_NMIAQNMR006_ST-WB-CERT-6905048-1-1-1/COA-NMIAQNMR006-ST-WB-CERT-6905048-1-1-1.PDF#page=4) · 181.4 and 23.1 ppm

Five further comparisons use assigned BMRB shifts in D₂O at pH 7.4 and 298 K, referenced to DSS. The names are the database sample names. Chemica links them to the indicated charged drawings for comparison at those conditions. For choline and betaine, the middle reported component represents a split resonance.

| Drawing | Sample | Observed ppm in carbon order, equivalent methyls listed once |
| --- | --- | --- |
| `[NH3+]CC(=O)[O-]` | [Glycine](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000089) | 44.133, 175.225 |
| `CCC(=O)[O-]` | [Propionic acid](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000179) | 12.890, 33.416, 187.747 |
| `C[NH+](C)C` | [Trimethylamine](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000224) | 47.359 |
| `C[N+](C)(C)CCO` | [Choline](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000285) | 56.584, 70.117, 58.325 |
| `C[N+](C)(C)CC(=O)[O-]` | [Betaine](https://bmrb.io/metabolomics/mol_summary/show_data.php?id=bmse000069) | 56.053, 68.839, 172.009 |

The complete drawing must match after explicit hydrogen removal, with the same formal charges. Deuterated drawings skip these comparisons. An isolated bracket carbon such as `[13C]` keeps zero valence on import and is outside the model. Ordinary methane and `[13CH4]` remain distinct from isolated carbon.

## JavaScript API

```js
const result = await editor.predictNMR({ nucleus: '13C' });
if (result) {
  for (const { atoms, type, ppm, level, confidence, observations, std } of result.signals) {
    console.log(atoms, type, ppm, level, confidence, observations, std);
  }
  console.log(result.unmatched, result.warnings, result.reference);
}
```

The call returns `null` for an empty canvas. The result includes `nucleus`, `method`, `source`, `carbonCount`, `signals` in descending ppm order, and `unmatched`. Atom IDs work directly with `editor.setSelection({ atoms })`. All API shifts and SD values are in ppm. A drawing with no matches returns an empty `signals` array.

Each predicted signal includes `confidence` as `low`, `medium` or `high`. Unmatched groups have no assigned confidence or level. The result also includes `deuterated`, `hasFormalCharge`, an array of `warnings` and an optional experimental `reference` (otherwise `null`). CSV includes `whole_molecule` (the `saturated` flag), `confidence`, `formal_charges_present` and `deuterium_as_hydrogen` alongside `hose_level`.

The result also includes `ambiguousStereo`. Each signal has `refined` and `structures` (distinct reference structures, or `null` for legacy records). Either a signal or an unmatched group can have `experimentalPpm`. The CSV adds `refined`, `reference_structures`, `experimental_ppm` and `experimental_source`. A blank `predicted_ppm` always means the model had no match.

Use one connected organic molecule with up to 300 drawn atoms. The supported elements are H, C, N, O, F, Si, P, S, Cl, Br and I. Unsupported nuclei, disconnected fragments, reactions, queries, radicals, unsupported isotopes or elements, special bonds, impossible valences and carbon-free inputs reject with a message.

`Chemica.mountNMR(element, editor)` creates a live panel that follows drawing and selection changes. The returned controller exposes `refresh()` and `destroy()`. Module users can import `mountNMR` from `chemica.mjs`. The demo mounts the panel only when the tab is open. The first valid request starts a local Web Worker. The worker caches the reference index for subsequent drawings until the editor frame is closed or reloaded. Molecules stay in the browser.

## Deployment and data

Serve the full `dist/` tree over HTTP(S). Keep `nmr/worker.js`, `nmr/13c.json.gz` and the accompanying notices beside the rest of the distribution. Serve the worker as JavaScript. The index is gzip-compressed JSON, approximately 6.9 MB. Recent browsers support the required module workers and `DecompressionStream`. The worker can also read an index already decompressed by the web server.

The worker uses OpenChemLib and a carbon-only adaptation of [nmr-predictor 1.2.0](https://www.npmjs.com/package/nmr-predictor) with the [cheminfo carbon index](https://raw.githubusercontent.com/cheminfo-js/spectra/master/packages/nmr-predictor/data/nmrshiftdb2-13c.json). The packed [reference data](data/nmr/13c.json.gz) contain 357,057 ordinary and 13,234 refined HOSE entries from [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal) and are distributed under the [nmrshiftdb2 Database License](data/nmr/LICENSE-nmrshiftdb2.txt). Retain the attribution, license and access to the data when redistributing this feature. Review section 4.5 before integrating the predictor into another application. See the [notice](data/nmr/NOTICE.txt) for provenance.

The checked-in data support offline builds once dependencies are installed. The [data preparation instructions](test/nmr-0.8.2.md#reproduction) explain how to reproduce the new entries, validation files and baseline.

## Tests

Run `npm ci` and `npm run build` first. The browser tests use Python Playwright and Chromium.

- `npm run test:nmr` decodes real HOSE fragments to check coverage at levels 2–5, then tests assignments, deuterium, charges, confidence, loading, selection and CSV in the browser.
- `npm run test:nmr-benchmark -- --csv benchmark.csv` checks 29 assigned shifts from [Gottlieb et al., Table 2](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=3) and surveys 40 drawings. Both sets are in [the benchmark script](test/nmr-benchmark.py). Omit the CSV option for a console report.
- `npm run test:nmr-experimental` evaluates the worker model with a separate reference index excluding 5,000 test molecules. `npm run test:nmr-ions` runs the independent 221-ion check. Both use pinned local data.
- `npm run test:nmr-holdout -- /path/to/nmrshiftdb2withsignals.sd holdout.csv` retains the earlier 615-structure comparison with plain HOSE. This is now a calibration set. The optional CSV path records the rebuilt index's results.

See the [current report](test/nmr-0.8.2.md) or [historical 0.8.1 results](test/nmr-verification.md).
