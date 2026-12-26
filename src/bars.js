import { mountIonization } from './ion-panel.js';
import { keysOf, TIPS } from './keyboard.js';

/** C9H8O4 as C₉H₈O₄, with the charge raised. */
function formula(text) {
  const [, body, charge] = /^(.*?)([+-]\d*)?$/.exec(text);
  const out = body.split(/(\d+)/).filter(Boolean).map((part) => {
    if (!/^\d+$/.test(part)) return document.createTextNode(part);
    const low = document.createElement('sub');
    low.textContent = part;
    return low;
  });
  if (charge) {
    const high = document.createElement('sup');
    high.textContent = charge.length > 1 ? charge.slice(1) + charge[0] : charge;
    out.push(high);
  }
  return out;
}

/** Host-defined buttons (addButton / addTemplate) on any edge of the editor. */
const SIDES = { N: 'north', S: 'south', W: 'west', E: 'east' };

export function createBars(root) {
  const bars = {};
  let shown = null;
  let panel = null;
  let table = null;
  let area = null;
  let pkaDialog = null;
  /** Below the drawing: messages, and the list of Check Structure. */
  const below = () => {
    if (!area) {
      area = document.createElement('div');
      area.className = 'chemica-below';
      root.append(area);
    }
    return area;
  };
  return {
    /** One-line message under the drawing; null removes it, false removes it unless it is an error. */
    notice(text, isError = false) {
      if (!text) {
        if (text === false && shown?.classList.contains('chemica-error')) return;
        shown?.remove();
        shown = null;
        return;
      }
      if (!shown) {
        shown = document.createElement('div');
        shown.className = 'chemica-notice';
        shown.setAttribute('role', 'status');
        below().append(shown);
      }
      shown.classList.toggle('chemica-error', isError);
      shown.textContent = text;
    },
    /**
     * The result of Check Structure; null closes the list.
     * onPick(finding) is called when the user chooses a line.
     */
    findings(result, { onPick, onClose } = {}) {
      if (!result) {
        panel?.remove();
        panel = null;
        return;
      }
      const make = (tag, className, text) => {
        const el = document.createElement(tag);
        el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
      };
      if (!panel) {
        panel = make('section', 'chemica-check');
        panel.setAttribute('aria-label', 'Check Structure');
        below().prepend(panel);
      }
      const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
      const { errors, warnings } = result;
      const head = make('div', 'chemica-check-head');
      const title = make('strong', '', errors.length || warnings.length ? `Check Structure: ${count(errors.length, 'error')}, ${count(warnings.length, 'warning')}` : 'Check Structure: no problems found');
      title.setAttribute('role', 'status');
      const close = make('button', 'chemica-check-close', 'Close');
      close.type = 'button';
      close.addEventListener('click', () => onClose?.());
      head.append(title, close);
      const list = make('ul', 'chemica-check-list');
      for (const [kind, word, items] of [['error', 'Error', errors], ['warning', 'Warning', warnings]]) {
        for (const item of items) {
          const line = make('button', `chemica-check-item chemica-check-${kind}`);
          line.type = 'button';
          line.dataset.code = item.code;
          line.append(make('span', 'chemica-check-kind', word), make('span', '', item.message));
          line.disabled = !item.atoms.length;
          line.addEventListener('click', () => onPick?.(item));
          const row = document.createElement('li');
          row.append(line);
          list.append(row);
        }
      }
      const { scrollTop = 0 } = panel.querySelector('ul') || {};
      panel.replaceChildren(head, ...(list.children.length ? [list] : []));
      list.scrollTop = scrollTop;
    },
    /** groups: [title, [keys, text][]][] */
    shortcuts(groups) {
      const make = (tag, className, ...content) => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        el.append(...content);
        return el;
      };
      root.querySelector('.chemica-keys')?.remove();
      const dialog = make('dialog', 'chemica-keys');
      dialog.setAttribute('aria-labelledby', 'chemica-keys-title');
      const title = make('h2', '', 'Keyboard shortcuts');
      title.id = 'chemica-keys-title';
      const close = make('button', 'chemica-check-close', 'Close');
      close.type = 'button';
      close.addEventListener('click', () => dialog.close());
      const columns = make('div', 'chemica-keys-columns', ...groups.map(([name, rows]) => make('section', '', make('h3', '', name),
        make('dl', '', ...rows.map(([keys, text]) => make('div', '', make('dt', '', ...keysOf(keys).map((k) => make('kbd', '', k))), make('dd', '', text)))))));
      dialog.append(make('div', 'chemica-keys-head', title, close), make('p', '', TIPS), columns);
      dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // beside it
      dialog.addEventListener('keydown', (e) => e.stopPropagation()); // not for the drawing
      dialog.addEventListener('close', () => dialog.remove());
      root.append(dialog);
      dialog.showModal();
    },
    ionization(editor) {
      if (pkaDialog?.open) {
        if (!editor) pkaDialog.close();
        return;
      }
      if (!editor) return;
      const dialog = document.createElement('dialog');
      pkaDialog = dialog;
      dialog.className = 'chemica-keys';
      dialog.style.width = 'min(520px, calc(100% - 24px))';
      dialog.setAttribute('aria-label', 'Ionization and pKa');
      const title = document.createElement('div');
      title.className = 'chemica-keys-head';
      const close = document.createElement('button');
      close.className = 'chemica-check-close';
      close.type = 'button';
      close.textContent = 'Close';
      close.onclick = () => dialog.close();
      title.append('Ionization and pKa', close);
      const holder = document.createElement('div');
      dialog.append(title, holder);
      root.append(dialog);
      dialog.showModal();
      const panel = mountIonization(holder, editor);
      dialog.addEventListener('keydown', (e) => e.stopPropagation());
      dialog.addEventListener('close', () => {
        panel.destroy();
        dialog.remove();
        if (pkaDialog === dialog) pkaDialog = null;
      });
    },
    /** The properties panel; null closes it. values: [label, text][] or a message. */
    properties(values, onIonization) {
      if (!values) {
        table?.remove();
        table = null;
        return;
      }
      if (!table) {
        table = document.createElement('section');
        table.className = 'chemica-properties';
        table.setAttribute('aria-label', 'Molecular properties');
        table.setAttribute('role', 'status');
        below().append(table);
      }
      if (typeof values === 'string') {
        table.replaceChildren(Object.assign(document.createElement('p'), { className: 'chemica-properties-note', textContent: values }));
        return;
      }
      const dl = document.createElement('dl');
      for (const [label, text, isFormula] of values) {
        const pair = document.createElement('div');
        const name = document.createElement('dt');
        name.textContent = label;
        const value = document.createElement('dd');
        if (isFormula) value.append(...formula(text));
        else value.textContent = text;
        pair.append(name, value);
        dl.append(pair);
      }
      if (onIonization) {
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'chemica-check-close';
        open.textContent = 'Ionization & pKa';
        open.style.cssText = 'align-self:center;min-height:30px;color:#1854b4;justify-self:start';
        open.onclick = onIonization;
        const item = document.createElement('div');
        item.append(open);
        dl.append(item);
      }
      table.replaceChildren(dl);
    },
    add({ name, icon, side = 'N', onClick }) {
      const key = SIDES[String(side).toUpperCase()];
      if (!key) throw new Error(`Toolbar "${side}" is not valid; use N, S, W or E`);
      if (!bars[key]) {
        bars[key] = document.createElement('div');
        bars[key].className = `chemica-bar chemica-bar-${key}`;
        bars[key].setAttribute('role', 'toolbar');
        root.append(bars[key]);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.title = name || '';
      if (icon) {
        const img = document.createElement('img');
        img.src = icon;
        img.alt = name || '';
        b.append(img);
      } else b.textContent = name || 'Button';
      b.addEventListener('click', () => onClick?.());
      bars[key].append(b);
    },
  };
}
