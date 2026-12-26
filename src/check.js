/*
 * Check Structure: finds likely mistakes in a drawing.
 *
 * Error: the structure is wrong or cannot be read by other programs.
 * Warning: it may be meant that way, but someone should look.
 */
import { aromaticTrouble } from './kekule.js';
import { openDoubleBonds, trueCenters } from './openbonds.js';

const NAMES = {
  H: 'Hydrogen', B: 'Boron', C: 'Carbon', N: 'Nitrogen', O: 'Oxygen', F: 'Fluorine', Si: 'Silicon', P: 'Phosphorus', S: 'Sulfur',
  Cl: 'Chlorine', As: 'Arsenic', Se: 'Selenium', Br: 'Bromine', I: 'Iodine', Na: 'Sodium', K: 'Potassium', Li: 'Lithium', Mg: 'Magnesium', Ca: 'Calcium', Al: 'Aluminium',
};
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const nameOf = (label) => NAMES[label] || label;
const isElement = (a) => !a.query && /^[A-Z][a-z]?$/.test(a.label);
const HALOGEN = /^(F|Cl|Br|I|At)$/;
const DATIVE = 9;
const HYDROGEN_BOND = 10;
const NO_VALENCE = [DATIVE, HYDROGEN_BOND]; // bonds that do not use up a valence
/** Elements whose number of bonds follows a settled rule. */
export const MAIN_GROUP = /^(H|B|C|N|O|F|Si|P|S|Cl|As|Se|Br|Te|I|At)$/;
const NONMETAL = MAIN_GROUP;
const signed = (c) => `${c > 0 ? '+' : '−'}${Math.abs(c)}`;

/** The drawing as plain lists, atoms and bonds in the order the page counts them. */
export function flatten(struct) {
  const index = new Map([...struct.atoms.keys()].map((id, i) => [id, i]));
  const atoms = [...struct.atoms.values()].map((a) => ({
    label: a.label, x: a.pp.x, y: a.pp.y, z: a.pp.z || 0, charge: a.charge || 0, radical: a.radical || 0, isotope: a.isotope || 0, map: a.aam || 0,
    implicitHCount: a.implicitHCount ?? undefined, valence: a.explicitValence >= 0 ? a.explicitValence : undefined, fragment: a.fragment,
    // D and T are hydrogen isotopes, which the editor keeps as pseudo atoms.
    query: Boolean(a.atomList || (a.pseudo && !/^[DT]$/.test(a.label)) || a.rglabel || /^(R#|A|AH|Q|QH|X|XH|M|MH|\*|R|LP)$/.test(a.label)),
    asks: Boolean(a.atomList || /^(A|AH|Q|QH|X|XH|M|MH|\*)$/.test(a.label) || a.ringBondCount || a.substitutionCount || a.unsaturatedAtom || a.hCount
      || Object.values(a.queryProperties || {}).some((v) => v !== null && v !== undefined)),
  }));
  const bonds = [...struct.bonds.values()].map((b) => ({ type: b.type, stereo: b.stereo || 0, topology: b.topology || 0, atoms: [index.get(b.begin), index.get(b.end)] }));
  const near = atoms.map(() => []);
  bonds.forEach((b, i) => {
    near[b.atoms[0]].push({ to: b.atoms[1], bond: i });
    near[b.atoms[1]].push({ to: b.atoms[0], bond: i });
  });
  return { atoms, bonds, near };
}

/** One molecule in the engine's format, atoms in the same order. R-groups become different inert substituents. */
export function engineText({ atoms, bonds }) {
  return JSON.stringify({
    root: { nodes: [{ $ref: 'mol0' }] },
    mol0: {
      type: 'molecule',
      atoms: atoms.map((a, i) => (isElement(a) ? {
        label: a.label, location: [a.x, -a.y, a.z],
        ...(a.charge && { charge: a.charge }), ...(a.radical && { radical: a.radical }), ...(a.isotope && { isotope: a.isotope }),
        ...(a.implicitHCount !== undefined && { implicitHCount: a.implicitHCount }), ...(a.valence !== undefined && { explicitValence: a.valence }),
      } : { label: 'At', isotope: 100 + (i % 800), location: [a.x, -a.y, a.z] })),
      // Dative and hydrogen bonds are kept: the engine knows they add no valence.
      bonds: bonds.map((b) => ({ type: b.type <= 4 || NO_VALENCE.includes(b.type) ? b.type : 1, atoms: b.atoms, ...(b.stereo && { stereo: b.stereo }) })),
    },
  });
}

function parts(count, links) {
  const root = Array.from({ length: count }, (_, i) => i);
  const find = (i) => {
    while (root[i] !== i) {
      root[i] = root[root[i]];
      i = root[i];
    }
    return i;
  };
  for (const [a, b] of links) root[Math.max(find(a), find(b))] = Math.min(find(a), find(b));
  return root.map((_, i) => find(i));
}

/** Bonds that are part of a ring. */
export function ringBonds({ atoms, bonds, near }) {
  const order = new Array(atoms.length).fill(0);
  const low = new Array(atoms.length).fill(0);
  const inRing = new Set(bonds.keys());
  let n = 0;
  for (let start = 0; start < atoms.length; start += 1) {
    if (order[start]) continue;
    n += 1;
    order[start] = low[start] = n;
    const stack = [{ at: start, via: -1, next: 0 }];
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.next < near[top.at].length) {
        const { to, bond } = near[top.at][top.next];
        top.next += 1;
        if (bond === top.via) continue;
        if (order[to]) low[top.at] = Math.min(low[top.at], order[to]);
        else {
          n += 1;
          order[to] = low[to] = n;
          stack.push({ at: to, via: bond, next: 0 });
        }
      } else {
        stack.pop();
        const back = stack[stack.length - 1];
        if (!back) continue;
        low[back.at] = Math.min(low[back.at], low[top.at]);
        if (low[top.at] > order[back.at]) inRing.delete(top.via);
      }
    }
  }
  return inRing;
}

