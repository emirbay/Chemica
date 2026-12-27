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

**Confidence** describes support for the match. The following rules use reference
observations and their standard deviation (SD). A missing SD means the spread
is unknown.

| Coverage of the drawing | High | Low | Medium |
| --- | --- | --- | --- |
| Whole molecule | At least 3 observations and SD ≤ 2 ppm | SD > 5 ppm | Other matches, including one observation |
| Partial | Level 4 or 5, at least 10 observations and SD ≤ 2 ppm | Level 2, fewer than 3 observations, missing SD or SD > 5 ppm | Other matches |

Whole-molecule coverage describes the query. The index does not identify
the compounds behind a match. At level 2, chloroform's central carbon reaches
all three chlorines. Acetate's methyl reaches only the adjacent carbon, so
that match is partial and Low. Its reference SD is also large at 6.21 ppm.

The [experimental validation](test/nmr-verification.md) found lower average
errors for better-supported matches. The ratings give no individual error
bound. No whole-molecule matches occurred in the disjoint test, so the
special rule for those matches still has limited evidence.

### Charged structures

Formal charges are preserved, including opposite charges in the same molecule. Charged environments have limited coverage, so the panel flags them and lists any unmatched atoms. No neutral analog is substituted. If some carbons are unmatched, the summary counts matched carbon atoms separately from equivalent groups.

Two exact ions have a separate **Experimental comparison**. These measurements refer to the named salts in the specified solvents. They are excluded from predicted sticks, confidence, match counts and CSV shifts.

- Methylammonium ion · [methylammonium iodide in DMSO-d₆, US 2025/0214937 A1](https://patents.google.com/patent/US20250214937A1/en) · 25.00 ppm
- Acetate ion · [sodium acetate in D₂O, NMIA QNMR006](https://www.lgcstandards.com/medias/sys_master/root/he9/h8d/11115651825694/COA_NMIAQNMR006_ST-WB-CERT-6905048-1-1-1/COA-NMIAQNMR006-ST-WB-CERT-6905048-1-1-1.PDF#page=4) · 181.4 and 23.1 ppm

The worker matches each ion by its complete structure with formal charges after removing explicit hydrogens. Deuterated inputs skip these two comparisons.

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

Use one connected organic molecule with up to 300 drawn atoms. The supported elements are H, C, N, O, F, Si, P, S, Cl, Br and I. Unsupported nuclei, disconnected fragments, reactions, queries, radicals, unsupported isotopes or elements, special bonds, impossible valences and carbon-free inputs reject with a message.

`Chemica.mountNMR(element, editor)` creates a live panel that follows drawing and selection changes. The returned controller exposes `refresh()` and `destroy()`. Module users can import `mountNMR` from `chemica.mjs`. The demo mounts the panel only when the tab is open. The first valid request starts a local Web Worker. The worker caches the reference index for subsequent drawings until the editor frame is closed or reloaded. Molecules stay in the browser.

## Deployment and data

Serve the full `dist/` tree over HTTP(S). Keep `nmr/worker.js`, `nmr/13c.json.gz` and the accompanying notices beside the rest of the distribution. Serve the worker as JavaScript. The index is gzip-compressed JSON, approximately 5.8 MB. Recent browsers support the required module workers and `DecompressionStream`. The worker can also read an index already decompressed by the web server.

The worker uses OpenChemLib and a carbon-only adaptation of [nmr-predictor 1.2.0](https://www.npmjs.com/package/nmr-predictor) with the [cheminfo carbon index](https://raw.githubusercontent.com/cheminfo-js/spectra/master/packages/nmr-predictor/data/nmrshiftdb2-13c.json). The packed [reference data](data/nmr/13c.json.gz) contain 309,329 HOSE environments from [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal) and are distributed under the [nmrshiftdb2 Database License](data/nmr/LICENSE-nmrshiftdb2.txt). Retain the attribution, license and access to the data when redistributing this feature. Review section 4.5 before integrating the predictor into another application. See the [notice](data/nmr/NOTICE.txt) for provenance.

The checked-in data support offline builds once dependencies are installed. To reproduce the index manually from the original downloaded JSON, run `node data/pack-nmr.mjs /path/to/nmrshiftdb2-13c.json`. The script checks the input digest, omits level 1, retains median, count and SD, and compresses the result.

## Tests

Run `npm ci` and `npm run build` first. The browser tests use Python Playwright and Chromium.

- `npm run test:nmr` decodes real HOSE fragments to check coverage at levels 2–5, then tests assignments, deuterium, charges, confidence, loading, selection and CSV in the browser.
- `npm run test:nmr-benchmark -- --csv benchmark.csv` checks 29 assigned shifts from [Gottlieb et al., Table 2](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=3) and surveys 40 drawings. Both sets are in [the benchmark script](test/nmr-benchmark.py). Omit the CSV option for a console report.
- `npm run test:nmr-holdout -- /path/to/nmrshiftdb2withsignals.sd holdout.csv` builds a temporary index with the experimental test structures excluded. The last argument is optional. The script also accepts a gzip-compressed SD file. It leaves the browser index unchanged.

See the [verification report](test/nmr-verification.md) for the data source, split, error measurements and limits.
