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

  /** Calls that change the drawing. Through chemicaApex.editor() they finish only once the item is up to date. */
  const CHANGES = ['importStructure', 'pasteStructure', 'clear', 'clean2d', 'aromatize', 'dearomatize'];

  /** Values of getProperties(); anything else in a mapping is an export format. */
  const PROPERTIES = ['formula', 'molecularWeight', 'exactMass', 'charge', 'hBondDonors', 'hBondAcceptors', 'rotatableBonds',
    'logP', 'tpsa', 'molarRefractivity', 'heavyAtoms', 'rings', 'aromaticRings', 'fractionCsp3'];

  /** "P1_KEY = inchikey" per line, also separated by commas or semicolons. */
  function readMapping(text) {
    const out = [];
    for (const line of String(text || '').split(/[\n,;]+/)) {
      const pair = /^\s*([A-Za-z_$][\w$]*)\s*=\s*([\w:+]+)\s*$/.exec(line);
      if (pair) out.push({ item: pair[1], what: pair[2] });
      else if (line.trim()) console.warn('[Chemica] this line does not say "PAGE_ITEM = value":', line.trim());
    }
    return out;
  }

  /** options: { base, format, smilesItem, items, check, toolbars, hiddenButtons }; check is "report" or "block", anything else means no check */
  function initItem(name, options) {
    const field = document.getElementById(name);
    const host = document.getElementById(name + '_EDITOR');
    const format = options.format || 'mol:V3';
    const filled = readMapping(options.items);
    if (options.smilesItem && !filled.some((e) => e.item === options.smilesItem)) filled.unshift({ item: options.smilesItem, what: 'smiles' });
    let editor = null;
    let problem = ''; // blocks submit, so an old value is never saved silently
    let pending = 0; // above zero while the item may not match the drawing yet
    let revision = 0; // raised by setValue(); drawings from before it no longer count
    let shown = null; // export of the drawing as last loaded or stored, to tell real edits apart
    let setEarly = false; // setValue() was called before the editor was up
    let tail = Promise.resolve(); // one step at a time, in the order they were asked for
    let newest = 0; // of several waiting "read the drawing" steps only the last is needed

    function step(fn) {
      pending += 1;
      const run = tail.then(fn);
      tail = run.catch(() => {}).then(() => { pending -= 1; });
      return run;
    }

    function store(value) {
      if (norm(field.value) === norm(value)) return;
      field.value = value;
      apex.jQuery(field).trigger('change');
    }

    function fillItems(list) {
      for (const { item, value } of list) if (apex.item(item).getValue() !== value) apex.item(item).setValue(value);
    }

    const blankItems = () => filled.map(({ item }) => ({ item, value: '' }));

    /** The drawing as the other page items want it: export formats and properties. */
    async function readItems() {
      if (!filled.length) return [];
      let properties;
      if (filled.some((e) => PROPERTIES.includes(e.what))) {
        properties = await editor.getProperties().catch((e) => {
          console.warn('[Chemica] no properties for this drawing:', e.message);
          return null;
        });
      }
      const out = [];
      for (const { item, what } of filled) {
        let value = '';
        try {
          if (PROPERTIES.includes(what)) value = properties ? String(properties[what] ?? '') : '';
          // Racemic and either/or stereo needs CXSMILES; plain SMILES would name one enantiomer.
          else if (what === 'smiles' && (await editor.getExportWarnings('smiles')).length) value = await editor.exportStructure('cxsmiles');
          else if (!(await editor.isEmpty())) value = await editor.exportStructure(what);
        } catch (e) {
          console.warn(`[Chemica] no ${what} for this drawing:`, e.message);
          value = ''; // empty is honest, the previous molecule would not be
        }
        out.push({ item, value });
      }
      return out;
    }

    function showError(message) {
      apex.message.showErrors([{ type: 'error', location: 'inline', pageItem: name, unsafe: true, message }]);
    }

    /** Check Structure, if the item is set up for it. Returns why the drawing may not be saved, or ''. */
    async function check() {
      if (options.check !== 'report' && options.check !== 'block') return '';
      const { valid, errors } = await editor.validateStructure({ format, show: 'problems' });
      if (valid || options.check === 'report') return '';
      return 'The structure has errors: ' + errors.slice(0, 3).map((e) => e.message).join(' ') + (errors.length > 3 ? ' (and ' + (errors.length - 3) + ' more)' : '');
    }

    /** Item -> drawing. byCode: the value was set by the page, so the SMILES item has to follow. */
    function load(byCode) {
      const mine = revision;
      return step(async () => {
        if (mine !== revision) return;
        let error = null;
        // Sent together, so nothing the user draws can get in between and pass for the loaded value.
        const loading = editor.importStructure(null, norm(field.value)).catch((e) => { error = e; });
        const reading = editor.exportStructure(format).catch(() => null);
        await loading;
        let drawing = await reading;
        if (error) {
          // Keep the stored value as it is and say so; never replace it with an empty drawing.
          await editor.clear();
          drawing = await editor.exportStructure(format);
        }
        const values = byCode && !error ? await readItems() : [];
        const wrong = error ? '' : await check();
        if (mine !== revision) return;
        shown = drawing;
        // A value set by the page must not pass for a structure. A stored one is left alone:
        // it would block a page on which nobody touched it.
        problem = byCode ? (error ? 'The structure could not be read: ' + error.message : wrong) : '';
        if (byCode) fillItems(values);
        if (error || problem) showError(problem || 'The stored structure could not be opened: ' + error.message);
      });
    }

    /** Drawing -> item. */
    function save() {
      const mine = revision;
      const turn = (newest += 1);
      return step(async () => {
        if (mine !== revision || turn !== newest) return;
        try {
          // Never store a drawing in a format that would change its meaning.
          const losses = await editor.getExportWarnings(format);
          const value = losses.length ? null : await editor.exportStructure(format);
          if (value !== null && value === shown) return;
          const empty = await editor.isEmpty();
          const values = await readItems();
          const wrong = losses.length ? 'The drawing cannot be saved in this format. ' + losses[0] : await check();
          if (mine !== revision) return;
          shown = wrong ? null : value;
          if (wrong) {
            const known = problem;
            problem = wrong;
            if (problem !== known) showError(problem);
            return;
          }
          if (problem) apex.message.clearErrors(name);
          problem = '';
          store(empty ? '' : value);
          fillItems(values);
        } catch (e) {
          shown = null;
          if (mine === revision) problem = 'The drawing cannot be saved: ' + e.message;
        }
      });
    }

    apex.item.create(name, {
      getValue: () => field.value,
      setValue(value) {
        revision += 1;
        field.value = value === null || value === undefined ? '' : value;
        fillItems(blankItems()); // never next to the wrong molecule, not even while loading
        if (editor) load(true);
        else setEarly = filled.length > 0;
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
      .then((lib) => lib.createEditor(host, undefined, {
        toolbars: options.toolbars || 'standard', ...(options.hiddenButtons && { hiddenButtons: options.hiddenButtons }),
      }))
      .then(async (created) => {
        editor = created;
        const first = load(setEarly);
        setEarly = false;
        await first;

        // Drawn by the user: "changestart" comes at once, "molchange" when the action is complete.
        let drawing = 0;
        await created.on('changestart', () => {
          drawing += 1;
          pending += 1;
        });
        await created.on('molchange', () => {
          save();
          pending -= drawing;
          drawing = 0;
        });

        // Called by the page: the item is not valid from the call until the result is stored.
        const forPage = { ...created };
        for (const method of CHANGES) {
          forPage[method] = async (...args) => {
            const work = step(async () => {
              const result = await created[method](...args);
              if (problem) shown = null; // so that the unreadable value is replaced even by an equal drawing
              return result;
            });
            const saved = save();
            try {
              return await work;
            } finally {
              await saved;
              // The editor's own change event is still on its way; it brings nothing new.
              for (let i = 0; i < 100 && pending; i += 1) await new Promise((r) => { setTimeout(r, 5); });
            }
          };
        }
        apex.jQuery(field).trigger('chemicaready', { editor: forPage });
        return forPage;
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