export const numbers = (text) => [...String(text || '').matchAll(/\(([\d,\s]+)\)/g)].flatMap((m) => m[1].split(',').map(Number)).filter(Number.isInteger);

/**
 * @param {object} struct the editor's drawing
 * @param {Function} ask (text, types) => the engine's own checks
 * @param {{ reaction: boolean, imported: string[], exported: string[] }} context
 */
export async function checkStructure(struct, ask, { imported = [], exported = [] } = {}) {
  const errors = [];
  const warnings = [];
  const report = (list) => (code, atomsAt, message, bondsAt = []) => {
    const at = [...new Set(atomsAt)].map((i) => i + 1);
    list.push({ atom: at[0] ?? null, atoms: at, bonds: bondsAt.map((b) => b.atoms.map((i) => i + 1).join('-')), code, message });
  };
  const error = report(errors);
  const warn = report(warnings);
  const g = flatten(struct);
  const { atoms, bonds, near } = g;
  const list = (at) => (at.length === 1 ? `atom ${at[0] + 1}` : `atoms ${at.slice(0, 12).map((i) => i + 1).join(', ')}${at.length > 12 ? ' …' : ''}`);
  const what = (i) => `${isElement(atoms[i]) ? nameOf(atoms[i].label) : atoms[i].label} (atom ${i + 1})`;

  if (atoms.length) {
    const found = await ask(engineText(g), ['valence', 'stereo']);
    // A structure from the 3D library: the picture is a flat projection of it.
    const solid = atoms.some((a) => Math.abs(a.z) > 1e-6);
    if (solid) warn('THREE_D_COORDINATES', [], 'This drawing has 3D coordinates and is shown as a flat projection. Bonds cross each other, and the stereochemistry is in the coordinates rather than in wedge bonds, so neither is checked here.');
    const rings = ringBonds(g);
    const element = (i) => atoms[i] && isElement(atoms[i]);

    /* ---- valence ---- */
    for (const i of numbers(found.valence).filter(element)) {
      const sum = near[i].reduce((n, { bond }) => n + ({ 1: 1, 2: 2, 3: 3, 4: 1.5, [DATIVE]: 0, [HYDROGEN_BOND]: 0 }[bonds[bond].type] ?? 1), 0);
      const charge = atoms[i].charge ? ` with charge ${signed(atoms[i].charge)}` : '';
      const count = (n) => `${WORDS[n] || n} bond${n === 1 ? '' : 's'}`;
      // Rules for how many bonds an atom may have hold for the main group on its own.
      // Metals, their neighbours and boron cages all break them legitimately.
      const metalBound = near[i].filter(({ to }) => element(to) && !NONMETAL.test(atoms[to].label)).length;
      const dative = near[i].filter(({ bond }) => NO_VALENCE.includes(bonds[bond].type)).length;
      if (!NONMETAL.test(atoms[i].label))
        warn('UNUSUAL_VALENCE', [i], `${what(i)}${charge} has ${count(near[i].length)}${dative ? `, ${dative} of them dative` : ''}, which is unusual for this element.`);
      else if (metalBound)
        warn('UNUSUAL_VALENCE', [i], `${what(i)}${charge} has ${count(near[i].length)}, ${metalBound === 1 ? 'one of them' : `${WORDS[metalBound] || metalBound} of them`} to a metal. That is more than usual, but normal in a metal complex.`);
      else if (atoms[i].label === 'B')
        warn('UNUSUAL_VALENCE', [i], `${what(i)}${charge} has ${count(near[i].length)}. That is more than usual, but normal in a boron cluster.`);
      else error('INVALID_VALENCE', [i], `${what(i)}${charge} has ${count(Math.ceil(sum))}${atoms[i].implicitHCount ? ` and ${atoms[i].implicitHCount} hydrogen${atoms[i].implicitHCount > 1 ? 's' : ''}` : ''}, which is not possible.`);
    }

    /* ---- charges and radicals ---- */
    atoms.forEach((a, i) => {
      if (!element(i)) return;
      const types = near[i].map(({ bond }) => bonds[bond].type);
      // Coordination compounds are drawn with formal charges of every kind.
      const metal = (k) => element(k) && !NONMETAL.test(atoms[k].label);
      const bound = near[i].some(({ to }) => metal(to));
      const c = a.charge;
      const multiple = types.includes(3) || types.includes(4);
      let odd = false;
      if (c && bound) odd = false;
      else if (c && NONMETAL.test(a.label)) {
        if (Math.abs(c) > 1 && !(near[i].length === 0 && /^(O|S|Se|Te|N|P)$/.test(a.label) && c < 0) && !(a.label === 'Si' && c === -2)) odd = true;
        else if (a.label === 'C') odd = !multiple;
        else if (a.label === 'O' && c > 0) odd = !multiple && !(types.includes(2) && near[i].every(({ bond }) => rings.has(bond)));
        else if (a.label === 'B' || a.label === 'Si') odd = c > 0;
        else if (HALOGEN.test(a.label)) odd = c > 0;
        else if (a.label === 'H') odd = near[i].length > 0;
        else if (a.label === 'P') odd = c < 0 && near[i].length < 6 && near[i].length > 0;
      } else if (c < 0 || c > 4) odd = isElement(a) && !near[i].length;
      if (odd) warn('UNUSUAL_CHARGE', [i], `${what(i)} has the unusual charge ${signed(c)}.`);
      for (const { to, bond } of near[i])
        if (to > i && c * atoms[to].charge > 0 && !metal(i) && !metal(to)) warn('UNUSUAL_CHARGE', [i, to], `Neighbouring atoms ${i + 1} and ${to + 1} both have a ${c > 0 ? 'positive' : 'negative'} charge.`, [bonds[bond]]);
      if (a.radical) warn('RADICAL', [i], `${what(i)} is a radical.`);
    });

    /* ---- aromatic rings ---- */
    const aromatic = bonds.filter((b) => b.type === 4);
    const loose = aromatic.filter((b) => !rings.has(bonds.indexOf(b)));
    if (loose.length) error('INVALID_AROMATICITY', loose.flatMap((b) => b.atoms), 'Aromatic bonds are only possible in a ring.', loose);
    else if (aromatic.length) {
      const wrong = new Set();
      for (const { missing, atoms: at } of aromaticTrouble(g)) {
        at.forEach((i) => wrong.add(i));
        if (missing) error('INVALID_AROMATICITY', at, `This aromatic ring needs a hydrogen on nitrogen, but the drawing does not state one (${list(at)}).`);
        else error('INVALID_AROMATICITY', at, 'This ring cannot be aromatic: its atoms cannot be paired up into double bonds. An atom or a hydrogen may be wrong or missing.');
      }
      for (const ring of smallAromaticRings(g)) if (!ring.some((i) => wrong.has(i))) warn('QUESTIONABLE_AROMATICITY', ring, `A ring of ${ring.length} atoms is drawn as aromatic, but does not have the 6 electrons that takes.`);
    }

    /* ---- stereochemistry ---- */
    // Three-bonded nitrogen turns inside out too quickly to be a stereocenter.
    const center = (i) => element(i) && !(atoms[i].label === 'N' && !atoms[i].charge && near[i].length < 4);
    const wedged = new Set(bonds.filter((b) => b.stereo === 1 || b.stereo === 6).map((b) => b.atoms[0]));
    const open = solid ? [] : trueCenters(g, numbers(found.stereo).filter((i) => center(i) && !wedged.has(i)));
    for (const i of open) warn('UNDEFINED_STEREOCENTER', [i], `${what(i)} is a stereocenter, but its configuration is not stated.`);
    for (const b of openDoubleBonds(g)) warn('UNDEFINED_DOUBLE_BOND', b.atoms, `The double bond between atoms ${b.atoms[0] + 1} and ${b.atoms[1] + 1} does not say whether it is E or Z.`, [b]);
    for (const i of wedged) {
      if (!element(i)) continue;
      const ends = near[i].filter(({ to }) => near[to].length === 1 && isElement(atoms[to])).map(({ to, bond }) => [atoms[to].label, atoms[to].charge, atoms[to].isotope, atoms[to].map, bonds[bond].type].join());
      const planar = near[i].some(({ bond }) => bonds[bond].type === 4 || (bonds[bond].type === 2 && /^(C|N)$/.test(atoms[i].label)));
      if (planar || near[i].length < 3 || new Set(ends).size < ends.length)
        warn('WEDGE_WITHOUT_STEREOCENTER', [i], `A wedge bond starts at ${what(i)}, which is not a stereocenter.`, near[i].map(({ bond }) => bonds[bond]).filter((b) => b.atoms[0] === i && (b.stereo === 1 || b.stereo === 6)));
    }

    /* ---- map numbers ---- */
    const sideOf = reactionSides(struct, atoms);
    const maps = new Map();
    atoms.forEach((a, i) => {
      if (!a.map) return;
      const key = `${sideOf(a.fragment)}:${a.map}`;
      maps.set(key, [...(maps.get(key) || []), i]);
    });
    for (const at of maps.values()) if (at.length > 1) error('DUPLICATE_ATOM_MAP', at, `Map number ${atoms[at[0]].map} is used ${at.length} times: ${list(at)}.`);

    /* ---- overlaps ---- */
    if (!solid) overlaps(g, rings, warn);

    /* ---- separate parts ---- */
    if (!struct.rxnArrows.size && !struct.multitailArrows?.size) looseParts(g, struct, warn, list);

    /* ---- query features ---- */
    const asking = atoms.flatMap((a, i) => (a.asks ? [i] : []));
    const askingBonds = bonds.filter((b) => (b.type >= 5 && b.type <= 8) || b.topology);
    if (asking.length || askingBonds.length)
      warn('QUERY_FEATURE', [...asking, ...askingBonds.flatMap((b) => b.atoms)], 'The drawing has query atoms or bonds, so it describes a search and not one compound.', askingBonds);
  }

  for (const text of imported) warn('IMPORT_INFORMATION_LOST', [], text);
  for (const text of exported) warn('EXPORT_INFORMATION_LOST', [], text);
  return { valid: !errors.length, errors, warnings };
}

