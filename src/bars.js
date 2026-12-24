/** Host-defined buttons (addButton / addTemplate) on any edge of the editor. */
const SIDES = { N: 'north', S: 'south', W: 'west', E: 'east' };

export function createBars(root) {
  const bars = {};
  let shown = null;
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
        root.append(shown);
      }
      shown.classList.toggle('chemica-error', isError);
      shown.textContent = text;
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
