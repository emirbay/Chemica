/** Answers requests from chemica.js in the host page, which may be on another origin. */
const METHODS = new Set([
  'importStructure', 'pasteStructure', 'exportStructure', 'getExportWarnings', 'validateStructure', 'generateConformers', 'predictNMR', 'getIonization', 'getPkaReferences', 'showIonization', 'getProperties', 'showProperties', 'propertiesShown', 'showShortcuts', 'getSupportedFormats', 'isEmpty', 'clear',
  'getDisplaySettings', 'setDisplaySettings', 'getSelection', 'setSelection', 'setHighlight',
  'clean2d', 'aromatize', 'dearomatize', 'setServices', 'restoreSnapshot', 'setAutoChirality', 'addTemplate',
]);

/**
 * Calls that change the drawing. Their answer carries a copy of it: once the page
 * has the answer it may move the editor at once, which destroys this window.
 */
const CHANGING = new Set(['importStructure', 'pasteStructure', 'clear', 'clean2d', 'aromatize', 'dearomatize']);

/** rule: the value of window.domains from js/origin.js */
export function originAllowed(origin, rule, own) {
  if (origin === own) return true;
  if (rule === '*') return true;
  if (typeof rule === 'string') return origin === rule.replace(/\/$/, '');
  if (Array.isArray(rule)) return rule.some((r) => originAllowed(origin, r, own));
  if (rule instanceof RegExp) {
    // The whole origin must match, so "localhost" cannot be satisfied by "localhost.example.net".
    const m = new RegExp(rule.source, rule.flags.replace(/[gy]/g, '')).exec(origin);
    return !!m && m[0] === origin;
  }
  return false;
}

export function startBridge(ready) {
  window.addEventListener('message', async (e) => {
    const m = e.data;
    if (!m || m.chemica !== 1 || e.source !== window.parent || window.parent === window) return;
    const reply = (body) => e.source.postMessage({ chemica: 1, reply: m.id, ...body }, e.origin);
    if (!originAllowed(e.origin, window.domains, window.location.origin)) {
      reply({ error: `This page (${e.origin}) is not allowed to use the editor. Add it to js/origin.js.` });
      return;
    }
    const post = (callback, args = []) => e.source.postMessage({ chemica: 1, callback, args }, e.origin);
    try {
      const sketch = await ready;
      const args = Array.isArray(m.args) ? m.args : [];
      let result;
      let extra;
      if (m.method === 'hello') result = true;
      else if (m.method === 'keepSnapshot') sketch.keepSnapshot((ket) => post(m.callback, [ket]));
      else if (m.method === 'on') sketch.on(args[0], () => post(m.callback));
      else if (m.method === 'addMolImportListener') sketch.addMolImportListener((s) => post(m.callback, [s]));
      else if (m.method === 'addButton') sketch.addButton(args[0], () => post(m.callback));
      else if (METHODS.has(m.method)) {
        result = await sketch[m.method](...args);
        if (CHANGING.has(m.method)) extra = { snapshot: sketch.snapshot() };
      }
      else throw new Error(`Unknown method "${m.method}"`);
      reply({ result, ...extra });
    } catch (err) {
      reply({ error: err?.message || String(err) });
    }
  });
}
