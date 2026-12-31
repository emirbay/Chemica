# Chemica · ¹H and ¹³C NMR

Run `npm start` and open [the NMR tab](http://127.0.0.1:8080/demo/index.html#nmr). Select **¹H Proton** or **¹³C Carbon** above the results. The demo remembers the selection while you switch tabs. Both nuclei use the same drawing. Try **Acetone** for equivalent methyl groups, **Benzene** for six equivalent carbons and **Aspirin** for closely spaced aromatic peaks.

Choose **How to read NMR results** at the bottom of the panel for a short guide to the fields in your current view. For a worked example of a multiplet, open the guide in **¹H Proton → Experimental**. Press **Esc** or select **×** to return to your spectrum.

## Open a measured spectrum

Choose **1-Bromobutane** in the demo. This opens **NMR → Experimental**. Select **¹H Proton** or **¹³C Carbon**, then **Load measured spectrum**. Each file is a real [nmrshiftdb2 measurement in CDCl₃](demo/spectra/NOTICE.txt). The example is fetched only when requested. For your own data choose **Open JCAMP-DX** or drop a file on the import area. You can inspect a trace without a drawing. Import the structure first if you plan to compare it, because editing the structure clears measurements for both nuclei.

- **Predicted** shows the original prediction and atom assignments.
- **Experimental** shows the measured intensities in orange, with decreasing ppm from left to right. Drag across a range to zoom, select a centre under **Detected peaks** to enlarge it, or choose **Full range** to reset.
- **Comparison** overlays predicted positions as blue sticks above the measured trace. Choose **Compare selected** after reviewing the detections. Select a stick, assigned peak or atom number to highlight the corresponding atoms. **Review pairs** jumps to the same assignment controls used for peak lists. The shifts determine the pairing. Heights and area ratios do not.

### Review the detected peaks

The main detector looks for positive maxima above both 1% of the largest excursion and six times the noise estimate. It estimates the baseline with a median and the noise with 1.4826 times the median absolute deviation. A fall and rise of half the threshold separates nearby maxima. Where the spacing permits, three neighboring samples refine each apex position. Try **Negative** or **Both** for inverted signals. Press **Detect** after changing a control.

For ¹H, **Adaptive** adds a second pass over local maxima. It looks for small shoulders on a stronger signal and checks for weaker lines in sparse spectra with a drifting baseline or broad peaks. It requires suitable uniform sampling, a known observation frequency and a usable noise estimate. **Fixed** reproduces 0.11.2. This detection setting is independent of the Adaptive pairing method in **Comparison**.

- **Amber rows** are additional candidates, initially unchecked. Their displayed height is signed local prominence, the smaller drop on either side of the line. Main rows show signed height relative to the median baseline. Select a ppm value to zoom in before including a candidate. Keep the main selection if the additional line looks like noise, a shoulder of an existing group or an impurity.
- **Join ≤ ppm** combines consecutive same-sign lines within 0.02 ppm in the proton panel. A centre is halfway between the outermost lines. The height comes from the strongest line. Review candidates are grouped separately. Use zero to see individual lines, the default for carbon.
- **Peaks CSV** saves the selected centres. For protons it includes the apparent pattern, J values, height basis and review status. **Lines CSV** saves every proton line, including unchecked candidates, with its parent centre and selection state. Reimport the selected centres to compare assignments. Importing every line separately can count one split signal several times.
- Compare up to 512 centres. Changing a selection or running detection again clears linked assignments. Switching views preserves manual corrections. **Clear comparison** keeps the trace. **Remove** discards the active trace, its integrals and linked comparison.

### Identify proton multiplets

Choose **1-Bromobutane → ¹H Proton → Load measured spectrum → Detected peaks**. The detector reports 20 lines. Six main groups use 19 lines. One additional local maximum at 1.8495 ppm sits beside the quintet and is left unchecked. Uncheck 7.2601 and 1.5469 ppm to compare the four main sample signals.

| Centre | Apparent pattern | Estimated J |
| ---: | --- | ---: |
| 3.4190 ppm | Triplet | 6.84 Hz |
| 1.8406 ppm | Quintet | 7.14 Hz |
| 1.4641 ppm | Sextet | 7.42 Hz |
| 0.9317 ppm | Triplet | 7.41 Hz |

Click **1.4641** to zoom to the sextet. Green ticks mark the measured lines. Chemica compares spacings and relative heights to simple first-order patterns. A singlet (s) is an isolated detected line. Doublets (d), triplets (t), quartets (q), quintets (quint), sextets (sext) and septets (sept) require approximately even spacing and compatible heights. A doublet of doublets (dd) needs two matching outer intervals and a distinct inner interval. Irregular or overlapping groups appear as **m**. An amber candidate has no pattern assignment.

The J estimate is the apparent line spacing in ppm times the observation frequency in MHz. A dd has two estimated couplings. Missing frequency leaves J blank. See the [OpenStax explanation of proton splitting](https://chem.libretexts.org/Bookshelves/Organic_Chemistry/Organic_Chemistry_%28OpenStax%29/13%253A_Structure_Determination_-_Nuclear_Magnetic_Resonance_Spectroscopy/13.06%253A_Spin-Spin_Splitting_in_H_NMR__Spectra). Unresolved lines, unequal couplings, exchange and overlapping signals can mimic another pattern. Check assignments against the trace and molecular environment.

**Try wider doublets up to 18 Hz** uses the normal 0.02 ppm grouping first. It then tests isolated pairs of similar-height singlets. Two unrelated peaks can also satisfy this rule, so the option starts off. Disable it to enter a different gap or see the individual lines. For ¹³C, try **Min height %** of 2 and uncheck the three peaks around 77 ppm in the demo.

On the [same archive](test/nmr-0.11.3.md), ¹H line recovery rose from 39.46% to 67.14% including the additional review candidates. The detector matched 186 of 269 recorded multiplet labels when the centre and pattern both had to agree. The default selected groups still recovered 422 of 499 assigned proton positions and 1,081 of 1,117 carbon positions. These measures answer different questions.

### Measure relative areas

Choose **Integrate** and drag from one baseline point to another, or enter the two ppm limits under **Integrals** and choose **Add area**. Chemica integrates the original signed intensities by the trapezoid rule, interpolates both endpoints and subtracts the straight line between them. Zooming only changes the display. Each region is independent, so overlapping ranges can count the same area more than once. **Areas CSV** includes the exact limits, signed area, first-region scale and relative area.

In the proton example, enter 3.48–3.36, 1.90–1.77, 1.52–1.40 and 1.00–0.86 ppm. Set **First area** to 2. The four ratios are approximately **2.00, 2.00, 1.99 and 3.06**. They are consistent with three CH₂ groups and one CH₃. Removing the first range changes the reference. A zero reference gives no ratio. Poor phasing, an uneven baseline, overlap or partial relaxation can change these values. Routine ¹³C areas should not be interpreted as carbon counts.

### Import limits and JavaScript API

Import a processed 1D ¹H or ¹³C JCAMP-DX text file up to 16 MiB, with 2 to 1,048,576 samples. Supported layouts include numeric XYPOINTS, XYDATA with numeric, packed signed or SQZ/DIF/DUP encoding, and a single real X/R NTUPLES channel. LINK containers must have one matching channel. Embedded peak tables and imaginary channels are ignored. Multidimensional data, raw FIDs, phase correction, Fourier transformation and automated solvent identification are outside this version.

The decoder returns descending ppm. A Hz axis requires the observe frequency in MHz. A supplied `.SHIFT REFERENCE` uses a one-based data point. Check the axis against a known reference, especially if the exporter rounded line positions. See the [JCAMP-DX NMR protocol](https://old.iupac.org/jcamp/protocols/dxnmr01.pdf) and [5.01 reference conventions](https://old.iupac.org/jcamp/protocols/dx5-01-corrected.pdf#page=6). A missing nucleus can be supplied by the caller or inferred from the selected tab, with a notice. A contradicting label is rejected.

```js
const text = await file.text()
const trace = Chemica.readNMR(text, { nucleus: '1H' })
const detection = Chemica.pickNMRPeaks(trace, {
  noise: 6, minPercent: 1, gap: 0.02, polarity: 'positive', detection: 'adaptive'
})
const main = detection.peaks.filter(p => !p.weak)
console.table(main.map(p => [p.ppm, p.multiplicity, p.couplingsHz]))
const region = Chemica.integrateNMR(trace, 3.48, 3.36)

const panel = Chemica.mountNMR(container, editor, { nucleus: '1H' })
panel.loadSpectrum(text)
console.log(panel.getSpectrumView(), panel.getSpectrum(), panel.getIntegrals())
```

Use `detection: 'fixed'` for the original line detector. The default is adaptive for ¹H and fixed for ¹³C. `lineCount` includes all individual maxima and `reviewLines` counts those contributed by the second pass. Each group has `members` containing the individual positions and heights. A truthy `weak` flag identifies a review candidate. For grouped primary proton signals, `multiplicity` is the pattern code and `couplingsHz` is an array, empty when no spacing can be reported. Pass `gap: 'auto'` to try wider doublets. `panel.getSpectrumPeaks()` returns copies of the current rows with a `selected` flag.

The three pure functions are also named exports of `chemica.mjs`. `trace.x` and `trace.y` are Float64 arrays. `detection.peaks` contains `ppm`, `height`, `index`, `lines`, `from` and `to`. The API defaults to ungrouped maxima for both nuclei. Pass `gap: 0.02` to reproduce the proton panel. `integrateNMR` returns `from`, `to`, `area` and `baseline`. The default baseline is `'linear'`, or pass `{ baseline: 'zero' }` to integrate without baseline subtraction.

`panel.setSpectrumView('predicted' | 'experimental' | 'comparison')` changes the view. With predictions ready and no existing peak list, choosing comparison uses the selected detections. `panel.getSpectrum()` and `panel.getIntegrals()` return copies. `panel.clearSpectrum()` removes the active trace. Files stay in browser memory. The two example files live under `demo/spectra/` and are optional for embedding the library.

## Compare experimental shifts

1. Choose **Ethyl acetate** in the [demo](demo/index.html#nmr). Select **¹³C Carbon** or **¹H Proton**. For the proton example, select **CDCl₃**.
2. Open **Compare experimental shifts** and choose **Use CDCl₃ example**. The [published shifts](https://doi.org/10.1021/jo971176v) are also available for acetone and benzene. The button loads the measured list. Solvent selection stays under your control.
3. Compare the predicted sticks above the axis with the orange measurements below. Select a stick or an atom number to locate that group in the drawing. Zoom by dragging across a crowded region. **Full range** restores all positions.
4. Inspect **Review** rows first. Choose a measured peak to lock the pair or **Unassigned** to leave the prediction out. Choose **Auto** to release one lock or **Reset assignments** to release all locks. The remaining peaks are paired again each time.
5. Download **Comparison CSV** for the current pairing, or **CSV** beside the title for the original prediction table.

### Review overlapping peaks

Choose **¹H overlap** or **¹³C overlap** in the demo, then **Compare experimental shifts → Use measured shifts**. The demo opens the appropriate nucleus. Select **All solvents** for the proton example. The archived proton record has no reported solvent.

Use the **Matching** menu to compare the same measurements, tolerance and locked rows.

- **Distance only** reproduces 0.11.0. It pairs as many signals as possible within tolerance, then minimizes the sum of absolute ppm differences.
- **Adaptive** starts with that pairing. For ¹³C, it weighs each deviation by the typical error at that signal's HOSE level. A strong local match can keep a nearby peak while a less certain prediction takes another. For ¹H, a logistic regression scores possible exchanges of two competing peaks. It skips tied estimates, unresolved rows and exchanges within the same parent. Both methods keep the same number of pairs.
- A blue **Distance only** note shows the earlier pairing when Adaptive changed a row. Both methods keep manual locks and exclusions. Check the original assignment in the menu before accepting a change. **Review** means more than one assignment is plausible within the chosen window.

For [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal) record 20170614, the predicted ¹H positions are 7.482 and 7.426 ppm. Distance only assigns 7.32 and 7.04 ppm. Adaptive exchanges those measurements, in agreement with the recorded atom groups. Both pairings have the same total absolute error for those two rows. A lower error alone cannot establish which assignment is right.

The ¹³C example uses record 21111, including two measurements at 137.3 and 137.5 ppm. The production index can include that structure. The [validation report](test/nmr-0.11.1.md) uses separate reference data and describes the limited evidence for a general ¹H improvement. Import one centre for each measured signal. The matcher cannot split a single unresolved line into multiple observations.

### Use your own measurements

Paste one chemical shift per line or a single row such as `4.12, 2.05, 1.26`. Use a decimal point and one centre per resonance. Individual lines of a multiplet would each count as a peak. Choose **Open CSV / TXT** or drop a file on the input. Multi-column tables need a header. For example, this file describes the three proton shifts of ethyl acetate.

```csv
nucleus,ppm
1H,4.12
1H,2.05
1H,1.26
```

The optional `nucleus` column must match the active tab on every row. Tables accept commas, tabs or semicolons and one shift field such as `ppm`, `shift`, `chemical_shift`, `measured_ppm` or `observed_ppm`. Other fields, including heights, are ignored. Blank lines and lines starting with `#` are skipped. A malformed row rejects the whole import and preserves the last successful comparison. Limits are 512 peaks, 128 KiB per file and −1000 to 1000 ppm per shift. For a processed spectrum, use the [JCAMP-DX importer](#open-a-measured-spectrum).

Each nucleus retains its own peak list while you switch nuclei or demo tabs. Changing the proton solvent recalculates suggestions and releases locks if predictions change. Editing the drawing clears both comparisons to avoid assigning old peaks to a new structure. Data stay in memory in the browser. **Clear comparison** removes the active list. Save your CSV before editing the drawing or reloading the page.

### Interpret the assignments

- The initial **Tolerance** is ±0.5 ppm for ¹H and ±5 ppm for ¹³C. Adjust it for your data. These are matching windows. They do not express prediction uncertainty.
- Both methods choose the greatest number of one-to-one pairs inside the window. **Review** marks competing candidates. The menu lists peaks in order of distance and gives the original peak number. Picking an automatic match for another row frees that row for reassignment. Release a locked peak before assigning it elsewhere.
- **Missing** means a predicted shift lacks a paired measurement. **Extra** lists unused measured peaks. **Outside** means you locked a pair beyond tolerance. **Tied** and **Pair** retain the underlying proton model's limitations. One measured centre can be used only once. Coincident measured values remain separate if you explicitly supply them more than once.
- **Δ** is predicted minus measured in ppm. **MAE** averages absolute differences and **RMSE** is the square root of the mean squared difference. They include all paired rows, including manually locked outliers. Each row counts once regardless of the number of equivalent atoms. With no matches both metrics are blank in CSV and shown as dashes. Exchangeable and unsupported groups without a predicted shift are omitted.
- **Automatic pairing can hide large errors or suggest the wrong atom.** Verify assignments against your experimental evidence before evaluating a model. The [validation report](test/nmr-0.11.0.md) compares automatic pairing with known labels. Agreement alone cannot establish identity, purity or stereochemistry.

### Compare in a web app

```js
await editor.importStructure('smiles', 'CCOC(=O)C');
const prediction = await editor.predictNMR({ nucleus: '1H', solvent: 'CDCl3' });
const measured = [4.12, 2.05, 1.26];
const report = Chemica.compareNMR(prediction, measured); // adaptive
const earlier = Chemica.compareNMR(prediction, measured, { matching: 'distance' });
console.log(report.reassigned, earlier.matched);
console.table(report.rows);
console.log(report.matched, report.mae, report.rmse);

const edited = Chemica.compareNMR(prediction, measured, {
  tolerance: 0.4,
  overrides: { 0: 0, 2: null },
});
```

`compareNMR` is also a named export of `chemica.mjs`. Pass the complete prediction plus an array of numbers or the text of a peak list. The call is synchronous and leaves the prediction and drawing unchanged. In `overrides`, keys are zero-based indices into `prediction.signals`. Values are zero-based indices in the original measured list. `null` explicitly excludes a row. In the example, the first prediction is locked to the first peak and the third remains unassigned. Assigning a peak twice throws an error.

Set `matching` to `'adaptive'` (default) or `'distance'` for either `compareNMR` or `panel.loadExperimental`. The result gives `matching` and `reassigned` (number of rows differing from distance matching). Each row has a boolean `reassigned` and a zero-based `distancePeakIndex`, which can be `null`. The comparison CSV adds `matching`, `reassigned`, `distance_peak` and `distance_ppm`. If prediction metadata are missing, the affected comparison can fall back to distance matching.

The result includes `rows`, `measured`, `matched`, `missing`, `extra` (unused peak indices), `ambiguous` (number of competing matches), `omitted` (groups without predictions), `tolerance`, `mae` and `rmse`. Each row provides `signalIndex`, `atoms`, `predicted`, `peakIndex`, `observed`, `delta`, `manual`, `outside`, `ambiguous` and `candidates`. Missing numeric values are `null`. Atom IDs and the signal and peak numbers shown in the CSV start at one.

After a mounted NMR panel shows predictions, use `panel.loadExperimental(measured, options)`, `panel.getComparison()` and `panel.clearExperimental()` for the active nucleus. The first two return copies of the comparison. `getComparison()` returns `null` while no comparison is active. `panel.hasExperimental()` also checks the other nucleus and any draft text.

## ¹H proton shifts

Load **Ethanol** and select **¹H Proton**. The CH₃ and CH₂ rows show the two predicted shifts. **Count** gives 3H and 2H. The OH row carries one exchangeable proton and no shift. Choose a row to locate the parent atoms, or select an atom to highlight all its assignments. Drag across a region of the descending ppm scale to zoom. **Full range** restores the axis.

- **Count** is the expected number of ¹H nuclei across the equivalent sites in that row. Stick heights are uniform. The diagram does not simulate integration areas, multiplets, coupling constants or line widths.
- **Pair** marks two estimated shifts from one CH₂ environment. For example, `C=CCl` has two 1H rows on its terminal carbon. Select either row to locate that carbon. The model cannot tell which hydrogen gives the higher shift. These are distinct chemical shifts, and the model omits scalar coupling.
- **Tied** marks distinct protons on the same carbon with insufficient support for a separation. They share a stick and retain individual rows. Equal estimates alone do not establish chemical equivalence.
- **Exchange** marks N–H, O–H and S–H groups. Equivalent donor atoms share a row. For ethylene glycol (`OCCO`), the CH₂ row accounts for 4H and the OH row accounts for 2H. Selecting the OH row highlights both oxygens. The two OH groups in `CC(O)CO` are distinct and appear separately. Observed shifts depend on sample conditions. The model counts them separately and omits their shifts. **No match** marks groups without reference support. A blank ppm in either case means unavailable.
- **Limited reference data** appears for a single observation in either nucleus. SD is unavailable. A ¹H match with one observation is Low. A ¹³C match covering the drawing can still be Medium.
- Explicit and implicit hydrogen contribute once. ²H and ³H remain attached but do not count as ¹H. Try `[2H]CO` for two carbon-bound protons and one OH, or `[2H]C(Cl)(Cl)Cl` for no observable ¹H. ¹³C labels are treated as ordinary carbon. Isotope effects are outside the model.

The predictor accepts a single connected organic molecule with no formal charges, up to 40 non-hydrogen atoms and 300 drawn atoms. It rejects salts, charged sites, reactions, queries, radicals and unsupported elements. It never adjusts the drawing to the pH slider. The model estimates **carbon-bound** ¹H only. Field, concentration, temperature and pH effects are outside the model.

### Selecting a solvent

**All solvents** pools the available records, including those without reported conditions. Select CDCl₃, DMSO-d₆, D₂O, CD₃OD, acetone-d₆ or CCl₄ to use that solvent where at least three training structures match the same environment. For ethanol in D₂O, the CH₂ estimate uses D₂O records while CH₃ falls back to pooled data. The label **Pooled** identifies the fallback. On the 86-structure panel, solvent selection had little effect on average error.

For a CH₂ pair, the summary counts the source of the midpoint. Each row also shows the source of the separation. The two sources can differ.

### How a proton estimate is made

Chemica maps a copy of the drawing, expands H and groups protons using OpenChemLib diastereotopic identifiers. It tries a bond pattern and a HOSE code at level 5, then at level 4. Level 3 uses the parent carbon and neighboring atoms. Bond patterns preserve ring sizes, hydrogen counts and bond types at the boundary. If nearby oxygen atoms are present on a saturated carbon, the level 3 fallback can distinguish C–OH, C–O–C(=O) and other C–O–C environments. The new patterns require at least three structures. The worker takes a median across structures. **Refs** counts the structures and **SD** shows the spread of their shifts in ppm.

For aromatic C–H sites the worker can adjust the median with a ridge regression using nearby atoms, bonds, ring sizes and substituents. The row shows the signed correction. Refs, SD and the confidence band describe the underlying reference match. The fitted coefficients pool solvents even when the median uses a specific solvent. The corrected shift can be less accurate on an individual molecule.

For a pair, these statistics refer to the midpoint. At least three different structures with paired measurements must support the estimated separation. The broadest neighbor patterns cannot supply a separation. The [validation report](test/proton-0.9.2.md) explains the structure filters, confidence bands and performance on published measurements.

Low covers level 3 for the shift or separation, unresolved pairs, a single structure or SD above 0.45 ppm. High requires level 5, at least three structures, SD up to 0.25 ppm and no flagged ambiguity. Unordered pairs are capped at Medium. Other matches are Medium. The bands describe support across similar environments. A single result can have a larger error.

### Using ¹H in a web app

```js
await editor.importStructure('smiles', 'CCO');
const result = await editor.predictNMR({ nucleus: '1H', solvent: 'D2O' });
if (result) {
  console.log(result.protonCount, result.signals, result.exchangeable, result.unmatched);
}
const panel = Chemica.mountNMR(document.getElementById('spectrum'), editor, { nucleus: '1H' });
panel.setSolvent('D2O');
console.log(panel.getNucleus(), panel.getSolvent());
panel.setNucleus('13C');
// Call panel.destroy() before removing the host.
```

The API returns `null` for a blank drawing. Unsupported inputs reject with a message. The result separates `signals`, `unmatched` and `exchangeable`. Add their `count` values to recover `protonCount`. Each row has an `id` within the result, one-based parent `atoms`, any explicit `hydrogens`, `type`, `status`, `exchangeable` and `unresolved`. Use `id` to distinguish rows sharing the same parent. Predicted rows add `ppm`, `level`, `refined`, `observations`, `structures`, `std` and `confidence`. The result also carries `warnings`, `deuterated`, `tritiated` and `ambiguousStereo`. The panel's `chemica-1h.csv` keeps all rows. Unavailable shifts, confidence and statistics are blank.

Use `all` (default), `CDCl3`, `DMSO-d6`, `D2O`, `CD3OD`, `acetone-d6` or `CCl4` for `solvent`. The same options work in `Chemica.mountNMR`. An invalid ¹H solvent rejects the request. The response includes the requested `solvent` and the number of predicted rows with a specific solvent match in `solventMatches`. Each predicted row has `solventUsed`, with `all` for pooled estimates.

Rows with `unordered: true` include `pairGap` in ppm, `pairStructures`, `pairLevel` and `pairSolvent`. When a pair has explicit H atoms, both rows list the same candidate H indices. Use `count` for integration. The CSV adds `requested_solvent`, `solvent_used`, `unordered_pair`, `pair_gap_ppm`, `pair_structures`, `pair_level` and `pair_solvent`.

For ¹H, `method` is `HOSE+ridge` when the aromatic correction applies to at least one row. Otherwise it is `HOSE`. Corrected rows expose `referencePpm` and `aromaticCorrection` in ppm. Adding them gives `ppm`. Where the oxygen fallback applies, `oxygenEnvironment` describes the matched pattern as `OH`, `ether`, `acyl` or `other`. Multiple oxygen labels are sorted and joined with `+`. These labels identify the local bonding pattern.

The ¹H CSV appends `aromatic_reference_ppm`, `aromatic_correction_ppm` and `oxygen_environment`. Both CSV files append `limited_reference`. It is true for one observation and blank for rows without estimates. Use `row.observations === 1` in the API.

## ¹³C carbon shifts

The spectrum shows predicted chemical shifts in parts per million (ppm). The axis decreases from left to right. Sticks have equal height. The chart does not model measured intensities, solvent peaks, coupling, line broadening or splitting. Choose a row to select the corresponding atoms. A peak shared by several groups selects all those groups. Drag to zoom, use the plus and minus buttons to zoom around the selected signal, or choose **Full range**.

Chemica builds a temporary atom-numbered copy of the drawing. It removes explicit hydrogens for matching and keeps the one-based editor indices for selection. OpenChemLib generates diastereotopic IDs to group equivalent carbons and HOSE codes describing increasingly large bonded environments. The worker tries levels 5 through 2 in descending order and uses the median shift of the first match as its starting point. Different groups that happen to receive the same shift retain separate rows. An unmatched group has a blank shift in CSV and a dash in the panel.

**Refs** counts reference observations, which may include multiple equivalent carbons from the same structure. **SD** is their standard deviation in ppm. A single observation has no reported SD. A small SD, or even zero, does not establish accuracy on new molecules. Shorter matches can be much less specific. The library combines experimental conditions and solvents. The entered charge and bonding determine the match independently of the ionization slider. ¹³C labels are treated as ordinary carbon sites. For both D and [²H], the lookup uses ordinary H on a copy. The drawing retains the isotope. CH labels count D as H. The model omits isotope effects and C–D splitting.

### Ridge correction

In **¹³C Carbon**, try `CCOc1ccc(Cl)c(O)c1`. Six aromatic rows show a signed change from the reference median. For example, the carbon at atom 4 starts at 161.80 ppm and receives a −2.27 ppm correction, giving 159.53 ppm. Hover over the row or download the CSV to see the starting value.

The worker uses the carbon’s bonds, neighboring elements, hydrogen counts and rings to estimate a shift. It blends this estimate with the HOSE median for some partial matches at levels 2–4. A shallower match usually gives the estimate more weight. The shift can move by up to 30 ppm. Whole-drawing, High and level 5 matches keep the median. Charged structures use HOSE alone. A missing match stays unassigned.

**Refs**, **SD**, **Level** and **Confidence** still describe the underlying reference match. The model pools solvents and uses the 2D molecular graph. The [0.9.3 validation report](test/nmr-0.9.3.md) explains training, limits and accuracy on 5,000 held-out structures.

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

Compare [current errors by rating](test/nmr-0.9.3.md) with the [earlier HOSE results](test/nmr-0.8.2.md).

### Charged structures

Formal charges are preserved, including opposite charges in the same molecule. Charged environments have limited coverage, so the panel flags them and lists any unmatched atoms. No neutral analog is substituted. If some carbons are unmatched, the summary counts matched carbon atoms separately from equivalent groups.

Seven charged drawings have a separate **Published reference** section. Chemica assigns the measurements to atom numbers even when there is no HOSE prediction. Measurements do not contribute to predicted sticks, confidence or match counts. The first two references are reported for the named salts.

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

### ¹³C JavaScript API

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

The ¹³C `method` is `HOSE+ridge` when any row changes, otherwise `HOSE`. On adjusted signals, `referencePpm` holds the initial median, `ridgeCorrection` gives the signed change, and `ridgeFamily` identifies the model. `ppm` always gives the final prediction. The CSV appends `reference_ppm` for each match, plus `ridge_correction_ppm` and `ridge_family` on adjusted rows. The separate `refined` flag refers only to the HOSE edge comparison.

Each predicted signal includes `confidence` as `low`, `medium` or `high`. Unmatched groups have no assigned confidence or level. The result also includes `deuterated`, `hasFormalCharge`, an array of `warnings` and an optional experimental `reference` (otherwise `null`). CSV includes `whole_molecule` (the `saturated` flag), `confidence`, `formal_charges_present` and `deuterium_as_hydrogen` alongside `hose_level`.

The result also includes `ambiguousStereo`. Each signal has `refined` and `structures` (distinct reference structures, or `null` for legacy records). Either a signal or an unmatched group can have `experimentalPpm`. The CSV adds `refined`, `reference_structures`, `experimental_ppm` and `experimental_source`. A blank `predicted_ppm` always means the model had no match.

Use one connected organic molecule with up to 300 drawn atoms. The supported elements are H, C, N, O, F, Si, P, S, Cl, Br and I. Unsupported nuclei, disconnected fragments, reactions, queries, radicals, unsupported isotopes or elements, special bonds, impossible valences and carbon-free inputs reject with a message.

`Chemica.mountNMR(element, editor)` creates a live panel that follows drawing and selection changes. The returned controller exposes `getNucleus()`, `setNucleus(value)`, `getSolvent()`, `setSolvent(value)`, `refresh()` and `destroy()`. Both the panel and `predictNMR()` default to `13C`. Module users can import `mountNMR` from `chemica.mjs`. The demo mounts the panel on first opening the tab and retains it while there is experimental input. Each nucleus starts its own local Web Worker on its first valid request and caches its reference index until the editor frame is closed or reloaded. Molecules stay in the browser.

## Deployment and data

Serve the full `dist/` tree over HTTP(S). Keep `nmr/worker.js`, `nmr/13c.json.gz`, `nmr/13c-ridge.json.gz`, `nmr/1h.json.gz` and the accompanying notices beside the rest of the distribution. Serve the worker as JavaScript. The indexes are gzip-compressed JSON. The ¹³C index is approximately 6.9 MB, the [ridge coefficients](data/nmr/13c-ridge.json.gz) add 172 KiB and the [¹H index](data/nmr/1h.json.gz) is about 668 KiB. Deploy the worker and the version 3 proton index together. Recent browsers support the required module workers and `DecompressionStream`. The worker can also read an index already decompressed by the web server. If the ridge file is missing or invalid, the worker returns HOSE results with a warning and retries on the next uncharged ¹³C request.

The worker uses OpenChemLib and a carbon-only adaptation of [nmr-predictor 1.2.0](https://www.npmjs.com/package/nmr-predictor) with the [cheminfo carbon index](https://raw.githubusercontent.com/cheminfo-js/spectra/master/packages/nmr-predictor/data/nmrshiftdb2-13c.json). The packed [reference data](data/nmr/13c.json.gz) contain 357,057 ordinary and 13,234 refined HOSE entries from [nmrshiftdb2](https://nmrshiftdb.nmr.uni-koeln.de/portal) and are distributed under the [nmrshiftdb2 Database License](data/nmr/LICENSE-nmrshiftdb2.txt). Retain the attribution, license and access to the data when redistributing this feature. Review section 4.5 before integrating the predictor into another application. See the [notice](data/nmr/NOTICE.txt) for provenance.

The checked-in data support offline builds once dependencies are installed. The [data preparation instructions](test/nmr-0.8.2.md#reproduction) explain how to reproduce the new entries, validation files and baseline.

## Tests

Run `npm ci` and `npm run build` first. The browser tests use Python Playwright and Chromium.

- `npm run test:nmr-spectrum` checks the decoder, detection, integration and browser workflow on both nuclei. See the [proton lines and multiplets report](test/nmr-0.11.3.md) for the optional full archive test.
- `npm run test:nmr-comparison` checks automatic and manual matching, importing, downloads, linked selection and mobile layouts.
- `npm run test:nmr-comparison-validation` checks the frozen experimental panels. See the [adaptive comparison report](test/nmr-0.11.1.md) for CSV output, scoring rules and reproduction.
- `npm run test:proton` checks grouping, explicit H, isotopes, ten BMRB comparisons, API compatibility, downloads, linked selection, mobile layout and recovery after a failed load.
- `npm run test:proton-literature` checks 22 sites in two solvents against [Gottlieb et al., Table 1](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=2).
- `npm run test:proton-experimental` scores the original 86 structures. Append `-- --solvents` to request the recorded solvent or `-- --fresh` to test 300 additional structures. See [¹H results and reproduction](test/proton-0.9.2.md).
- `npm run test:nmr` decodes real HOSE fragments to check coverage at levels 2–5, then tests assignments, deuterium, charges, confidence, loading, selection and CSV in the browser.
- `npm run test:nmr-benchmark -- --csv benchmark.csv` checks 29 assigned shifts from [Gottlieb et al., Table 2](https://research.cbc.osu.edu/mcgrier.1/wp-content/uploads/2014/12/nmr-shifts.pdf#page=3) and surveys 40 drawings. Both sets are in [the benchmark script](test/nmr-benchmark.py). Omit the CSV option for a console report.
- `npm run test:nmr-experimental` evaluates the worker model with a separate reference index excluding 5,000 test molecules. `npm run test:nmr-ions` runs the independent 221-ion check. Both use pinned local data.
- `npm run test:nmr-holdout -- /path/to/nmrshiftdb2withsignals.sd holdout.csv` retains the earlier 615-structure comparison with plain HOSE. This is now a calibration set. The optional CSV path records the rebuilt index's results.

See the [current ¹³C report and fitting instructions](test/nmr-0.9.3.md), [0.8.2 HOSE baseline](test/nmr-0.8.2.md) and [historical 0.8.1 results](test/nmr-verification.md).