/** Single aromatic rings of C, N, O and S that do not have 6 electrons. Fused rings and C=O rings are left alone. */
function smallAromaticRings({ atoms, bonds, near }) {
  const aromatic = bonds.filter((b) => b.type === 4);
  const part = parts(atoms.length, aromatic.map((b) => b.atoms));
  const rings = new Map();
  for (const b of aromatic) rings.set(part[b.atoms[0]], [...(rings.get(part[b.atoms[0]]) || []), b]);
  const out = [];
  for (const list of rings.values()) {
    const at = [...new Set(list.flatMap((b) => b.atoms))];
    if (at.length !== list.length) continue;
    let electrons = 0;
    for (const i of at) {
      const a = atoms[i];
      const outward = near[i].some(({ bond }) => bonds[bond].type === 2);
      if (outward || !/^(C|N|O|S)$/.test(a.label)) {
        electrons = null;
        break;
      }
      if (a.label === 'C') electrons += 1 - a.charge;
      else if (a.label === 'N') electrons += a.charge > 0 ? 1 : a.charge < 0 || near[i].length > 2 || a.implicitHCount > 0 ? 2 : 1;
      else electrons += a.charge > 0 ? 1 : 2;
    }
    if (electrons !== null && (electrons - 2) % 4 !== 0) out.push(at);
  }
  return out;
}

