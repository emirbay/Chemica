/** Host-defined buttons (addButton / addTemplate) on any edge of the editor. */
const SIDES = { N: 'north', S: 'south', W: 'west', E: 'east' };

export function createBars(root) {
  const bars = {};
  let shown = null;
  let panel = null;
  let area = null;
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
