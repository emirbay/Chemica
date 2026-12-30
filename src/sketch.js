/*
 * The editor object handed to host pages. Method names, arguments, promise
 * behaviour and events follow the published Marvin JS API reference.
 */
import { KetSerializer, prepareStructToRender, Struct, Vec2 } from 'ketcher-core';
import { checkStructure } from './check.js';
import { conformerInput, runConformers } from './conformers.js';
import { nmrInput, predictShifts } from './nmr.js';
import { ionization } from './ionization.js';
import { references } from './pka-data.js';
import { molecularProperties } from './properties.js';
import { inspect, stereoLosses } from './gate.js';
import { isMrv, toMrv, ConversionError } from './mrv.js';
import { hiddenButtons, readNames } from './layouts.js';
import { isMac, SHORTCUTS } from './keyboard.js';
import { svgToRaster, prepareSvg } from './image.js';

const EXPORTS = {
  mol: 'mol', 'mol:v2': 'mol', 'mol:v3': 'mol3', molv3: 'mol3', molv3000: 'mol3',
  rxn: 'rxn', 'rxn:v3': 'rxn3', rxnv3000: 'rxn3',
  mrv: 'mrv', smiles: 'smiles', cxsmiles: 'cxsmiles', smarts: 'smarts',
  inchi: 'inchi', inchikey: 'inchikey', cml: 'cml', cdxml: 'cdxml', cdx: 'cdx',
  sdf: 'sdf', rdf: 'rdf', ket: 'ket',
  png: 'png', jpeg: 'jpeg', jpg: 'jpeg', svg: 'svg',
  'image/png': 'png', 'image/jpeg': 'jpeg', 'image/svg': 'svg', 'image/svg+xml': 'svg',
};
const IMPORTS = ['mol', 'mrv', 'rxn', 'smiles', 'cxsmiles', 'smarts', 'inchi', 'cml', 'cdxml', 'cdx', 'sdf', 'rdf', 'ket'];
// changestart: the drawing changed and molchange is about to follow
const EVENTS = ['changestart', 'molchange', 'selectionchange', 'undo', 'redo'];

export const DEFAULT_DISPLAY = {
  carbonLabelVisible: false,
  chiralFlagVisible: true,
  atomIndicesVisible: false,
  atomMapsVisible: true,
  cpkColoring: true,
  valenceErrorVisible: true,
  lonePairsVisible: false,
  displayMode: 'WIREFRAME',
  implicitHydrogen: 'TERMINAL_AND_HETERO',
  backgroundColor: '#ffffff',
  circledsign: false,
  fogEffect3D: true,
  mdlExportDisabled: false,
  toolbars: 'standard',
  hiddenButtons: [],
  viewOnly: false,
};
const HYDROGENS = { TERMINAL_AND_HETERO: 'Terminal and Hetero', ALL: 'all', OFF: 'off', HETERO: 'Hetero' };
/** Accepted and remembered, but the drawing engine has no equivalent. */
const NO_EFFECT = ['atomMapsVisible', 'lonePairsVisible', 'displayMode', 'circledsign', 'fogEffect3D', 'mdlExportDisabled',
  'defaultTool', 'copyasmrv', 'lonepaircalculationenabled', 'disableContextMenu', 'multiplesgroup'];

const warnOnce = (() => {
  const seen = new Set();
  return (m) => {
    if (!seen.has(m)) {
      seen.add(m);
      console.warn(`[Chemica] ${m}`);
    }
  };
})();

/** Property, label and unit, in the order the panel shows them. */
const LABELS = [
  ['formula', 'Molecular formula'], ['molecularWeight', 'Molecular weight', ' g/mol'], ['exactMass', 'Exact mass', ' Da'], ['charge', 'Net charge'],
  ['hBondDonors', 'H-bond donors'], ['hBondAcceptors', 'H-bond acceptors'], ['rotatableBonds', 'Rotatable bonds'],
  ['logP', 'logP'], ['tpsa', 'TPSA', ' \u00c5\u00b2'], ['molarRefractivity', 'Molar refractivity'],
  ['heavyAtoms', 'Heavy atoms'], ['rings', 'Rings'], ['aromaticRings', 'Aromatic rings'], ['fractionCsp3', 'Fraction sp\u00b3 carbon'],
];

