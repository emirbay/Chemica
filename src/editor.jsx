import { createRoot } from 'react-dom/client';
import { Editor } from 'ketcher-react';
import 'ketcher-react/dist/index.css';
import { ChemicaServiceProvider } from './service.js';
import { Sketch, makeImageExporter } from './sketch.js';
import { createBars } from './bars.js';
import { installGate } from './gate.js';
import { startBridge } from './bridge.js';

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

async function start(ketcher) {
  try {
    await ketcher.structService.info(); // waits until the WebAssembly engine is up
    const sketch = new Sketch(ketcher, provider, bars);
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
