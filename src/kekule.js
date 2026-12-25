/*
 * Writes aromatic rings with single and double bonds where that is needed.
 *
 * An aromatic pyrrole or pyridone does not show which nitrogen has the hydrogen.
 * MOL and MRV have no common way to say so, and most programs then refuse the
 * ring. The engine's own dearomatization stops at query atoms and at rings with
 * a C=O, so the bonds are placed here.
 */

const NEVER = 0; // no double bond inside the ring, like the O of furan
const MUST = 1;
const MAY = 2; // not stated; better with one
const STEPS = 20000;

/** @returns {Map<number, number>} what each aromatic atom needs */
function needs(mol) {
  const at = new Map();
  for (const b of mol.bonds) {
    for (const i of b.atoms) {
      const n = at.get(i) || { ring: false, bonds: 0, outward: false };
      n.bonds += 1;
      if (b.type === 4) n.ring = true;
      if (b.type === 2) n.outward = true;
      at.set(i, n);
    }
  }
  const out = new Map();
  for (const [i, n] of at) {
    if (!n.ring) continue;
    const { label, type, charge = 0, implicitHCount: h } = mol.atoms[i];
    if (type || !/^[A-Z][a-z]?$/.test(label) || /^(A|Q|X|M|R|G|L)$/.test(label)) out.set(i, MAY);
    else if (/^(N|P|As)$/.test(label)) {
      if (charge > 0) out.set(i, MUST);
      else if (charge < 0) out.set(i, NEVER);
      else if (n.outward) out.set(i, MUST); // pentavalent n(=O)
      else if (n.bonds > 2 || h > 0) out.set(i, NEVER);
      else out.set(i, h === 0 ? MUST : MAY);
    } else if (/^(O|S|Se|Te)$/.test(label)) out.set(i, charge > 0 ? MUST : NEVER);
    else if (/^(C|Si|Ge)$/.test(label)) out.set(i, charge || n.outward || n.bonds > 3 ? NEVER : MUST);
    else out.set(i, NEVER);
  }
  return out;
}

/** Pairs atoms so that all that must have a double bond get one, leaving at most `spare` others without. */
function pairUp(near, need, spare) {
  const partner = new Map();
  let steps = 0;
  const free = (i) => !partner.has(i);
  const go = (left) => {
    steps += 1;
    if (steps > STEPS) return false;
    // The atom with the fewest choices goes first; that settles nearly every ring without going back.
    let at = null;
    let options = null;
    for (const [i, n] of need) {
      if (n === NEVER || !free(i)) continue;
      const o = near.get(i).filter((j) => need.get(j) !== NEVER && free(j));
      if (options && (o.length > options.length || (o.length === options.length && n !== MUST))) continue;
      at = i;
      options = o;
    }
    if (at === null) return true;
    for (const j of options) {
      partner.set(at, j).set(j, at);
      if (go(left)) return true;
      partner.delete(at);
      partner.delete(j);
    }
    if (need.get(at) !== MAY || !left) return false;
    partner.set(at, null);
    if (go(left - 1)) return true;
    partner.delete(at);
    return false;
  };
  return go(spare) ? partner : null;
}

/**
 * @param {object} ket changed in place if needed
 * @param {boolean} all write every aromatic ring this way, needed or not
 * @returns {boolean} false if the rings need it but no arrangement was found
 */
export function placeDoubleBonds(ket, all = false) {
  const todo = [];
  let needed = all;
  for (const mol of Object.values(ket)) {
    if (mol?.type !== 'molecule' || !mol.bonds?.some((b) => b.type === 4)) continue;
    const need = needs(mol);
    const near = new Map([...need.keys()].map((i) => [i, []]));
    for (const b of mol.bonds) {
      if (b.type !== 4) continue;
      near.get(b.atoms[0]).push(b.atoms[1]);
      near.get(b.atoms[1]).push(b.atoms[0]);
    }
    let partner = null;
    const spare = [...need.values()].filter((n) => n === MAY).length;
    for (let s = 0; s <= spare && !partner; s += 1) partner = pairUp(near, need, s);
    const holds = (i) => {
      const { label, charge, implicitHCount } = mol.atoms[i];
      return implicitHCount > 0 || (!charge && /^(N|P|As)$/.test(label) && !partner?.get(i) && mol.bonds.filter((b) => b.atoms.includes(i)).length === 2);
    };
    if (!partner) {
      if ([...need.keys()].some((i) => mol.atoms[i].implicitHCount > 0)) return false;
      continue; // nothing to state; stays aromatic
    }
    needed ||= [...need.keys()].some(holds);
    todo.push({ mol, partner });
  }
  if (!needed) return true;
  for (const { mol, partner } of todo) {
    for (const b of mol.bonds) {
      if (b.type !== 4) continue;
      const [x, y] = b.atoms;
      b.type = partner.get(x) === y ? 2 : 1;
      delete mol.atoms[x].implicitHCount;
      delete mol.atoms[y].implicitHCount;
    }
  }
  return true;
}

/**
 * Groups of connected aromatic atoms that cannot be written with single and double bonds.
 * missing: it works only if an atom gets a hydrogen that the drawing does not state.
 */
export function aromaticTrouble(mol) {
  const need = needs(mol);
  const near = new Map([...need.keys()].map((i) => [i, []]));
  for (const b of mol.bonds) {
    if (b.type !== 4) continue;
    near.get(b.atoms[0]).push(b.atoms[1]);
    near.get(b.atoms[1]).push(b.atoms[0]);
  }
  const out = [];
  const seen = new Set();
  for (const start of need.keys()) {
    if (seen.has(start)) continue;
    const group = new Set([start]);
    for (const i of group) for (const j of near.get(i)) group.add(j);
    group.forEach((i) => seen.add(i));
    const own = new Map([...group].map((i) => [i, need.get(i)]));
    const spare = [...own.values()].filter((n) => n === MAY).length;
    if (pairUp(near, own, 0)) continue;
    const possible = Array.from({ length: spare }, (_, s) => s + 1).some((s) => pairUp(near, own, s));
    const open = [...group].filter((i) => own.get(i) === MAY && /^(N|P|As)$/.test(mol.atoms[i].label));
    if (possible && !open.length) continue; // a query atom may be anything
    out.push({ missing: possible, atoms: (possible ? open : [...group]).sort((x, y) => x - y) });
  }
  return out;
}