const ERROR_COLOR = '#ff9a92';
const WARNING_COLOR = '#ffe08a';

const isBlank = (s) => typeof s !== 'string' || !s.trim();

/** Rejects damaged text; true if it is a valid file without a structure. */
function isEmptyFile(format, source) {
  const f = format ? String(format).toLowerCase() : null;
  if (f && !IMPORTS.includes(f.split(':')[0])) throw new Error(`Import format "${format}" is not supported`);
  if (f === 'mrv' && !isMrv(source)) throw new ConversionError('MRV: no MChemicalStruct element found');
  return inspect(f, source);
}

export class Sketch {
  #k;
  #provider;
  #bars;
  #buttons;
  #refreshing = false; // the engine is told to draw its toolbars again
  #display = { ...DEFAULT_DISPLAY };
  #listeners = Object.fromEntries(EVENTS.map((e) => [e, new Set()]));
  #importListeners = new Set();
  #tail = Promise.resolve();
  #busy = 0;
  #changePending = false;
  #quiet = false;
  /** What the drawing lost when it was opened, and what of it still has to be shown. */
  #lost = [];
  #untold = [];
  #reading = null;
  #checking = false; // the list of Check Structure is open
  #showingProperties = false;
  #marks = { page: [], check: [] };
  #propertiesTurn = 0;
  #snapshot = null;
  /** Raised by clear(): work started before that must not reach the drawing. */
  #epoch = 0;

