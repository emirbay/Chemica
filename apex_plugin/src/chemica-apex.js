/*
 * Oracle APEX integration for Chemica. Used by both plug-ins:
 *  - chemicaApex.initItem()  the "Chemica Structure Editor" page item
 *  - .chemica-image elements the "Chemica Structure Image" template component
 */
window.chemicaApex = window.chemicaApex || (function () {
  'use strict';

  const DEFAULT_BASE = '/chemica/';
  const norm = (s) => String(s || '').replace(/\r\n?/g, '\n');
  const libraries = new Map();
  const exporters = new Map();

  /** "#APP_FILES#chemica" and "/chemica" both become a full URL ending in "/" */
  function baseUrl(value) {
    const files = (window.apex && apex.env && apex.env.APP_FILES) || '';
    const path = (value || DEFAULT_BASE).trim().replace(/^#APP_FILES#/, () => files).replace(/\/*$/, '/');
    return new URL(path, document.baseURI).href;
  }

  function loadLibrary(base) {
    if (!libraries.has(base)) {
      libraries.set(base, new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = base + 'chemica.js';
        s.onload = () => resolve(window.Chemica);
        s.onerror = () => {
          libraries.delete(base);
          reject(new Error('Chemica was not found at ' + s.src + '. Check the "Chemica Folder URL" setting.'));
        };
        document.head.append(s);
      }));
    }
    return libraries.get(base);
  }

  /* ------------------------------------------------------------ pictures */

  /** One hidden editor per page draws every picture. */
  function getPackage(base) {
    if (!exporters.has(base)) {
      const p = loadLibrary(base).then((lib) => {
        const frame = document.createElement('iframe');
        frame.src = base + 'editor.html';
        frame.title = '';
        frame.tabIndex = -1;
        frame.setAttribute('aria-hidden', 'true');
        frame.style.cssText = 'position:absolute;left:-9999px;top:0;width:800px;height:600px;border:0';
        document.body.append(frame);
        return lib.getPackage(frame);
      });
      p.catch(() => exporters.delete(base));
      exporters.set(base, p);
    }
    return exporters.get(base);
  }

  const cache = new Map();
  function toSvg(base, structure, width, height) {
    const key = [base, width, height, structure].join('|');
    if (!cache.has(key)) {
      cache.set(key, getPackage(base).then((pkg) => new pkg.ImageExporter({
        imageType: 'image/svg', settings: { width, height },
      }).render(structure)));
      cache.get(key).catch(() => cache.delete(key));
    }
    return cache.get(key);
  }

  async function drawImage(el) {
    const structure = norm(el.dataset.structure);
    const key = [structure, el.dataset.width, el.dataset.height].join('|');
    if (el.chemicaKey === key) return;
    el.chemicaKey = key;
    if (!structure.trim()) {
      el.replaceChildren();
      return;
    }
    const width = Number(el.dataset.width) || 200;
    const height = Number(el.dataset.height) || 140;
    try {
      const svg = await toSvg(baseUrl(el.dataset.base), structure, width, height);
      if (el.chemicaKey !== key) return; // changed while drawing
      // As <img>, nothing inside the picture can ever run as script.
      const img = document.createElement('img');
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      img.width = width;
      img.height = height;
      img.alt = structure.includes('\n') || structure.startsWith('<') ? 'Chemical structure' : 'Chemical structure ' + structure;
      el.replaceChildren(img);
    } catch (e) {
      if (el.chemicaKey !== key) return;
      el.textContent = 'Structure cannot be drawn';
      el.title = e.message;
      console.warn('[Chemica]', e.message);
    }
  }

  /** Draws only what is scrolled into view, and picks up refreshed reports. */
  const inView = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) {
      inView.unobserve(e.target);
      drawImage(e.target);
    }
  }), { rootMargin: '300px' });

  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.matches('.chemica-image')) inView.observe(root);
    root.querySelectorAll('.chemica-image').forEach((el) => inView.observe(el));
  }

  function watch() {
    scan(document.body);
    new MutationObserver((list) => list.forEach((m) => {
      if (m.type === 'attributes') {
        if (m.target.matches('.chemica-image')) inView.observe(m.target);
      } else m.addedNodes.forEach(scan);
    })).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-structure'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();

  /* ----------------------------------------------------------- page item */

  /** options: { base, format, smilesItem } */
  function initItem(name, options) {
    const field = document.getElementById(name);
    const host = document.getElementById(name + '_EDITOR');
    const format = options.format || 'mol:V3';
    let editor = null;
    let problem = ''; // blocks submit, so an old value is never saved silently
    let pending = 0;
    let loading = 0;
    let setEarly = false; // setValue() was called before the editor was up
    let revision = 0; // a newer value or drawing cancels older work
    let shown = null; // export of the drawing as last loaded, to tell real edits apart

    function store(value) {
      if (norm(field.value) === norm(value)) return;
      field.value = value;
      apex.jQuery(field).trigger('change');
    }

    function putSmiles(value) {
      if (options.smilesItem && apex.item(options.smilesItem).getValue() !== value) apex.item(options.smilesItem).setValue(value);
    }

    /** Racemic and either/or stereo needs CXSMILES; plain SMILES would name one enantiomer. */
    async function readSmiles() {
      if (!options.smilesItem) return '';
      try {
        const lossy = (await editor.getExportWarnings('smiles')).length > 0;
        return await editor.exportStructure(lossy ? 'cxsmiles' : 'smiles');
      } catch (e) {
        console.warn('[Chemica] no SMILES for this drawing:', e.message);
        return ''; // empty is honest, the previous molecule would not be
      }
    }

    /** byCode: the value was set by the page, so the SMILES item has to follow. */
    async function load(byCode) {
      const mine = (revision += 1);
      pending += 1;
      loading += 1;
      try {
        await editor.importStructure(null, norm(field.value));
        if (mine !== revision) return;
        const drawing = await editor.exportStructure(format);
        const smiles = byCode ? await readSmiles() : '';
        if (mine !== revision) return;
        shown = drawing;
        problem = '';
        if (byCode) putSmiles(smiles);
      } catch (e) {
        if (mine !== revision) return;
        // Keep the stored value as it is and say so; never replace it with an empty drawing.
        await editor.clear();
        const drawing = await editor.exportStructure(format);
        if (mine !== revision) return;
        shown = drawing;
        problem = '';
        if (byCode) putSmiles('');
        apex.message.showErrors([{ type: 'error', location: 'inline', pageItem: name, unsafe: true, message: 'The stored structure could not be opened: ' + e.message }]);
      } finally {
        pending -= 1;
        loading -= 1;
      }
    }

    async function changed() {
      const mine = (revision += 1);
      pending += 1;
      try {
        // Never store a drawing in a format that would change its meaning.
        const losses = await editor.getExportWarnings(format);
        const value = losses.length ? null : await editor.exportStructure(format);
        const empty = await editor.isEmpty();
        const smiles = await readSmiles();
        if (mine !== revision) return;
        if (losses.length) {
          shown = null;
          problem = 'The drawing cannot be saved in this format. ' + losses[0];
          apex.message.showErrors([{ type: 'error', location: 'inline', pageItem: name, unsafe: true, message: problem }]);
          return;
        }
        if (problem) apex.message.clearErrors(name);
        problem = '';
        if (value === shown) return;
        shown = value;
        store(empty ? '' : value);
        putSmiles(smiles);
      } catch (e) {
        if (mine === revision) problem = 'The drawing cannot be saved: ' + e.message;
      } finally {
        pending -= 1;
      }
    }

    apex.item.create(name, {
      getValue: () => field.value,
      setValue(value) {
        field.value = value === null || value === undefined ? '' : value;
        putSmiles(''); // never next to the wrong molecule, not even while loading
        if (editor) load(true);
        else setEarly = Boolean(options.smilesItem);
      },
      setFocusTo: () => host.querySelector('iframe') || host,
      getValidity: () => ({ valid: !problem && !pending && !setEarly }),
      getValidationMessage: () => problem || 'The drawing is still being processed. Please try again.',
      disable() {
        host.inert = true;
        host.style.opacity = '0.5';
        field.disabled = true;
      },
      enable() {
        host.inert = false;
        host.style.opacity = '';
        field.disabled = false;
      },
      isDisabled: () => field.disabled,
    });

    const ready = loadLibrary(baseUrl(options.base))
      .then((lib) => lib.createEditor(host))
      .then(async (created) => {
        editor = created;
        const byCode = setEarly;
        const first = load(byCode);
        setEarly = false;
        await first;
        await editor.on('molchange', () => { if (!loading) changed(); });
        apex.jQuery(field).trigger('chemicaready', { editor });
        return editor;
      });
    ready.catch((e) => {
      setEarly = false;
      host.textContent = e.message;
      console.error(e);
    });
    editors[name] = ready;
  }

  const editors = {};
  /** For custom code: chemicaApex.editor('P1_STRUCTURE').then((e) => e.exportStructure('png')) */
  const editor = (name) => editors[name] || Promise.reject(new Error('No Chemica editor for item ' + name));

  return { initItem, editor };
}());
