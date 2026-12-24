/*
 * Chemica host library: include this in your page.
 *
 *   Chemica.createEditor('sketch')            -> Promise<Editor>, <div> host
 *   Chemica.getEditor('#sketch')              -> Promise<Sketch>, <iframe src="editor.html"> host
 *   <chemica-editor></chemica-editor>         -> custom element
 *
 * The Marvin JS global names (ChemaxonMarvinJs, MarvinJSUtil) are provided as
 * aliases so existing pages keep working, unless the real ones are present.
 */
const script = typeof document !== 'undefined' ? document.currentScript : null;
const BASE = script?.src
  ? new URL(script.src.replace(/[?#].*$/, '').replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.js$/, ''), document.baseURI).href
  : null;
const TIMEOUT = 60000;

const PROXIED = [
  'importStructure', 'pasteStructure', 'exportStructure', 'getExportWarnings', 'getSupportedFormats', 'isEmpty', 'clear',
  'getDisplaySettings', 'setDisplaySettings', 'getSelection', 'setSelection', 'setHighlight',
  'clean2d', 'aromatize', 'dearomatize', 'setServices', 'setAutoChirality', 'addTemplate',
];

function find(target, what) {
  if (typeof target !== 'string') return target;
  const el = document.getElementById(target.replace(/^#/, ''));
  if (!el) throw new Error(`Chemica: no ${what} with id "${target}"`);
  return el;
}

function connect(frame, origin) {
  let seq = 0;
  const pending = new Map();
  const callbacks = new Map();
  window.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow || e.origin !== origin || e.data?.chemica !== 1) return;
    const m = e.data;
    if (m.callback) callbacks.get(m.callback)?.(...m.args);
    else if (pending.has(m.reply)) {
      const p = pending.get(m.reply);
      pending.delete(m.reply);
      if (m.error !== undefined) p.reject(new Error(m.error));
      else p.resolve(m.result);
    }
  });
  return (method, args = [], fn) => new Promise((resolve, reject) => {
    const id = (seq += 1);
    let callback;
    if (fn) {
      callback = `cb${id}`;
      callbacks.set(callback, fn);
    }
    pending.set(id, { resolve, reject });
    frame.contentWindow.postMessage({ chemica: 1, id, method, args, callback }, origin);
  });
}

/** Inserts an editor into a <div>. Every method of the result returns a promise. */
export async function createEditor(parent, url, settings) {
  const host = find(parent, 'element');
  const base = url ? new URL(String(url).replace(/\/?$/, '/'), document.baseURI).href : BASE;
  if (!base) throw new Error('Chemica: pass the URL of the chemica folder as the second argument');
  const frame = document.createElement('iframe');
  frame.title = 'Chemical structure editor';
  frame.style.cssText = 'width:100%;height:100%;border:0;display:block';
  frame.allow = 'clipboard-read; clipboard-write';
  const loaded = new Promise((resolve) => {
    frame.addEventListener('load', resolve, { once: true });
  });
  frame.src = new URL('editor.html', base).href;
  host.append(frame);
  const call = connect(frame, new URL(base).origin);
  let timer;
  try {
    await Promise.race([
      loaded.then(() => call('hello')),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Chemica: no answer from ${frame.src}`)), TIMEOUT);
      }),
    ]);
  } catch (e) {
    frame.remove();
    throw e;
  } finally {
    clearTimeout(timer);
  }
  const editor = Object.fromEntries(PROXIED.map((m) => [m, (...args) => call(m, args)]));
  const handlers = {};
  editor.on = async (type, fn) => {
    if (!handlers[type]) {
      handlers[type] = new Set();
      try {
        await call('on', [type], () => [...handlers[type]].forEach((h) => h()));
      } catch (e) {
        delete handlers[type];
        throw e;
      }
    }
    handlers[type].add(fn);
  };
  editor.off = async (type, fn) => {
    if (fn) handlers[type]?.delete(fn);
    else handlers[type]?.clear();
  };
  editor.addButton = (def, fn) => call('addButton', [def], fn);
  editor.addMolImportListener = (fn) => call('addMolImportListener', [], fn);
  editor.iframe = frame;
  if (settings) await editor.setDisplaySettings(settings);
  return editor;
}

function frameApi(target) {
  return new Promise((resolve, reject) => {
    const frame = find(target, 'iframe');
    const started = Date.now();
    const poll = () => {
      let api;
      try {
        api = frame.contentWindow?.chemica;
        void frame.contentWindow?.location.href;
      } catch {
        reject(new Error('Chemica: the editor iframe is on another origin; use createEditor() instead of getEditor()'));
        return;
      }
      if (api) api.ready.then(() => resolve(api), reject);
      else if (Date.now() - started > TIMEOUT) reject(new Error('Chemica: the iframe did not load editor.html'));
      else setTimeout(poll, 50);
    };
    poll();
  });
}

/** For pages that write <iframe src=".../editor.html"> themselves (same origin). */
export const getEditor = (iframe) => frameApi(iframe).then((api) => api.ready);
export const getPackage = (iframe) => frameApi(iframe).then((api) => api.marvin);

if (typeof HTMLElement !== 'undefined' && !customElements.get('chemica-editor')) {
  customElements.define('chemica-editor', class extends HTMLElement {
    connectedCallback() {
      if (this.ready) return;
      if (getComputedStyle(this).display === 'inline') this.style.display = 'block';
      if (!this.style.height && this.clientHeight === 0) this.style.height = '500px';
      this.ready = createEditor(this, this.getAttribute('base') || undefined).then(async (editor) => {
        await editor.on('molchange', () => this.dispatchEvent(new CustomEvent('molchange', { bubbles: true })));
        await editor.on('selectionchange', () => this.dispatchEvent(new CustomEvent('selectionchange', { bubbles: true })));
        this.dispatchEvent(new CustomEvent('ready', { detail: editor }));
        return editor;
      });
      this.ready.catch((e) => console.error(e));
    }

    async getStructure(format = 'mol') {
      return (await this.ready).exportStructure(format);
    }

    async setStructure(source, format = null) {
      return (await this.ready).importStructure(format, source);
    }
  });
}

const api = { createEditor, getEditor, getPackage };
if (typeof window !== 'undefined') {
  window.Chemica = api;
  window.ChemaxonMarvinJs ??= { createEditor };
  window.MarvinJSUtil ??= { getEditor, getPackage };
}
export default api;
