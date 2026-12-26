/*
 * Keyboard: the list of shortcuts, and keyboards that are not American.
 *
 * Every entry is [keys, what it does, name of the button, not on a Mac]. An entry whose button
 * is hidden does not work and is not listed. test/api.py compares the list with
 * the drawing engine, so it cannot go out of date unnoticed.
 */
import { isEditableInputTarget } from 'ketcher-core';

const NOT_ON_MAC = true; // macOS keeps these for itself: hide other windows, minimize

export const SHORTCUTS = [
  ['Edit', [
    ['Mod+Z', 'Undo', 'undo'], ['Mod+Shift+Z', 'Redo', 'redo'], ['Mod+Y', 'Redo', 'redo'],
    ['Mod+X', 'Cut', 'cut'], ['Mod+C', 'Copy', 'copy'], ['Mod+V', 'Paste', 'paste'],
    ['Mod+Shift+M', 'Copy as MOL', 'copy-mol'], ['Mod+Shift+K', 'Copy as KET', 'copy-ket'], ['Mod+Shift+F', 'Copy as image', 'copy-image'],
    ['Mod+A', 'Select all', 'select-all'], ['Mod+Shift+A', 'Select nothing', 'deselect-all'],
    ['Delete', 'Erase', 'erase'], ['Mod+Delete', 'Clear the drawing', 'clear'],
  ]],
  ['Tools', [
    ['Escape', 'Back to selecting; again for the next kind of selection', 'select-rectangle'], ['Mod+Alt+H', 'Hand: move the canvas', 'hand', NOT_ON_MAC],
    ['T', 'Ring; again for the next one'], ['Shift+T', 'Structure library', 'template-lib'], ['Shift+F', 'Functional groups', 'functional-groups'],
    ['Alt+E', 'Stereochemistry', 'enhanced-stereo'], ['Mod+G', 'S-group', 'sgroup'], ['Mod+R', 'R-group tools', 'rgroup-label'],
    ['Alt+H', 'Flip horizontally', 'transform-flip-h'], ['Alt+V', 'Flip vertically', 'transform-flip-v'], ['Alt+T', 'Text', 'text'],
    ['Mod+M', 'Create a monomer', 'create-monomer', NOT_ON_MAC],
  ]],
  ['Bonds', [
    ['1', 'Single; again for up, down, either', 'bond-single'], ['2', 'Double; again for crossed', 'bond-double'], ['3', 'Triple', 'bond-triple'],
    ['4', 'Aromatic', 'bond-aromatic'], ['0', 'Any bond', 'bond-any'],
  ]],
  ['Atoms', [
    ['H', 'Hydrogen', 'atom-h'], ['C', 'Carbon', 'atom-c'], ['N', 'Nitrogen', 'atom-n'], ['O', 'Oxygen', 'atom-o'], ['S', 'Sulfur', 'atom-s'], ['P', 'Phosphorus', 'atom-p'],
    ['F', 'Fluorine', 'atom-f'], ['L', 'Chlorine', 'atom-cl'], ['B', 'Bromine', 'atom-br'], ['I', 'Iodine', 'atom-i'], ['D', 'Deuterium', 'atom-d'],
    ['Shift+B', 'Boron', 'atom-b'], ['Shift+S', 'Silicon', 'atom-si'], ['Shift+N', 'Sodium', 'atom-na'], ['+', 'Charge +1', 'charge-plus'], ['\u2212', 'Charge \u22121', 'charge-minus'],
    ['/', 'Properties of the atom or bond under the pointer'],
  ]],
  ['Structure', [
    ['Mod+L', 'Layout: draw again', 'layout'], ['Mod+Shift+L', 'Clean up', 'clean'], ['Alt+A', 'Aromatize', 'arom'], ['Mod+Alt+A', 'Dearomatize', 'dearom'],
    ['Mod+P', 'R/S and E/Z labels', 'cip'], ['Alt+S', 'Check Structure', 'check'], ['Alt+C', 'Molecular properties', 'analyse'],
  ]],
  ['File and view', [
    ['Mod+O', 'Open', 'open'], ['Mod+S', 'Save', 'save'], ['Mod++', 'Zoom in', 'zoom-in'], ['Mod+\u2212', 'Zoom out', 'zoom-out'], ['Mod+0', 'Zoom to 100%', 'zoom'],
    ['?', 'This list', 'help'],
  ]],
];
export const TIPS = 'With the pointer on an atom or bond, a letter or number changes it. Hold Ctrl while drawing a bond for a free angle.';

export const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform);
const MAC = { Mod: '\u2318', Alt: '\u2325', Shift: '\u21e7', Delete: '\u232b', Escape: 'Esc' };
const PC = { Mod: 'Ctrl', Delete: 'Del', Escape: 'Esc' };

/** "Mod+Shift+Z" as the keys of this computer: ["\u2318", "\u21e7", "Z"] or ["Ctrl", "Shift", "Z"] */
export const keysOf = (shortcut, mac = isMac) => shortcut.split(/\+(?!$)/).map((k) => (mac ? MAC : PC)[k] || k);

/** Where the drawing engine expects a character: the key that has it on an American keyboard. */
function americanKey({ key, code, shiftKey }) {
  if (/^[a-z]$/i.test(key)) return { code: `Key${key.toUpperCase()}`, shiftKey };
  if (code.startsWith('Numpad')) return null;
  if (/^\d$/.test(key)) return { code: `Digit${key}`, shiftKey: false };
  if (key === '+') return { code: 'Equal', shiftKey: false };
  if (key === '-') return { code: 'Minus', shiftKey: false };
  if (key === '/') return { code: 'Slash', shiftKey: false };
  if (key === '*') return { code: 'Digit8', shiftKey: true };
  // Another character on a key that means something to the engine: not what the user asked for.
  if (/^(Minus|Equal|Slash)$/.test(code) && key.length === 1 && !'_=?'.includes(key)) return { code: '', shiftKey };
  return null;
}

/**
 * The engine goes by the position of a key, not by what is printed on it. On a
 * German or Bosnian keyboard Ctrl+Z was redo and "-" did nothing. Such a key press
 * is replaced by the one an American keyboard would have sent.
 */
export function fixKeyboardLayout() {
  const own = new WeakSet();
  window.addEventListener('keydown', (e) => {
    // Alt changes the character on a Mac and AltGr types one elsewhere, so there only the position is certain.
    if (own.has(e) || e.altKey || e.isComposing || !e.key || isEditableInputTarget(e.target)) return;
    const us = americanKey(e);
    if (!us || (us.code === e.code && us.shiftKey === e.shiftKey)) return;
    e.stopImmediatePropagation();
    const copy = new KeyboardEvent('keydown', {
      key: e.key, code: us.code, shiftKey: us.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, repeat: e.repeat, bubbles: true, cancelable: true, composed: true,
    });
    own.add(copy);
    if (!e.target.dispatchEvent(copy)) e.preventDefault();
  }, true);
}

/** Runs fn for "?" and for every other key the engine would open its help page on. */
export function onHelpKey(fn) {
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isEditableInputTarget(e.target)) return;
    const asked = e.key === '?';
    if (!asked && !(e.code === 'Slash' && e.shiftKey)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (asked) fn();
  }, true);
}
