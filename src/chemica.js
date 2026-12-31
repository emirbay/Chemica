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
import { mount3D as mount3DPanel } from './conformer-panel.js';
import { read3D } from './conformer-import.js';
export { read3D };
import { compareNMR } from './nmr-comparison.js';
import { readNMR } from './nmr-jcamp.js';
import { pickNMRPeaks, integrateNMR } from './nmr-trace.js';
export { compareNMR, readNMR, pickNMRPeaks, integrateNMR };
import { mountNMR as mountNMRPanel } from './nmr-panel.js';
import { mountIonization } from './ion-panel.js';
export { mountIonization };

/** Address of this file, however it was loaded. */
function ownUrl() {
  if (typeof document === 'undefined') return null;
  if (document.currentScript?.src) return document.currentScript.src; // <script src>
  if (import.meta.url) return import.meta.url; // chemica.mjs
  // chemica.js loaded as a module: neither of the above exists there, but a
  // stack trace names the file that is running.
  const trace = /((?:https?|file|blob):[^\s()]+?\.m?js)(?:\?[^\s():]*)?(?::\d+)+/.exec(new Error().stack || '');
  if (trace) return trace[1];
  return [...document.querySelectorAll('script[type=module][src]')].map((s) => s.src).find((u) => /\/chemica\.js([?#]|$)/.test(u)) || null;
}
const own = ownUrl();
const BASE = own
  ? new URL(own.replace(/[?#].*$/, '').replace(/(js\/client\/client|js\/marvinjslauncher|[^/]+)\.m?js$/, ''), document.baseURI).href
  : null;
const HOW = 'Pass the address of the folder that holds the contents of "dist", for example createEditor(element, "/chemica/") or <chemica-editor base="/chemica/">.';
const TIMEOUT = 60000;

export function mount3D(host, editor, options) {
  return mount3DPanel(host, editor, options, align3D);
}

// Use a separate worker so a symmetry search cannot block drawing, and
// comparisons of supplied coordinates never load the force field tables.
export async function align3D(moving, reference, { base = BASE, signal } = {}) {
  const one = value => {
    if (typeof value !== 'string') return value;
    const records = read3D(value);
    if (records.length !== 1) throw new Error('Use read3D to select one record from each file.');
    return records[0];
  };
  const data = { action:'align', moving:one(moving), reference:one(reference) };
  if (signal?.aborted) throw new DOMException('Comparison canceled.', 'AbortError');
  const root = new URL(base || './',document.baseURI);
  if (!root.pathname.endsWith('/')) root.pathname += '/';
  return new Promise((resolve,reject)=>{
    const worker = new Worker(new URL('conformers/worker.js',root), {type:'module'});
    const timer = setTimeout(()=>stop(new Error('Alignment timed out. Choose a smaller molecule.')),30000);
    const abort = () => stop(new DOMException('Comparison canceled.', 'AbortError'));
    function stop(error,result) {
      clearTimeout(timer);
      signal?.removeEventListener('abort',abort);
      worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }
    signal?.addEventListener('abort',abort,{once:true});
    worker.onmessage = ({data}) => stop(data.error ? new Error(data.error) : null,data.result);
    worker.onerror = () => stop(new Error('Cannot start alignment. Check that conformers/worker.js is served with the library.'));
    try { worker.postMessage(data); }
    catch (error) { stop(error); }
  });
}

export function mountNMR(host, editor, options) {
  return mountNMRPanel(host, editor, BASE, options);
}

const PROXIED = [
  'importStructure', 'pasteStructure', 'exportStructure', 'getExportWarnings', 'validateStructure', 'generateConformers', 'predictNMR', 'getIonization', 'getPkaReferences', 'showIonization', 'getProperties', 'showProperties', 'propertiesShown', 'showShortcuts', 'getSupportedFormats', 'isEmpty', 'clear',
  'getDisplaySettings', 'setDisplaySettings', 'getSelection', 'setSelection', 'setHighlight',
  'clean2d', 'aromatize', 'dearomatize', 'setServices', 'setAutoChirality', 'addTemplate',
];

function find(target, what) {
  if (typeof target !== 'string') return target;
  const el = document.getElementById(target.replace(/^#/, ''));
  if (!el) throw new Error(`Chemica: no ${what} with id "${target}"`);
  return el;
}

/** Safe to repeat if the editor was reloaded before it could answer. */
const ONCE_ONLY = new Set(['pasteStructure']);

/**
 * Talks to the editor window. Browsers reload an <iframe> whenever it is moved
 * in the page, so everything needed to continue afterwards is kept here: the
 * drawing, the listeners, and what the page had set up.
 */
function connect(frame, origin) {
  let seq = 0;
  let live = null; // the window that has answered; a new one after each reload
  let started = false;
  let snapshot = null;
  const pending = new Map();
  const callbacks = new Map();
  const setup = []; // calls to repeat after a reload, in order
  const waiting = [];

  window.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow || e.origin !== origin || e.data?.chemica !== 1) return;
    const m = e.data;
    if (m.callback) callbacks.get(m.callback)?.(...m.args);
    else if (pending.has(m.reply)) {
      if (m.snapshot !== undefined) snapshot = m.snapshot; // the drawing after a call that changed it
      const p = pending.get(m.reply);
      pending.delete(m.reply);
      if (m.error !== undefined) p.reject(new Error(m.error));
      else p.resolve(m.result);
    }
  });

  const post = (message) => frame.contentWindow.postMessage({ chemica: 1, ...message }, origin);
  const request = (method, args, callback, own = false) => new Promise((resolve, reject) => {
    const message = { id: (seq += 1), method, args, callback };
    pending.set(message.id, { resolve, reject, message, own });
    post(message);
  });
  const isLive = () => live !== null && frame.contentWindow === live;

  const failed = [];
  frame.addEventListener('load', async () => {
    const win = frame.contentWindow;
    const superseded = () => frame.contentWindow !== win;
    const unanswered = [...pending.values()];
    pending.clear();
    try {
      await request('hello', [], undefined, true);
      callbacks.set('snapshot', (ket) => { snapshot = ket; });
      if (started) {
        for (const c of setup) if (c.method !== 'setHighlight') await request(c.method, c.args, c.callback, true);
        await request('restoreSnapshot', [snapshot], undefined, true);
        for (const c of setup) if (c.method === 'setHighlight') await request(c.method, c.args, c.callback, true);
      }
      await request('keepSnapshot', [], 'snapshot', true);
    } catch (e) {
      if (!superseded()) failed.forEach((f) => f(e));
      return;
    }
    if (superseded()) return;
    live = win;
    started = true;
    for (const p of unanswered) {
      if (p.own) continue;
      if (ONCE_ONLY.has(p.message.method)) p.reject(new Error(`The editor was moved in the page while ${p.message.method} was running; please repeat it`));
      else {
        pending.set(p.message.id, p);
        post(p.message);
      }
    }
    waiting.splice(0).forEach((go) => go());
  });

  const up = () => new Promise((resolve, reject) => {
    if (isLive()) resolve();
    else {
      waiting.push(resolve);
      failed.push(reject);
    }
  });

  /** Remembers a call that sets the editor up. A later call for the same thing replaces it. */
  const remember = (entry, key) => {
    const old = key === undefined ? -1 : setup.findIndex((s) => s.key === key);
    if (old >= 0) setup.splice(old, 1);
    setup.push({ ...entry, key });
  };

  const call = async (method, args = [], fn) => {
    if (started && !frame.isConnected) throw new Error('Chemica: the editor is not in the page');
    if (!isLive()) await up();
    let callback;
    if (fn) {
      callback = `cb${(seq += 1)}`;
      callbacks.set(callback, fn);
    }
    const result = await request(method, args, callback);
    if (method === 'on') remember({ method, args, callback }, `on ${args[0]}`);
    else if (method === 'setHighlight') remember({ method, args }, method);
    else if (['addButton', 'addTemplate', 'addMolImportListener', 'setDisplaySettings'].includes(method)) remember({ method, args, callback });
    return result;
  };
  return { call, up };
}

/**
 * A bundler moves this file away from the editor files. Say so at once instead
 * of waiting for an editor that cannot start.
 */
const checked = new Map();
function checkFolder(base) {
  if (new URL(base).origin !== window.location.origin) return null; // not readable from here
  if (!checked.has(base)) {
    checked.set(base, fetch(`${base}editor.html`).then(async (r) => r.ok && (await r.text()).includes('chemica-root'), () => true).then((ok) => {
      if (ok) return;
      checked.delete(base);
      throw new Error(`Chemica: the editor files were not found in ${base}. ${HOW}`);
    }));
  }
  return checked.get(base);
}

/** Inserts an editor into a <div>. Every method of the result returns a promise. */
export async function createEditor(parent, url, settings) {
  const host = find(parent, 'element');
  const base = url ? new URL(String(url).replace(/\/?$/, '/'), document.baseURI).href : BASE;
  if (!base) throw new Error(`Chemica: the editor files were not found. ${HOW}`);
  await checkFolder(base);
  const frame = document.createElement('iframe');
  frame.title = 'Chemical structure editor';
  frame.style.cssText = 'width:100%;height:100%;border:0;display:block';
  frame.allow = 'clipboard-read; clipboard-write';
  // Read by the editor while it starts, so that the full toolbars are not seen first. From another site it cannot, and applies them below.
  if (settings?.toolbars) frame.dataset.toolbars = settings.toolbars;
  if (settings?.hiddenButtons) frame.dataset.hiddenButtons = String(settings.hiddenButtons);
  const { call, up } = connect(frame, new URL(base).origin);
  let timer;
  const first = up();
  frame.src = new URL('editor.html', base).href;
  host.append(frame);
  try {
    await Promise.race([
      first,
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
  const handlers = Object.create(null);
  editor.on = async (type, fn) => {
    // A panel can unsubscribe before its first registration is acknowledged.
    if (handlers[type]) {
      handlers[type].add(fn);
      return;
    }
    const listeners = handlers[type] = new Set([fn]);
    try {
      await call('on', [type], () => [...listeners].forEach((h) => h()));
    } catch (e) {
      delete handlers[type];
      throw e;
    }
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
      const settings = {};
      if (this.hasAttribute('toolbars')) settings.toolbars = this.getAttribute('toolbars');
      if (this.hasAttribute('hidden-buttons')) settings.hiddenButtons = this.getAttribute('hidden-buttons');
      this.ready = createEditor(this, this.getAttribute('base') || undefined, settings).then(async (editor) => {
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

/* global CHEMICA_VERSION */
const api = { createEditor, getEditor, getPackage, mountIonization, mountNMR, compareNMR, readNMR, pickNMRPeaks, integrateNMR, mount3D, read3D, align3D, version: CHEMICA_VERSION };
if (typeof window !== 'undefined') {
  window.Chemica = api;
  window.ChemaxonMarvinJs ??= { createEditor };
  window.MarvinJSUtil ??= { getEditor, getPackage };
}
export default api;
