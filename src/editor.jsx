import { createRoot } from 'react-dom/client';
import { Editor } from 'ketcher-react';
import 'ketcher-react/dist/index.css';
import { ChemicaServiceProvider } from './service.js';
import { Sketch, makeImageExporter } from './sketch.js';
import { createBars } from './bars.js';
import { installGate } from './gate.js';
import { startBridge } from './bridge.js';
import { fixKeyboardLayout, onHelpKey } from './keyboard.js';
import { hiddenButtons } from './layouts.js';

const provider = new ChemicaServiceProvider();
let resolveReady;
let rejectReady;
const ready = new Promise((res, rej) => {
  resolveReady = res;
  rejectReady = rej;
});
ready.catch(() => {});
startBridge(ready);

const bars = createBars(document.getElementById('chemica-root'));
installGate(provider, (text) => bars.notice(text));

/** The engine reads this object whenever it draws its toolbars; Sketch changes it. */
const buttons = {};
/** <iframe data-toolbars="simple" data-hidden-buttons="open, save">, as with Marvin JS. Readable on the same site only. */
function frameSettings() {
  try {
    const { toolbars, hiddenButtons: hide } = window.frameElement?.dataset || {};
    return { ...(toolbars && { toolbars }), ...(hide && { hiddenButtons: hide }) };
  } catch {
    return {};
  }
}
const initial = frameSettings();
for (const id of hiddenButtons(initial.toolbars || 'standard', initial.hiddenButtons)) buttons[id] = { hidden: true };
fixKeyboardLayout(); // first, so that every other listener sees the corrected key

const ImageExporter = makeImageExporter(provider, ready);
const SketchStatics = {
  isSupported: () => true,
  license() {},
  addRequestInterceptor() {},
  removeRequestInterceptor() {},
  addResponseErrorHandler() {},
  removeResponseErrorHandler() {},
};
window.chemica = {
  ready,
  marvin: {
    Sketch: SketchStatics,
    ImageExporter,
    onReady: (fn) => ready.then((s) => fn(s)),
  },
};
window.marvin = window.chemica.marvin;

/**
 * Ketcher works out where a click landed from the drawing area's size as it was
 * when the structure was drawn. Anything that changes that size afterwards - a
 * panel under the drawing, a notice, the page resizing the editor - leaves the
 * picture and the pointer a few centimetres apart until this is put right.
 */
function watchSize(ketcher) {
  const area = document.getElementById('chemica-editor');
  const render = () => ketcher.editor?.render;
  if (typeof render()?.resizeViewBox !== 'function' || typeof ResizeObserver !== 'function') return;
  let last = '';
  new ResizeObserver(() => {
    const size = `${area.clientWidth}x${area.clientHeight}`;
    if (size === last || !area.clientWidth || !area.clientHeight) return; // hidden, or nothing moved
    last = size;
    try {
      render().resizeViewBox();
    } catch (e) {
      console.warn('[Chemica] the drawing area could not be resized:', e.message);
    }
  }).observe(area);
}

async function start(ketcher) {
  try {
    await ketcher.structService.info(); // waits until the WebAssembly engine is up
    watchSize(ketcher);
    const sketch = new Sketch(ketcher, provider, bars, buttons);
    if (Object.keys(initial).length) sketch.setDisplaySettings(initial);
    window.marvin.sketcherInstance = sketch;
    // Structures pasted or dropped by the user, not ones loaded through the API.
    window.addEventListener('paste', (e) => {
      const text = e.clipboardData?.getData('text/plain');
      if (text) sketch.notifyUserImport(text);
    }, true);
    window.addEventListener('drop', (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file) file.text().then((t) => sketch.notifyUserImport(t));
    }, true);
    // Ketcher's own Check Structure only opens a list of settings and marks nothing, so its button and shortcut run ours.
    window.addEventListener('click', (e) => {
      if (!e.target.closest?.('[data-testid="Check Structure button"]')) return;
      e.preventDefault();
      e.stopPropagation();
      sketch.showCheck().catch((err) => bars.notice(err.message, true));
    }, true);
    // Ketcher's own "Calculated Values" is a dialog with a few of these; ours stays open and follows the drawing.
    window.addEventListener('click', (e) => {
      if (!e.target.closest?.('[data-testid="Calculated Values button"]')) return;
      e.preventDefault();
      e.stopPropagation();
      sketch.showProperties(!sketch.propertiesShown());
    }, true);
    // Ketcher's own Help opens a page on GitHub about Ketcher.
    window.addEventListener('click', (e) => {
      if (!e.target.closest?.('[data-testid="help-button"]')) return;
      e.preventDefault();
      e.stopPropagation();
      sketch.showShortcuts();
    }, true);
    onHelpKey(() => { if (!buttons.help?.hidden) sketch.showShortcuts(); });
    window.addEventListener('keydown', (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyC') {
        e.preventDefault();
        e.stopPropagation();
        if (buttons.analyse?.hidden) return;
        sketch.showProperties(!sketch.propertiesShown());
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== 'KeyS') return;
      e.preventDefault();
      e.stopPropagation();
      if (buttons.check?.hidden) return;
      sketch.showCheck().catch((err) => bars.notice(err.message, true));
    }, true);
    document.documentElement.dataset.ready = 'true';
    resolveReady(sketch);
  } catch (e) {
    rejectReady(e);
  }
}

let started = false;
createRoot(document.getElementById('chemica-editor')).render(
  <Editor
    staticResourcesUrl="./"
    structServiceProvider={provider}
    disableMacromoleculesEditor
    buttons={buttons}
    errorHandler={(message) => {
      console.error(`[Chemica] ${message}`);
      bars.notice(String(message).replace(/^Convert error!\s*/, ''), true);
    }}
    onInit={(ketcher) => {
      window.ketcher = ketcher;
      if (!started) {
        started = true;
        start(ketcher);
      }
    }}
  />,
);
