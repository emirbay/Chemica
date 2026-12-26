/*
 * Which toolbar buttons are shown. The names of the layouts are those of Marvin JS
 * ("toolbars" in setDisplaySettings); its documentation does not say which buttons
 * each one has, so the contents are Chemica's own choice.
 *
 * Hiding a button also turns off its keyboard shortcut.
 */
import { CREATE_MONOMER_TOOL_NAME, IMAGE_KEY, MULTITAIL_ARROW_TOOL_NAME } from 'ketcher-core';

const list = (prefix, names) => names.split(' ').map((n) => prefix + n);

/** A button with a menu, and what is in the menu. */
const MENUS = {
  bonds: list('bond-', 'single double triple up down updown crossed any aromatic hydrogen singledouble singlearomatic doublearomatic dative'),
  rgroup: list('rgroup-', 'label fragment attpoints'),
  arrows: [...list('reaction-arrow-', 'open-angle filled-triangle filled-bow dashed-open-angle failed retrosynthetic both-ends-filled-triangle '
    + 'equilibrium-filled-half-bow equilibrium-filled-triangle equilibrium-open-angle unbalanced-equilibrium-filled-half-bow '
    + 'unbalanced-equilibrium-open-half-angle unbalanced-equilibrium-large-filled-half-bow unbalanced-equilibrium-filled-half-triangle '
    + 'elliptical-arc-arrow-filled-bow elliptical-arc-arrow-filled-triangle elliptical-arc-arrow-open-angle elliptical-arc-arrow-open-half-angle'),
  MULTITAIL_ARROW_TOOL_NAME],
  'reaction-mapping-tools': ['reaction-automap', 'reaction-map', 'reaction-unmap'],
  shapes: list('shape-', 'ellipse rectangle line'),
  copies: list('copy', ' -mol -ket -image').map((n) => n.replace(' ', '')),
};
const SINGLE = ['clear', 'open', 'save', 'paste', 'cut', 'undo', 'redo', 'arom', 'dearom', 'layout', 'clean', 'cip', 'check', 'analyse',
  'explicit-hydrogens', 'miew', 'settings', 'help', 'about', 'fullscreen', 'hand', 'erase', 'chain', 'enhanced-stereo', 'charge-plus', 'charge-minus',
  'sgroup', 'reaction-plus', 'text', 'template-lib', 'functional-groups', 'period-table', 'any-atom', 'extended-table', IMAGE_KEY, CREATE_MONOMER_TOOL_NAME];

/** Short names for buttons that belong together. */
const GROUPS = {
  reactions: ['arrows', 'reaction-plus', 'reaction-mapping-tools'],
  mapping: ['reaction-mapping-tools'],
  graphics: ['shapes', 'text', IMAGE_KEY],
  query: ['any-atom', 'extended-table', 'bond-any', 'bond-singledouble', 'bond-singlearomatic', 'bond-doublearomatic'],
  file: ['open', 'save'],
};

export const BUTTONS = [...SINGLE, ...Object.keys(MENUS), ...Object.values(MENUS).flat()];

const LAYOUTS = {
  standard: [],
  // one structure, nothing else: for a form
  simple: ['reactions', 'graphics', 'query', 'rgroup', 'sgroup', CREATE_MONOMER_TOOL_NAME, 'cip', 'miew'],
  education: ['mapping', 'graphics', 'query', 'rgroup', 'sgroup', CREATE_MONOMER_TOOL_NAME],
  reaction: ['graphics', 'query', 'rgroup', 'sgroup', CREATE_MONOMER_TOOL_NAME],
  markush: ['reactions', 'graphics', CREATE_MONOMER_TOOL_NAME],
  search: ['graphics', CREATE_MONOMER_TOOL_NAME, 'miew'],
  basicSearch: ['reactions', 'graphics', 'rgroup', 'sgroup', CREATE_MONOMER_TOOL_NAME, 'cip', 'miew'],
  reporting: ['mapping', 'query', 'rgroup', CREATE_MONOMER_TOOL_NAME],
};
export const LAYOUT_NAMES = Object.keys(LAYOUTS);

/** ["reactions", "open"], or the same as text: "reactions, open" */
export const readNames = (value) => (Array.isArray(value) ? value.map(String) : String(value ?? '').split(/[\s,;]+/)).filter(Boolean);

function expand(name) {
  if (GROUPS[name]) return GROUPS[name].flatMap(expand);
  if (MENUS[name]) return [name, ...MENUS[name]];
  return BUTTONS.includes(name) ? [name] : null;
}

/** The buttons to hide, for the settings "toolbars" and "hiddenButtons". */
export function hiddenButtons(layout, extra, warn = () => {}) {
  if (!LAYOUTS[layout]) warn(`Toolbar layout "${layout}" is not known; the standard one is shown. Known: ${LAYOUT_NAMES.join(', ')}.`);
  const out = new Set();
  for (const name of [...(LAYOUTS[layout] || []), ...readNames(extra)]) {
    const ids = expand(name);
    if (ids) ids.forEach((id) => out.add(id));
    else warn(`hiddenButtons: there is no button "${name}". Groups: ${Object.keys(GROUPS).join(', ')}. Buttons: ${[...SINGLE, ...Object.keys(MENUS)].join(', ')}.`);
  }
  return out;
}