/** In a reaction the same number belongs on both sides, once each. */
function reactionSides(struct, atoms) {
  const arrows = [...struct.rxnArrows.values()];
  if (arrows.length !== 1) return () => '';
  const [p, q] = arrows[0].pos;
  const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const boxes = new Map();
  for (const a of atoms) {
    const b = boxes.get(a.fragment) || { n: 0, x: 0, y: 0 };
    b.n += 1;
    b.x += a.x;
    b.y += a.y;
    boxes.set(a.fragment, b);
  }
  return (fragment) => {
    const b = boxes.get(fragment);
    const along = ((b.x / b.n - p.x) * (q.x - p.x) + (b.y / b.n - p.y) * (q.y - p.y)) / length ** 2;
    return along < 0 ? 'reactant' : along > 1 ? 'product' : 'agent';
  };
}

function overlaps({ atoms, bonds, near }, rings, warn) {
  const at = (i) => atoms[i];
  const lengths = bonds.map((b) => Math.hypot(at(b.atoms[0]).x - at(b.atoms[1]).x, at(b.atoms[0]).y - at(b.atoms[1]).y)).sort((x, y) => x - y);
  const unit = lengths[Math.floor(lengths.length / 2)] || 1;
  const system = parts(atoms.length, bonds.filter((_, i) => rings.has(i)).map((b) => b.atoms));
  const touching = new Set();
  // Sorted by x, so that only near neighbours are compared.
  const order = atoms.map((_, i) => i).sort((i, j) => at(i).x - at(j).x);
  order.forEach((i, n) => {
    for (let k = n + 1; k < order.length && at(order[k]).x - at(i).x < 0.25 * unit; k += 1) {
      const j = order[k];
      if (Math.hypot(at(i).x - at(j).x, at(i).y - at(j).y) >= 0.25 * unit) continue;
      touching.add(i).add(j);
      const pair = [i, j].sort((x, y) => x - y);
      warn('OVERLAPPING_ATOMS', pair, `Atoms ${pair[0] + 1} and ${pair[1] + 1} lie on top of each other.`);
    }
  });

  const plain = bonds.map((b, i) => ({ b, i, p: at(b.atoms[0]), q: at(b.atoms[1]) })).filter(({ b }) => b.type < 9)
    .map((s) => ({ ...s, left: Math.min(s.p.x, s.q.x), right: Math.max(s.p.x, s.q.x) })).sort((s, t) => s.left - t.left);
  const turn = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  plain.forEach((s, n) => {
    for (let k = n + 1; k < plain.length && plain[k].left <= s.right; k += 1) {
      const t = plain[k];
      if (s.b.atoms.some((i) => t.b.atoms.includes(i) || touching.has(i)) || t.b.atoms.some((i) => touching.has(i))) continue;
      // Bridged rings cannot be drawn flat without crossing bonds.
      if (rings.has(s.i) && rings.has(t.i) && system[s.b.atoms[0]] === system[t.b.atoms[0]]) continue;
      if (turn(s.p, s.q, t.p) * turn(s.p, s.q, t.q) < 0 && turn(t.p, t.q, s.p) * turn(t.p, t.q, s.q) < 0)
        warn('OVERLAPPING_BONDS', [...s.b.atoms, ...t.b.atoms], `The bonds ${s.b.atoms.map((i) => i + 1).join('–')} and ${t.b.atoms.map((i) => i + 1).join('–')} cross each other.`, [s.b, t.b]);
    }
    // An atom on a bond it does not belong to looks connected, but is not.
    const [u, v] = s.b.atoms;
    const len = Math.hypot(s.q.x - s.p.x, s.q.y - s.p.y);
    if (!len) return;
    atoms.forEach((a, i) => {
      if (i === u || i === v || a.x < s.left - unit || a.x > s.right + unit || touching.has(i)) return;
      if (near[i].some(({ to }) => to === u || to === v) || (near[i].length && system[i] === system[u] && rings.has(s.i))) return;
      const along = ((a.x - s.p.x) * (s.q.x - s.p.x) + (a.y - s.p.y) * (s.q.y - s.p.y)) / len ** 2;
      if (along > 0.05 && along < 0.95 && Math.abs(turn(s.p, s.q, a)) / len < 0.1 * unit)
        warn('OVERLAPPING_BONDS', [i, u, v], `Atom ${i + 1} lies on the bond ${u + 1}–${v + 1} without being connected to it.`, [s.b]);
    });
  });
}

