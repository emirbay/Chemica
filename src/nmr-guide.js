// This footer sits outside the prediction results so a file alone has help too.
const predictionNotes = `<details id="model-notes"><summary>Prediction method and reference data</summary>
      <div id="proton-help" hidden>
        <p>Count gives the number of ¹H nuclei in the drawing for this row. It includes equivalent atoms. Equivalent OH, NH and SH sites share a row. The sticks mark predicted shifts. They do not simulate measured areas, line shapes or splitting.</p>
        <p>Protons on the same carbon can be distinct. Rows with the same predicted shift share a stick. OH, NH and SH positions can exchange in solution and have no assigned shift here.</p>
        <p>A pair shows two shift estimates with no assignment to a specific hydrogen. Tied rows share a shift when fewer than three structures support a separation.</p>
        <p>Selecting a solvent uses its median when at least three structures match the same environment. Pooled estimates combine all available data, including unknown solvents. For a pair, the midpoint and separation are checked independently.</p>
        <p>Levels 5 and 4 use HOSE codes and local bond patterns. Level 3 uses the parent carbon and neighboring atoms. Refs counts distinct training structures. SD is the spread of their shifts in ppm.</p>
        <p>Aromatic C–H rows can include a correction from a regression fitted to ring and substituent patterns across solvents. Refs and SD describe the reference shift before correction. CSV includes both values.</p>
        <p>High needs a level 5 match with at least three structures, SD up to 0.25 ppm and specified stereochemistry. Unordered pairs reach at most Medium. Level 3, a single structure, unresolved shifts or SD above 0.45 ppm give Low. Other matches are Medium.</p>
      </div>
      <div id="carbon-help">
      <p>Each row groups equivalent carbons. Different groups can share a predicted shift. All sticks have equal height. Peak intensities and splitting are outside this model.</p>
      <p>HOSE codes describe each carbon’s bonded surroundings. Chemica starts with the median shift from the most specific matching environment. Refs counts observations. SD is their spread in ppm, available for two or more observations. It does not measure prediction accuracy.</p>
      <p><b>Level</b> ranges from 2 to 5. Level 1 is the carbon itself. Level 2 includes its immediate neighbors, and level 5 extends four bonds. “Whole molecule” means the matched fragment contains every heavy atom in this drawing. It does not identify which compounds supplied the observations.</p>
      <p>At levels 2 and 3 Chemica can refine partial matches by checking hydrogen counts, bonding, charge and ring size at the edge of the fragment. This requires at least three distinct reference structures.</p>
      <p><b>Ridge correction</b> shows how much a regression model changed the reference median using the surrounding bonds and rings. It applies to some partial matches at levels 2–4 on uncharged structures. Level, Refs, SD and confidence describe the HOSE match.</p>
      <p><b>Low</b> includes all matches with SD above 5 ppm and partial level 2 matches. Partial level 3 matches are Low unless at least 10 observations have SD up to 2 ppm.</p>
      <p><b>High</b> requires SD up to 2 ppm and at least 3 observations at level 5 or 10 at level 4. For whole molecules it requires support from at least three structures, estimated from equivalent carbons if needed. Charged drawings and ambiguous relative stereochemistry are capped at Medium.</p>
      <p>Other matches are <b>Medium</b>. Small reference sets can have unknown spread. These ratings describe average performance across groups of matches.</p>
      </div>
      <p><b>Limited reference data</b> means only one observation supports the shift. There is no measured spread. Confidence rules differ between ¹H and ¹³C.</p>
      <p>Predictions use the structure as drawn, independently of the pH slider.</p>
      <p><a id="data" download>Download the reference index</a> · JSON, gzip</p>
    </details>`;

