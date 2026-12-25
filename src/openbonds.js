/*
 * Double bonds whose E/Z geometry the source does not state.
 *
 * SMILES, InChI and files without coordinates have to be laid out, and any
 * layout puts the substituents on one side or the other. Read back, that looks
 * like a stated geometry: CC=CC would return as C/C=C/C. The bonds the source
 * left open are therefore marked "either" (drawn crossed), which every format
 * with coordinates can store and which SMILES and InChI write as unspecified.
 */

const EITHER = 3; // KET bond stereo: cis or trans
const SMALLEST_RING = 8; // smaller rings can only be cis

/**
 * Atom order, "=" bonds and stated geometry of a SMILES, CXSMILES, reaction
 * SMILES or simple SMARTS. Null if the text uses anything else.
 */
export function readSmiles(text) {
  const [, core, rest] = /^\s*(\S+)(?:\s+([\s\S]*))?$/.exec(text) || [];
  if (!core) return null;
  const atoms = []; // element or null
  const bonds = []; // in writing order; a ring closure counts where it closes
  const leaning = new Set(); // atoms with a / or \ bond
  const branches = [];
  const rings = new Map();
  let prev = null;
  let bond = '';
  const join = (a, b, how) => {
    bonds.push({ a, b, double: how === '=' });
    if (/[/\\]/.test(how)) leaning.add(a).add(b);
  };
  const atom = (label) => {
    const at = atoms.push(label) - 1;
    if (prev !== null) join(prev, at, bond);
    prev = at;
    bond = '';
  };
  for (let i = 0; i < core.length; i += 1) {
    const c = core[i];
    if (c === '[') {
      let depth = 1;
      const from = i + 1;
      while (depth && (i += 1) < core.length) depth += core[i] === '[' ? 1 : core[i] === ']' ? -1 : 0;
      if (depth) return null;
      atom(/^\d*([A-Z][a-z]?|[a-z]{1,2})(?=[@H+\-:]|$)/.exec(core.slice(from, i))?.[1] || null);
    } else if (/[A-Za-z*]/.test(c)) {
      const two = /^(Cl|Br)/.exec(core.slice(i, i + 2));
      if (two) i += 1;
      else if (!/[BCNOPSFIHbcnops*Aa]/.test(c)) return null;
      atom(two ? two[0] : /[*Aa]/.test(c) ? null : c);
    } else if (c === '(') branches.push(prev);
    else if (c === ')') {
      if (!branches.length) return null;
      prev = branches.pop();
    } else if (c === '.' || c === '>') {
      prev = null;
      bond = '';
    } else if (/[\d%]/.test(c)) {
      const n = c !== '%' ? c : (/^%(\d\d|\(\d+\))/.exec(core.slice(i)) || [])[1];
      if (!n || prev === null) return null;
      if (c === '%') i += n.length;
      const key = Number(n.replace(/\D/g, ''));
      const open = rings.get(key);
      if (open) {
        rings.delete(key);
        join(open.at, prev, open.bond || bond);
        if (/[/\\]/.test(bond)) leaning.add(open.at).add(prev);
      } else rings.set(key, { at: prev, bond });
      bond = '';
    } else if (/[-=#:~$/\\@!&,;?]/.test(c)) bond += c;
    else return null;
  }
  if (rings.size || branches.length) return null;

  // CXSMILES states the geometry of ring bonds in lists: |c:2,t:7|
  const stated = new Set();
  const extra = /^\|([^|]*)\|/.exec(rest || '')?.[1] || '';
  for (const [, list] of extra.matchAll(/(?:^|,)[ct]:(\d+(?:,\d+)*)/g)) for (const n of list.split(',')) stated.add(Number(n));

  // The editor's format keeps connected parts together, in order of their first atom.
  const part = atoms.map((_, i) => i);
  const root = (i) => {
    while (part[i] !== i) i = part[i];
    return i;
  };
  for (const { a, b } of bonds) {
    const [x, y] = [root(a), root(b)];
    part[Math.max(x, y)] = Math.min(x, y);
  }
  const order = atoms.map((_, i) => i).sort((x, y) => root(x) - root(y) || x - y);
  const place = [];
  order.forEach((old, now) => { place[old] = now; });
  return {
    labels: order.map((i) => atoms[i]),
    leaning: new Set([...leaning].map((i) => place[i])),
    doubles: new Set(bonds.filter((b) => b.double).map((b) => pair(place[b.a], place[b.b]))),
    stated: new Set(bonds.filter((_, i) => stated.has(i)).map((b) => pair(place[b.a], place[b.b]))),
  };
}

/** CXSMILES reduced to what plain SMILES needs for its double bonds: the ring lists. */
export function withoutExtras(cxsmiles) {
  const [, core, extra = ''] = /^(.*?)(?:\s+\|(.*)\|)?\s*$/s.exec(cxsmiles);
  const lists = [...extra.matchAll(/(?:^|,)([ct]:\d+(?:,\d+)*)/g)].map((m) => m[1]);
  return lists.length ? `${core} |${lists.join(',')}|` : core;
}

const pair = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);

const moleculesOf = (ket) => (ket.root?.nodes || []).filter((n) => n.$ref && ket[n.$ref]?.type === 'molecule').map((n) => ket[n.$ref]);

/** Neighbours and symmetry of one molecule. */
function analyse(mol, isStated) {
  const atoms = mol.atoms || [];
  const near = atoms.map(() => []);
  for (const bond of mol.bonds || []) {
    const [a, b] = bond.atoms;
    near[a]?.push({ to: b, bond });
    near[b]?.push({ to: a, bond });
  }
  const doublesAt = (i) => near[i].filter((n) => n.bond.type === 2);

  let ranks = null;
  /** Atoms with the same rank are interchangeable. */
  const rank = () => {
    if (ranks) return ranks;
    let now = atoms.map((a, i) => {
      const seen = new Map([[i, 0]]);
      const steps = [];
      for (const [at, d] of seen) {
        steps[d] = (steps[d] || 0) + 1;
        for (const { to } of near[at]) if (!seen.has(to)) seen.set(to, d + 1);
      }
      return JSON.stringify([a.type, a.label, a.elements, a.isotope, a.charge, a.radical, a.explicitValence, a.implicitHCount, a.mapping, a.$refs, steps]);
    });
    for (let count = 0; ;) {
      const ids = new Map([...new Set(now)].sort().map((k, i) => [k, i]));
      ranks = now.map((k) => ids.get(k));
      if (ids.size === count) return ranks;
      count = ids.size;
      now = ranks.map((r, i) => JSON.stringify([r, near[i].map((n) => [n.bond.type, ranks[n.to]]).sort((x, y) => x[0] - y[0] || x[1] - y[1])]));
    }
  };

  /** Swapping two equal substituents changes nothing, unless they hold stereo elements themselves. */
  const interchangeable = (end, [x, y]) => {
    const r = rank();
    if (r[x] !== r[y]) return false;
    const seen = new Set([end, x]);
    for (const at of seen) if (at !== end) for (const { to } of near[at]) seen.add(to);
    const ring = seen.has(y);
    for (const at of seen) {
      if (at === end) continue;
      if (atoms[at].stereoLabel || doublesAt(at).some(({ bond }) => isStated(bond))) return false;
      if (!ring) continue;
      // An atom on the axis of the ring, such as C4 in 4-methylcyclohexylidene.
      const others = near[at].map((n) => n.to);
      if (others.length < 3) continue;
      // Flat atoms, and nitrogen, which turns inside out, have no two sides.
      if (near[at].some((n) => n.bond.type === 4 || (n.bond.type === 2 && near[n.to].length === 1))) continue;
      if (atoms[at].label === 'N' && !atoms[at].charge && others.length === 3) continue;
      const same = others.flatMap((p, i) => others.slice(i + 1).filter((q) => r[p] === r[q] && seen.has(p) && seen.has(q)).map((q) => [p, q]));
      if (same.some((two) => {
        const left = others.filter((o) => !two.includes(o));
        return left.length === 1 || r[left[0]] !== r[left[1]];
      })) return false;
    }
    return true;
  };

  return { near, doublesAt, interchangeable, rank };
}

/**
 * Double bonds that can be E or Z, as { bond, ends, ring }. In a chain of three
 * double bonds the first one is returned, with the ends of the chain: every
 * program understands "either" there, but not on the middle one.
 */
function stereogenic(mol, isStated) {
  const atoms = mol.atoms || [];
  const { near, doublesAt, interchangeable } = analyse(mol, isStated);

  /** Follows cumulated double bonds from one side of the bond to the end of the chain. */
  const endOf = (from, bond) => {
    let at = from;
    let last = bond;
    for (let steps = 0; ; steps += 1) {
      const more = doublesAt(at).filter((n) => n.bond !== last);
      if (!more.length) return { at, steps, last };
      if (near[at].length !== 2 || steps > atoms.length) return null;
      last = more[0].bond;
      at = more[0].to;
    }
  };
  const twoSided = ({ at, last }) => {
    const others = near[at].filter((n) => n.bond !== last).map((n) => n.to);
    if (others.length === 1) return !(atoms[at].label === 'C' && atoms[others[0]].label === 'H');
    return others.length === 2 && !interchangeable(at, others);
  };
  const ringSize = (bond) => {
    const [a, b] = bond.atoms;
    const far = new Map([[a, 1]]);
    for (const [at, size] of far) {
      for (const n of near[at]) {
        if (n.bond === bond) continue;
        if (n.to === b) return size + 1;
        if (!far.has(n.to)) far.set(n.to, size + 1);
      }
    }
    return Infinity;
  };

  const found = [];
  for (const bond of mol.bonds || []) {
    if (bond.type !== 2) continue;
    const ends = bond.atoms.map((i) => endOf(i, bond));
    if (!ends[0] || !ends[1] || ends[0].steps !== ends[1].steps) continue;
    const size = ringSize(bond);
    if (size >= SMALLEST_RING && ends.every(twoSided)) found.push({ bond: ends[0].last, ends: ends.map((e) => e.at), ring: size < Infinity });
  }
  return found;
}

/**
 * Marks the open double bonds in a freshly laid out structure.
 * @param {object} ket changed in place
 * @param {?string} smiles what it was laid out from; null if the source has no way to state geometry
 * @returns {boolean} false if the source could not be matched with the result
 */
export function markOpenBonds(ket, smiles) {
  const source = smiles === null ? null : readSmiles(smiles);
  const mols = moleculesOf(ket);
  const labels = mols.flatMap((m) => (m.atoms || []).map((a) => a.label));
  let matched = smiles === null
    || (source !== null && labels.length === source.labels.length
      && labels.every((l, i) => !source.labels[i] || !l || !/^[A-Z][a-z]?$/.test(l) || /^[DT]$/.test(l) || l.toLowerCase() === source.labels[i].toLowerCase()));
  const todo = [];
  let start = 0;
  for (const mol of mols) {
    const from = start;
    start += (mol.atoms || []).length;
    const key = (bond) => pair(bond.atoms[0] + from, bond.atoms[1] + from);
    const isStated = (bond) => Boolean(source) && (source.stated.has(key(bond)) || bond.atoms.every((i) => source.leaning.has(i + from)));
    for (const { bond, ends } of stereogenic(mol, isStated)) {
      if (source && !source.doubles.has(key(bond))) matched = false;
      if (!source || !(source.stated.has(key(bond)) || ends.every((i) => source.leaning.has(i + from)))) todo.push(bond);
    }
  }
  // Without a match nothing is known about single bonds, but a text that states no geometry at all leaves every bond open.
  if (!matched && (/[/\\]/.test(smiles) || /[|,][ct]:\d/.test(smiles))) return todo.length === 0;
  for (const bond of todo) bond.stereo = EITHER;
  return true;
}

export const hasOpenBonds = (ket) => moleculesOf(ket).some((m) => (m.bonds || []).some((b) => b.type === 2 && b.stereo === EITHER));

/** Does it hold a cis or trans double bond in a large ring? */
export const hasRingGeometry = (ket) => moleculesOf(ket).some((m) => stereogenic(m, () => true).some(({ bond, ring }) => ring && bond.stereo !== EITHER));

/** More than one atom, all in the same place: the source had no coordinates. */
export const isStacked = (ket) => {
  const mols = moleculesOf(ket).filter((m) => (m.atoms || []).every((a) => a.location));
  const atoms = mols.flatMap((m) => m.atoms || []);
  return atoms.length > 1 && atoms.every((a) => a.location.every((v, i) => Math.abs(v - atoms[0].location[i]) < 1e-6));
};

/** E/Z double bonds of a drawing that are marked as open: crossed, or with a wavy bond at one end. */
export function openDoubleBonds(mol) {
  const wavy = new Set(mol.bonds.filter((b) => b.stereo === 4).map((b) => b.atoms[0]));
  return stereogenic(mol, () => false).filter(({ bond, ends }) => bond.stereo === EITHER || ends.some((i) => wavy.has(i))).map(({ bond }) => bond);
}

/** Leaves out atoms of which two substituents are the same; the engine reports some of those as stereocenters. */
export function trueCenters(mol, candidates) {
  const { near, interchangeable, rank } = analyse(mol, () => false);
  /** Size of the smallest ring through x, i and y. */
  const ring = (i, x, y) => {
    const far = new Map([[x, 2]]);
    for (const [at, size] of far) {
      if (at === y) return size + 1;
      if (size < 8) for (const { to } of near[at]) if (to !== i && !far.has(to)) far.set(to, size + 1);
    }
    return Infinity;
  };
  /** The bridgeheads of norbornane or adamantane: the cage leaves no choice as long as two of its sides are the same. */
  const caged = (i, to) => {
    const inside = to.filter((x) => to.some((y) => x !== y && ring(i, x, y) < SMALLEST_RING));
    const r = rank();
    return inside.length === 3 && inside.every((x) => inside.every((y) => x === y || ring(i, x, y) < SMALLEST_RING)) && new Set(inside.map((x) => r[x])).size < 3;
  };
  return candidates.filter((i) => {
    const to = near[i].map((n) => n.to);
    return !caged(i, to) && !to.some((x, k) => to.slice(k + 1).some((y) => interchangeable(i, [x, y])));
  });
}