/** Salts, hydrates and inorganic parts are expected next to a molecule; other parts may be a bond that was forgotten. */
function looseParts({ atoms, bonds, near }, struct, warn, list) {
  const part = parts(atoms.length, bonds.map((b) => b.atoms));
  const groups = new Map();
  part.forEach((p, i) => groups.set(p, [...(groups.get(p) || []), i]));
  // The records of an SDF file are separate molecules by design.
  const recordOf = (at) => JSON.stringify(struct.frags.get(atoms[at[0]].fragment)?.properties || '');
  const records = new Map();
  for (const at of groups.values()) records.set(recordOf(at), [...(records.get(recordOf(at)) || []), at]);
  for (const members of records.values()) {
    if (members.length < 2) continue;
    const organic = (at) => at.some((i) => atoms[i].label === 'C');
    const sorted = [...members].sort((x, y) => organic(y) - organic(x) || y.length - x.length);
    const charge = (at) => at.reduce((n, i) => n + atoms[i].charge, 0);
    const balanced = members.some((at) => charge(at)) && members.reduce((n, at) => n + charge(at), 0) === 0;
    // A small organic acid next to an amine is a salt drawn without charges, such as a maleate.
    const doubleO = (i) => near[i].filter(({ to, bond }) => bonds[bond].type === 2 && atoms[to].label === 'O').length;
    const acid = (at) => at.some((i) => atoms[i].label === 'O' && near[i].length === 1 && bonds[near[i][0].bond].type === 1
      && doubleO(near[i][0].to) >= (atoms[near[i][0].to].label === 'S' ? 2 : 1));
    const base = (at) => at.some((i) => atoms[i].label === 'N' && !near[i].some(({ to }) => doubleO(to)));
    const salt = (at) => (acid(at) ? members.some((other) => base(other) && !acid(other)) : base(at) && members.some(acid));
    const odd = sorted.slice(1).filter((at) => {
      if (charge(at) && balanced) return false;
      if (at.length <= 14 && salt(at)) return false;
      return organic(at) || !at.every((i) => isElement(atoms[i]));
    });
    for (const at of odd) warn('DISCONNECTED_FRAGMENT', at, `${at.length === 1 ? `${nameOf(atoms[at[0]].label)} (atom ${at[0] + 1}) is` : `A part of ${at.length} atoms (${list(at)}) is`} not connected to the rest.`);
    const total = members.reduce((n, at) => n + charge(at), 0);
    if (total) warn('UNBALANCED_CHARGE', members.flatMap((at) => at.filter((i) => atoms[i].charge)), `The charges of the separate parts do not add up to zero, but to ${total > 0 ? '+' : '−'}${Math.abs(total)}.`);
  }
}