export const guideMarkup = `
<div class="foot">
  <button type="button" id="guide-link" aria-haspopup="dialog" aria-controls="nmr-guide">
    <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 5Q6 2 2 4v12q4-2 8 1 4-3 8-1V4q-4-2-8 1v12"/>
    </svg>
    How to read NMR results
  </button>
  <p>Contains data from <a href="https://nmrshiftdb.nmr.uni-koeln.de/portal" target="_blank" rel="noopener noreferrer">nmrshiftdb2</a> under the <a id="license" target="_blank" rel="noopener noreferrer">nmrshiftdb2 Database License</a>.</p>
</div>
<dialog id="nmr-guide" aria-labelledby="guide-title">
  <header>
    <div>
      <span class="for-proton">¹H Proton</span><span class="for-carbon">¹³C Carbon</span>
      <h2 id="guide-title">How to read NMR results</h2>
    </div>
    <button type="button" id="guide-close" aria-label="Close NMR guide" autofocus>×</button>
  </header>
  <div id="guide-topics">
    <details name="nmr-topic" id="guide-experimental">
      <summary>Detected peaks<span class="for-proton"> &amp; multiplets</span></summary>
      <dl>
        <dt>δ (ppm)</dt><dd>Chemical shift, or peak position. Higher values are on the left. Click a value to zoom.</dd>
        <dt>Height</dt><dd>Strength of the tallest line relative to the baseline.<span class="for-proton"> Amber rows use the local drop on either side.</span></dd>
        <dt>Lines</dt><dd>Number of peaks in a group. Its centre is halfway between the outer lines.</dd>
        <dt class="for-proton">Pattern / Type</dt><dd class="for-proton">One to seven lines can form a singlet (s), doublet (d), triplet (t), quartet (q), quintet (quint), sextet (sext) or septet (sept). <b>dd</b> means doublet of doublets. <b>m</b> means unresolved.</dd>
        <dt class="for-proton">J (Hz)</dt><dd class="for-proton">Estimated coupling from line spacing. A dash means no estimate is available.</dd>
        <dt class="for-proton">Review / ?</dt><dd class="for-proton">Inspect amber candidates before checking the box to include them.</dd>
      </dl>
      <p class="guide-example for-proton"><b>1-bromobutane</b> · The sextet at 1.4641 ppm has six lines spaced about 7.42 Hz apart. It comes from two protons.</p>
      <p class="guide-example for-carbon"><b>Carbon spectra</b> · Uncheck solvent peaks before comparing the selected centres with the drawing.</p>
    </details>
    <details name="nmr-topic" id="guide-detection">
      <summary>Peak detection settings</summary>
      <dl>
        <dt class="for-proton">Detection</dt><dd class="for-proton">Fixed uses the main threshold. Adaptive also looks for weaker local peaks and flags them for review.</dd>
        <dt>Min height %</dt><dd>Sets the minimum main peak height relative to the strongest signal.</dd>
        <dt>Noise × σ</dt><dd>Multiplies the estimated noise level. The higher of the two limits sets the main threshold. Raise it to filter out more noise.</dd>
        <dt>Join ≤ ppm</dt><dd>Groups neighbouring lines within this gap. Set it to 0 to inspect individual lines.</dd>
        <dt class="for-proton">Wider doublets</dt><dd class="for-proton">Also tests isolated pairs up to 18 Hz apart. Nearby unrelated peaks can look like a doublet.</dd>
        <dt>Polarity</dt><dd>Look for peaks pointing up, down or both ways.</dd>
      </dl>
      <p class="guide-example">Choose <b>Detect</b> to apply changes. This resets the selection and linked assignments. <b>Peaks CSV</b> saves checked groups.<span class="for-proton"> <b>Lines CSV</b> includes every line.</span></p>
    </details>
    <details name="nmr-topic" id="guide-integrals">
      <summary>Integrals &amp; ratios</summary>
      <dl>
        <dt>From / To</dt><dd>The two ends of a region in ppm. Choose baseline points on either side of the signal.</dd>
        <dt>Area</dt><dd>Signed area between the trace and the straight line joining those endpoints.</dd>
        <dt>First area</dt><dd>The value you assign to the first region to set the scale.</dd>
        <dt>Ratio</dt><dd>Each area relative to the first, using that scale. A zero first area gives no ratio.</dd>
      </dl>
      <p class="guide-example for-proton">If a known CH₂ has <b>First area = 2</b>, a ratio near 3 suggests three protons. Check for overlapping peaks first.</p>
      <p class="guide-example for-carbon">Routine ¹³C areas are unreliable for counting carbons.</p>
    </details>
    <details name="nmr-topic" id="guide-predicted">
      <summary>Predicted shifts &amp; confidence</summary>
      <dl>
        <dt>δ (ppm)</dt><dd>Estimated signal position. Each stick marks a shift. Its height has no measured meaning.</dd>
        <dt>Type / Atoms</dt><dd>Group name and atom numbers in the drawing. Select a row to highlight those atoms.</dd>
        <dt class="for-proton">Count</dt><dd class="for-proton">Number of protons represented by the row, including equivalent sites.</dd>
        <dt class="for-proton">Solvent</dt><dd class="for-proton">Uses matching solvent data when available. Pooled estimates combine solvents.</dd>
        <dt>Level</dt><dd>How much of the local structure matched. Higher levels include more distant neighbours.</dd>
        <dt>Refs / SD</dt><dd><span class="for-proton">Reference structures</span><span class="for-carbon">Reference observations</span> and the spread of their shifts in ppm. A dash means the spread is unknown.</dd>
        <dt>Confidence</dt><dd>How strongly the references support this prediction. Even a High estimate can differ from the measurement.</dd>
      </dl>
      ${predictionNotes}
    </details>
    <details name="nmr-topic" id="guide-comparison">
      <summary>Peak comparison &amp; errors</summary>
      <dl>
        <dt>Pred. / Measured</dt><dd>Estimated and observed shifts. Check that the drawing matches the sample.</dd>
        <dt>Δ ppm</dt><dd>Predicted minus measured. A positive value means the prediction is higher.</dd>
        <dt>Matching</dt><dd>Distance only uses ppm differences. Adaptive also considers past prediction errors.</dd>
        <dt>Tolerance ±</dt><dd>Largest allowed shift difference for an automatic pair.</dd>
        <dt>Matched</dt><dd>Paired shifts out of all predictions. Missing means an unpaired prediction. Extra means an unpaired measurement.</dd>
        <dt>Review</dt><dd>Several matches compete. Pick a peak to lock it, Auto to release it or Unassigned to skip the row.</dd>
        <dt>MAE / RMSE</dt><dd>MAE averages absolute differences. RMSE gives large errors more weight. Both use matched pairs only. Smaller is better.</dd>
      </dl>
    </details>
  </div>
</dialog>`;

export function mountGuide(get,view) {
  const dialog = get('nmr-guide');
  const topics = get('guide-topics');
  const order = [...topics.children];
  get('guide-link').onclick = () => {
    const first = get('guide-'+view());
    topics.replaceChildren(first, ...order.filter(topic => topic!==first));
    for (const topic of order) topic.open = topic===first;
    get('model-notes').open = false;
    dialog.showModal();
    topics.scrollTop = 0;
  };
  get('guide-close').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target!==dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) dialog.close();
  };
}