  constructor(ketcher, provider, bars, buttons = {}) {
    this.#k = ketcher;
    this.#provider = provider;
    this.#bars = bars;
    this.#buttons = buttons;
    const { editor } = ketcher;
    // Marvin JS treats drawn wedges as absolute unless told otherwise.
    editor.options({ ignoreChiralFlag: true });
    ketcher.changeEvent.add(() => this.#changed());
    editor.event.selectionChange.add(() => this.#refreshing || this.#emit('selectionchange'));
    for (const name of ['undo', 'redo']) {
      const original = editor[name].bind(editor);
      editor[name] = () => {
        original();
        this.#emit(name);
      };
    }
    provider.onWarnings = (list) => this.#importWarning(list);
  }

  /* ---- events ---- */

  #emit(name) {
    for (const fn of [...this.#listeners[name]]) {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    }
  }

  /** Something in a file could not be kept. Shown under the drawing once the structure is there. */
  #importWarning(list) {
    list.forEach((w) => console.warn(`[Chemica] ${w}`));
    if (this.#reading) this.#reading.push(...list); // through the API: see importStructure
    else {
      // Opened, pasted or dropped in the editor window.
      if (this.isEmpty()) this.#lost = [];
      this.#lost.push(...list.filter((w) => !this.#lost.includes(w)));
      this.#untold = [...list];
    }
  }

  /** One drawing action can raise several engine events; report it once. */
  #changed() {
    this.#bars.notice(null); // it described the drawing before this change
    if (this.#changePending || this.#quiet) return;
    this.#changePending = true;
    this.#emit('changestart');
    setTimeout(() => {
      this.#changePending = false;
      if (this.#untold.length) this.#bars.notice(this.#untold.splice(0).join(' '));
      if (this.#quiet) return;
      this.#snapshot?.(this.snapshot()); // first, as a listener may move the editor
      this.#emit('molchange');
      if (this.#checking) this.showCheck().catch((e) => console.error(e));
      if (this.#showingProperties) this.#fillProperties();
    }, 0);
  }

  on(type, handler) {
    if (!this.#listeners[type]) throw new Error(`Unknown event type "${type}". Known: ${EVENTS.join(', ')}`);
    this.#listeners[type].add(handler);
  }

  off(type, handler) {
    if (!this.#listeners[type]) return;
    if (handler) this.#listeners[type].delete(handler);
    else this.#listeners[type].clear();
  }

  addMolImportListener(fn) {
    this.#importListeners.add(fn);
  }

  removeMolImportListener(fn) {
    if (fn) this.#importListeners.delete(fn);
    else this.#importListeners.clear();
  }

  /** Called by the page for structures the user pastes or drops. */
  notifyUserImport(source) {
    for (const fn of [...this.#importListeners]) {
      try {
        fn(source);
      } catch (e) {
        console.error(e);
      }
    }
  }

  /** The host page keeps a copy, because moving the iframe in the page reloads it. */
  keepSnapshot(fn) {
    this.#snapshot = fn;
  }

  /** The drawing as it is now, in the editor's own format; null when empty. Does not wait for the engine. */
  snapshot() {
    const struct = this.#k.editor.struct();
    return struct.isBlank() ? null : new KetSerializer().serialize(struct);
  }

  /** Puts a copy back after such a reload. Nothing changed for the user, so no events. */
  async restoreSnapshot(ket) {
    this.#quiet = true;
    try {
      if (ket) await this.importStructure('ket', ket);
      await new Promise((r) => { setTimeout(r, 0); });
    } finally {
      this.#quiet = false;
    }
  }

  /* ---- structure in / out ---- */

  #queue(fn) {
    const run = this.#tail.then(fn);
    this.#tail = run.catch(() => {});
    return run;
  }

  /** Engine calls report failure on an event bus and then resolve; turn that back into a rejection. */
  async #strict(fn, what) {
    let failed = false;
    const onFail = () => {
      failed = true;
    };
    this.#provider.lastError = null;
    this.#k.eventBus.on('FAILURE', onFail);
    try {
      await fn();
    } finally {
      this.#k.eventBus.off('FAILURE', onFail);
    }
    if (failed) {
      const reason = this.#provider.lastError?.message;
      throw new Error(`${what}${reason ? `: ${reason}` : ''}`);
    }
  }

  /** Reads text completely before anything is shown; an unexplained empty result is an error. */
  async #parse(source, warnings = []) {
    this.#provider.lastError = null;
    let struct;
    this.#reading = warnings;
    try {
      struct = await prepareStructToRender(source, this.#provider.service, this.#k);
    } catch (e) {
      throw new Error(`The structure could not be read: ${this.#provider.lastError?.message || e?.message || e}`, { cause: e });
    } finally {
      this.#reading = null;
    }
    // Indigo drops the explicit zero valence of a standalone bracket carbon.
    // Preserve [C] and isotope variants without changing methane or bonded sites.
    if (struct.atoms.size === 1 && typeof source === 'string' && /^\s*\[\d*C(?::\d+)?\]\s*$/.test(source)) {
      struct.atoms.forEach(a => { if (a.label === 'C') a.explicitValence = 0; });
    }
    struct.rescale();
    return struct;
  }

  /** If drawing fails halfway, the old drawing goes back; otherwise every later change would fail as well. */
  #replace(struct) {
    const { editor } = this.#k;
    const old = editor.struct();
    try {
      editor.struct(struct);
    } catch (e) {
      editor.render.setMolecule(old);
      throw new Error(`The structure could not be drawn: ${e?.message || e}`, { cause: e });
    }
  }

  /** The text as the editor understands it, in its own format. The drawing is not touched. */
  async read(format, source) {
    if (isBlank(source) || isEmptyFile(format, source)) return new KetSerializer().serialize(new Struct());
    return new KetSerializer().serialize(await this.#queue(() => this.#parse(source)));
  }

  /** From here on nothing waits, so clear() cannot slip in between. */
  #show(struct) {
    const { editor } = this.#k;
    this.#dropTool();
    this.#replace(struct);
    editor.zoomAccordingContent(struct);
    editor.centerStruct();
    editor.selection(null);
  }

  importStructure(format, source, _options) {
    const epoch = this.#epoch;
    return this.#queue(async () => {
      if (epoch !== this.#epoch) return;
      if (isBlank(source) || isEmptyFile(format, source)) {
        this.#wipe();
        return;
      }
      const warnings = [];
      const struct = await this.#parse(source, warnings);
      if (epoch !== this.#epoch) return; // cleared meanwhile
      this.#show(struct);
      this.#lost = warnings;
      this.#untold = [...warnings];
      this.#changed();
    });
  }

  pasteStructure(format, source, _options) {
    const epoch = this.#epoch;
    return this.#queue(async () => {
      if (epoch !== this.#epoch || isBlank(source) || isEmptyFile(format, source)) return;
      const warnings = [];
      const struct = await this.#parse(source, warnings);
      if (epoch !== this.#epoch) return;
      if (this.isEmpty()) this.#show(struct);
      else {
        this.#dropTool();
        this.#addBeside(struct);
      }
      this.#lost.push(...warnings);
      this.#untold = [...warnings];
      this.#changed();
    });
  }

  /** Adds a structure to the right of the drawing, as one undoable step. */
  #addBeside(added) {
    const { editor } = this.#k;
    const old = editor.struct().getCoordBoundingBox();
    const box = added.getCoordBoundingBox();
    const by = new Vec2(old.max.x + 2 - box.min.x, (old.min.y + old.max.y - box.min.y - box.max.y) / 2);
    added.atoms.forEach((a) => { a.pp = a.pp.add(by); });
    added.rxnPluses.forEach((o) => { o.pp = o.pp.add(by); });
    added.rxnArrows.forEach((o) => { o.pos = o.pos.map((p) => p.add(by)); });
    this.#replace(added.mergeInto(editor.struct().clone()));
    editor.selection(null);
  }

  /** A half-finished paste or drag would otherwise act on the replaced drawing. */
  #dropTool() {
    this.#k.editor.tool('select', 'rectangle');
  }

  exportStructure(format, options) {
    return this.#queue(() => this.#export(format, options || {}));
  }

  async #export(format, options) {
    const f = EXPORTS[String(format || 'mrv').toLowerCase()];
    if (!f) throw new Error(`Export format "${format}" is not supported`);
    if (options.extra) warnOnce('exportStructure option "extra" is not supported and was ignored.');
    if (options.hasUID) warnOnce('exportStructure option "hasUID" is not supported and was ignored.');
    const k = this.#k;
    const rxn = k.containsReaction();
    const losses = this.getExportWarnings(format);
    losses.forEach((w) => console.warn(`[Chemica] ${w}`));
    if (!k.editor.struct().atoms.size && ['smiles', 'cxsmiles', 'smarts', 'inchi', 'inchikey'].includes(f)) return '';
    switch (f) {
      case 'mol': return rxn ? k.getRxn('v2000') : k.getMolfile('v2000');
      case 'mol3': return rxn ? k.getRxn('v3000') : k.getMolfile('v3000');
      case 'rxn':
      case 'rxn3':
        if (!rxn) throw new Error('RXN export needs a reaction arrow in the drawing');
        return k.getRxn(f === 'rxn' ? 'v2000' : 'v3000');
      case 'mrv': {
        const r = toMrv(this.isEmpty() ? { graph: { atoms: [], bonds: [] } } : await this.#provider.read(await k.getKet()));
        r.warnings.forEach((w) => console.warn(`[Chemica] ${w}`));
        if (r.warnings.length) this.#bars.notice(r.warnings.join(' '));
        return r.text;
      }
      case 'smiles': return (await k.getSmiles(false)).replace(/\s+\|.*\|\s*$/s, ''); // extensions belong to cxsmiles
      case 'cxsmiles': return k.getSmiles(true);
      case 'smarts': return k.getSmarts();
      case 'inchi': return k.getInchi();
      case 'inchikey': return k.getInChIKey();
      case 'cml': return k.getCml();
      case 'cdxml': return k.getCDXml();
      case 'cdx': return k.getCDX();
      case 'sdf': return k.getSdf('v2000');
      case 'rdf': return k.getRdf('v2000');
      case 'ket': return k.getKet();
      default:
        return renderImage(this.#provider.service, await k.getKet(), f, { ...this.#display, backgroundColor: undefined, ...options });
    }
  }

  /** What the current drawing would lose in this format; empty when nothing. */
  getExportWarnings(format) {
    return stereoLosses(this.#k.editor.struct(), EXPORTS[String(format || 'mrv').toLowerCase()]);
  }

  /**
   * Looks for likely mistakes. Atoms are numbered as in getSelection and setHighlight, from 1.
   * @param {{ format?: string, show?: boolean|'problems' }} options format: also say what this export format
   *   cannot store. show: mark the atoms and list the findings under the drawing, as the button does;
   *   "problems" does so only if there are any.
   */
  validateStructure(options) {
    const { format, show = false } = options || {};
    if (format && !EXPORTS[String(format).toLowerCase()]) return Promise.reject(new Error(`Export format "${format}" is not supported`));
    return this.#queue(async () => {
      const struct = this.#k.editor.struct();
      const ask = (text, types) => this.#provider.service.check({ struct: text, types });
      const result = await checkStructure(struct, ask, { imported: this.#lost, exported: format ? this.getExportWarnings(format) : [] });
      // Drawn on meanwhile: the numbers may no longer fit. The change starts a new check by itself.
      if (show && struct === this.#k.editor.struct()) {
        if (show !== 'problems' || result.errors.length || result.warnings.length) this.#showResult(result);
        else if (this.#checking) this.hideCheck();
      }
      return result;
    });
  }

  /** Shows the properties under the drawing, or hides them. They follow the drawing. */
  showProperties(show = true) {
    this.#showingProperties = show !== false;
    if (!this.#showingProperties) {
      this.#bars.properties(null);
      return Promise.resolve();
    }
    return this.#fillProperties();
  }

  propertiesShown() {
    return this.#showingProperties;
  }

  /** Drawing is quick, the properties are not: only the last of a burst of changes is calculated. */
  #fillProperties() {
    const turn = (this.#propertiesTurn += 1);
    return new Promise((r) => { setTimeout(r, 120); }).then(() => {
      if (turn !== this.#propertiesTurn || !this.#showingProperties) return undefined;
      return this.getProperties();
    }).then(
      (p) => {
        if (turn !== this.#propertiesTurn || !this.#showingProperties) return;
        if (p === undefined) return;
        this.#bars.properties(p ? LABELS.map(([key, label, unit]) => [label, `${p[key]}${unit || ''}`, key === 'formula']) : 'Draw a structure to see its properties.', () => this.showIonization());
      },
      (e) => {
        if (turn !== this.#propertiesTurn || !this.#showingProperties) return;
        this.#bars.properties(e.message);
      },
    );
  }

  /** Formula, weights, logP and so on; null for an empty drawing. Rejects for reactions, R-groups and impossible structures. */
  getProperties() {
    return this.#queue(() => molecularProperties(this.#k.editor.struct(), {
      check: (text, types) => this.#provider.service.check({ struct: text, types }),
      calculate: (text, properties) => this.#provider.service.calculate({ struct: text, properties }),
    }));
  }

  /** Predicted ¹³C or ¹H shifts in ppm, grouped by equivalent editor sites. */
  generateConformers(options) {
    return this.#queue(() => conformerInput(this.#k.editor.struct(), this.#provider.service, options)).then(runConformers);
  }

  predictNMR(options) {
    return this.#queue(() => nmrInput(this.#k.editor.struct(), this.#provider.service, options)).then(predictShifts);
  }

  /** Aqueous distribution model, including a non-destructive preview of protonation states. */
  getIonization(options) {
    return this.#queue(() => ionization(this.#k.editor.struct().clone(),
      (text) => this.#provider.service.check({ struct: text, types: ['valence'] }), options,
      (copy) => renderImage(this.#provider.service, new KetSerializer().serialize(copy), 'svg', { width: 280, height: 120 })));
  }

  getPkaReferences() {
    return references.map((r) => ({ ...r, pKa: [...r.pKa] }));
  }

  showIonization(show = true) {
    this.#bars.ionization(show ? this : null);
  }

  /** The Check Structure button. The list follows the drawing until it is closed. */
  showCheck() {
    this.#checking = true;
    return this.validateStructure({ show: true });
  }

  #showResult(result) {
    const mark = (items, color) => ({ ...this.#resolve(items.flatMap((f) => f.atoms), items.flatMap((f) => f.bonds)), rgroupAttachmentPoints: [], color });
    this.#checking = true;
    // Errors last, so that they win where both apply.
    this.#marks.check = [mark(result.warnings, WARNING_COLOR), mark(result.errors, ERROR_COLOR)].filter((m) => m.atoms.length || m.bonds.length);
    this.#paint();
    this.#bars.findings(result, {
      onPick: (f) => this.setSelection({ atoms: f.atoms, bonds: f.bonds }),
      onClose: () => this.hideCheck(),
    });
  }

  hideCheck() {
    this.#checking = false;
    this.#marks.check = [];
    this.#paint();
    this.#bars.findings(null);
  }

  getSupportedFormats() {
    return {
      importFormats: [...IMPORTS],
      exportFormats: ['mol', 'mol:V3', 'mrv', 'rxn', 'rxn:V3', 'smiles', 'cxsmiles', 'smarts', 'inchi', 'inchikey', 'cml', 'cdxml', 'cdx', 'sdf', 'rdf', 'ket', 'png', 'jpeg', 'svg'],
    };
  }

  isEmpty() {
    return this.#k.editor.struct().isBlank();
  }

  /** Takes effect at once and cancels imports that are still being read. */
  clear() {
    this.#epoch += 1;
    this.#wipe();
  }

  #wipe() {
    const { editor } = this.#k;
    this.#lost = [];
    this.#untold = [];
    if (!this.isEmpty()) editor.clear();
    editor.selection(null);
    this.#changed();
  }

  /* ---- clean-up, not part of Marvin's API but needed by host buttons ---- */

  #transform(name, what) {
    const epoch = this.#epoch;
    return this.#queue(async () => {
      if (epoch !== this.#epoch || this.isEmpty()) return;
      await this.#strict(() => this.#k[name](), what);
      if (epoch !== this.#epoch) this.#wipe(); // the engine redrew what had just been cleared
    });
  }

  clean2d() {
    return this.#transform('layout', 'Clean 2D failed');
  }

  aromatize() {
    return this.#transform('aromatize', 'Aromatize failed');
  }

  dearomatize() {
    return this.#transform('dearomatize', 'Dearomatize failed');
  }

  /* ---- display ---- */

  getDisplaySettings() {
    return { ...this.#display };
  }

  setDisplaySettings(settings) {
    if (!settings) return;
    const o = {};
    for (const [key, value] of Object.entries(settings)) {
      if (value === undefined) continue;
      if (NO_EFFECT.includes(key) && !(key in DEFAULT_DISPLAY && DEFAULT_DISPLAY[key] === value))
        warnOnce(`Display setting "${key}" is accepted but has no effect.`);
      if (key === 'implicitHydrogen' && !HYDROGENS[value]) throw new Error(`implicitHydrogen "${value}" is not valid`);
      this.#display[key] = key === 'hiddenButtons' ? readNames(value) : value;
      if (key === 'carbonLabelVisible') o.carbonExplicitly = !!value;
      else if (key === 'cpkColoring') o.atomColoring = !!value;
      else if (key === 'valenceErrorVisible') o.showValenceWarnings = !!value;
      else if (key === 'atomIndicesVisible') o.showAtomIds = !!value;
      else if (key === 'implicitHydrogen') o.showHydrogenLabels = HYDROGENS[value];
      else if (key === 'chiralFlagVisible') o.showStereoFlags = value === true || value === 'true';
      else if (key === 'backgroundColor') document.documentElement.style.setProperty('--chemica-canvas', value || '#ffffff');
    }
    if (settings.viewOnly !== undefined) o.viewOnlyMode = settings.viewOnly === true || settings.viewOnly === 'true';
    if (settings.toolbars !== undefined || settings.hiddenButtons !== undefined) this.#showButtons();
    if (!Object.keys(o).length) return;
    // The engine reports a redraw as a change, but the structure is the same.
    const quiet = this.#quiet;
    this.#quiet = true;
    try {
      this.#k.editor.options(o);
    } finally {
      this.#quiet = quiet;
    }
  }

  /** Applies the settings "toolbars" and "hiddenButtons". */
  #showButtons() {
    const hide = hiddenButtons(this.#display.toolbars, this.#display.hiddenButtons, warnOnce);
    for (const id of Object.keys(this.#buttons)) delete this.#buttons[id];
    for (const id of hide) this.#buttons[id] = { hidden: true };
    // The engine looks at the buttons again, 0.1 s later, when it is told of a new selection.
    const { editor } = this.#k;
    this.#refreshing = true;
    try {
      editor.event.selectionChange.dispatch(editor.selection());
    } finally {
      this.#refreshing = false;
    }
    // The tool in use may just have lost its button.
    setTimeout(() => {
      const tools = window.currentState?.actionState || {};
      if (!Object.values(tools).some((t) => t?.selected && t.hidden)) return;
      document.querySelector('.Ketcher-root')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    }, 150);
  }

  /** The list of keyboard shortcuts, without those of hidden buttons. */
  showShortcuts() {
    this.#bars.shortcuts(SHORTCUTS.map(([title, rows]) => [title, rows.filter(([, , id, notOnMac]) => !this.#buttons[id]?.hidden && !(isMac && notOnMac))]).filter(([, rows]) => rows.length));
  }

  /* ---- selection and highlight: 1-based atom indices, "1-2" for bonds ---- */

  #maps() {
    const s = this.#k.editor.struct();
    const toIndex = new Map();
    const toId = new Map();
    [...s.atoms.keys()].forEach((id, i) => {
      toIndex.set(id, i + 1);
      toId.set(i + 1, id);
    });
    const bondKey = new Map();
    s.bonds.forEach((b, id) => {
      const [x, y] = [toIndex.get(b.begin), toIndex.get(b.end)];
      bondKey.set(`${x}-${y}`, id);
      bondKey.set(`${y}-${x}`, id);
    });
    return { s, toIndex, toId, bondKey };
  }

  #resolve(atoms, bonds) {
    const m = this.#maps();
    const arr = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter(Boolean);
    return {
      atoms: arr(atoms).map((i) => m.toId.get(Number(i))).filter((x) => x !== undefined),
      bonds: arr(bonds).map((b) => m.bondKey.get(b)).filter((x) => x !== undefined),
    };
  }

  getSelection() {
    const sel = this.#k.editor.selection() || {};
    const { s, toIndex } = this.#maps();
    return {
      atoms: (sel.atoms || []).map((id) => toIndex.get(id)).join(','),
      bonds: (sel.bonds || []).map((id) => {
        const b = s.bonds.get(id);
        return `${toIndex.get(b.begin)}-${toIndex.get(b.end)}`;
      }).join(','),
    };
  }

  setSelection(sel) {
    const r = this.#resolve(sel?.atoms, sel?.bonds);
    this.#k.editor.selection(r.atoms.length || r.bonds.length ? r : null);
  }

  setHighlight(definitions) {
    const list = definitions || [];
    if (list.some((d) => d.uids)) throw new Error('setHighlight by "uids" is not supported; use "indexes"');
    this.#marks.page = list.map((d) => ({
      ...this.#resolve(d.indexes?.atoms, d.indexes?.bonds),
      rgroupAttachmentPoints: [],
      color: blend(d.style?.color || 'yellow', d.style?.opacity ?? 1),
    }));
    this.#paint();
  }

  /** Colors set by the page and by Check Structure. */
  #paint() {
    const { highlights } = this.#k.editor;
    highlights.clear();
    const made = [...this.#marks.page, ...this.#marks.check];
    if (made.length) highlights.create(...made);
  }

  /* ---- host toolbar ---- */

  addButton(def, handler) {
    this.#bars.add({ name: def.name, icon: def['image-url'] || def.imageUrl, side: def.toolbar, onClick: handler });
  }

  addTemplate(def) {
    if (!def?.structure) throw new Error('addTemplate needs a "structure"');
    const name = def.name || 'Template';
    this.#bars.add({ name, icon: def.icon, side: 'S', onClick: () => this.pasteStructure(null, def.structure).catch((e) => console.error(e)) });
  }

  /* ---- accepted so existing pages keep running ---- */

  setServices() {
    // All conversions run in the browser, so there is nothing to configure.
  }

  setAutoChirality(on) {
    if (on) warnOnce('setAutoChirality has no effect.');
  }

  /** Direct access to the underlying Ketcher instance for anything not covered here. */
  get ketcher() {
    return this.#k;
  }
}

function blend(color, opacity) {
  const c = document.createElement('canvas').getContext('2d');
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 1, 1);
  c.globalAlpha = Math.max(0, Math.min(1, opacity));
  c.fillStyle = color;
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** svg -> SVG source text; png and jpeg -> data URI (as Marvin JS does). */
export async function renderImage(service, struct, kind, settings = {}) {
  const bg = settings['background-color'] || settings.backgroundColor;
  const label = settings.carbonLabelVisible ? 'all' : { ALL: 'all', OFF: 'none', HETERO: 'hetero' }[settings.implicitHydrogen] || 'terminal-hetero';
  const b64 = await service.generateImageAsBase64(struct, {
    outputFormat: 'svg',
    'render-coloring': settings.cpkColoring !== false,
    'render-label-mode': label,
  });
  const raw = new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  const svg = prepareSvg(raw, {
    width: Number(settings.width) || undefined,
    height: Number(settings.height) || undefined,
    zoomMode: settings.zoomMode || 'fit',
    background: bg || (kind === 'jpeg' ? '#ffffff' : null),
  });
  return kind === 'svg' ? svg.source : svgToRaster(svg, kind);
}

/** marvin.ImageExporter equivalent. */
export const makeImageExporter = (provider, ready) =>
  class ImageExporter {
    constructor(params = {}) {
      this.params = params;
    }

    async render(source) {
      const { imageType = 'image/png', settings = {}, inputFormat } = this.params;
      const kind = EXPORTS[imageType.toLowerCase()];
      if (!['png', 'jpeg', 'svg'].includes(kind)) throw new Error(`Image type "${imageType}" is not supported`);
      // Read as the editor reads it: a wrong picture is worse than none.
      const text = await (await ready).read(inputFormat, source);
      return renderImage(provider.service, text, kind, { width: 200, height: 200, ...settings });
    }

    static molToDataUrl() {
      throw new Error('molToDataUrl() is synchronous and cannot be supported; use new marvin.ImageExporter({...}).render(source), which returns a promise.');
    }

    static mrvToDataUrl() {
      throw new Error('mrvToDataUrl() is synchronous and cannot be supported; use new marvin.ImageExporter({...}).render(source), which returns a promise.');
    }
  };
