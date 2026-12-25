/*
 * Which atoms and bonds are aromatic, for a molecule written with single and
 * double bonds. Follows the rules RDKit uses, so that descriptors agree with it.
 */

/** Smallest set of smallest rings, as lists of atoms. */
export function smallestRings(mol) {
  const { near, atoms } = mol;
  const bondId = new Map();
  let count = 0;
  near.forEach((list, a) => list.forEach((b) => {
    if (b.ring && a < b.to) {
      bondId.set(`${a}-${b.to}`, count);
      count += 1;
    }
  }));
  if (!count) return [];
  const id = (a, b) => bondId.get(a < b ? `${a}-${b}` : `${b}-${a}`);
  const inRing = atoms.map((_, a) => near[a].some((b) => b.ring));
  const nodes = inRing.filter(Boolean).length;
  const seenPart = new Set();
  let partsCount = 0;
  inRing.forEach((yes, a) => {
    if (!yes || seenPart.has(a)) return;
    partsCount += 1;
    const part = new Set([a]);
    for (const x of part) for (const b of near[x]) if (b.ring) part.add(b.to);
    part.forEach((x) => seenPart.add(x));
  });
  const wanted = count - nodes + partsCount;

  // Candidates: for every atom and every bond, the two shortest ways that meet there.
  const found = new Map();
  atoms.forEach((_, start) => {
    if (!inRing[start]) return;
    const from = new Map([[start, null]]);
    const depth = new Map([[start, 0]]);
    for (const [a] of from) for (const b of near[a]) if (b.ring && !from.has(b.to)) {
      from.set(b.to, a);
      depth.set(b.to, depth.get(a) + 1);
    }
    const way = (a) => {
      const out = [];
      for (let x = a; x !== null; x = from.get(x)) out.push(x);
      return out;
    };
    for (const [a] of from) for (const b of near[a]) {
      if (!b.ring || a > b.to || !from.has(b.to) || from.get(a) === b.to || from.get(b.to) === a) continue;
      const [p, q] = [way(a), way(b.to)];
      if (p.some((x) => x !== start && q.includes(x))) continue;
      const ring = [...p, ...q.slice(0, -1).reverse()];
      const key = [...ring].sort((x, y) => x - y).join();
      if (!found.has(key)) found.set(key, ring);
    }
  });
  // Keep the smallest independent ones.
  const rows = [];
  const out = [];
  for (const ring of [...found.values()].sort((x, y) => x.length - y.length)) {
    let bits = 0n;
    ring.forEach((a, i) => { bits |= 1n << BigInt(id(a, ring[(i + 1) % ring.length])); });
    for (const row of rows) if (bits & row.top) bits ^= row.bits;
    if (!bits) continue;
    rows.push({ bits, top: 1n << BigInt(bits.toString(2).length - 1) });
    out.push(ring);
    if (out.length === wanted) break;
  }
  return out;
}

const OUTER = { 5: 3, 6: 4, 7: 5, 8: 6, 14: 4, 15: 5, 16: 6, 33: 5, 34: 6, 52: 6 };
const VALENCE = { 5: 3, 6: 4, 7: 3, 8: 2, 14: 4, 15: 3, 16: 2, 33: 3, 34: 2, 52: 2 };
const PULL = { 5: 2.04, 6: 2.55, 7: 3.04, 8: 3.44, 14: 1.9, 15: 2.19, 16: 2.58, 33: 2.18, 34: 2.55, 52: 2.1, 9: 3.98 };

/** Electrons an atom can give to a ring: [least, most], or null if it breaks the ring. */
function donates(mol, i) {
  const a = mol.atoms[i];
  const usual = VALENCE[a.number];
  if (usual === undefined) return null;
  const list = mol.near[i];
  const doubles = list.filter((b) => b.order > 1);
  if (doubles.length > 1 || a.connections > 3) return null;
  if (a.valence > usual + (a.charge > 0 && a.number !== 6 ? a.charge : 0) && !(a.number === 7 && doubles.length === 1)) return null;
  const pairs = Math.max(0, OUTER[a.number] - usual - a.charge);
  let electrons = usual - a.connections + pairs - (a.radical ? 1 : 0);
  if (electrons > 1 && a.valence - a.connections > 1) electrons = 1;
  const outside = doubles.find((b) => !b.ring);
  if (electrons < 0) return null;
  if (electrons === 0) return outside ? [0, 0] : doubles.length ? [1, 1] : null;
  if (electrons === 1) {
    if (outside) return (PULL[mol.atoms[outside.to].number] || 0) > PULL[a.number] ? [0, 0] : [1, 1];
    if (doubles.length) return [1, 1];
    return a.charge === 1 ? [0, 0] : null;
  }
  if (outside) electrons -= 1;
  return electrons % 2 ? [1, 1] : [2, 2];
}

/** Sets aromatic on atoms and bonds of mol, and returns its rings. */
export function markAromatic(mol) {
  const rings = smallestRings(mol);
  const gives = new Map();
  const give = (i) => {
    if (!gives.has(i)) gives.set(i, donates(mol, i));
    return gives.get(i);
  };
  const usable = rings.filter((r) => r.every((i) => give(i)));
  const edges = usable.map((r) => r.map((a, i) => {
    const b = r[(i + 1) % r.length];
    return a < b ? `${a}-${b}` : `${b}-${a}`;
  }));
  const fused = usable.map((_, i) => usable.flatMap((__, j) => (i !== j && edges[i].filter((e) => edges[j].includes(e)).length === 1 ? [j] : [])));
  const aromatic = new Set(); // bonds
  const done = new Set(); // rings

  const huckel = (atomsIn) => {
    const n = [...atomsIn].reduce((sum, i) => sum + give(i)[0], 0);
    return n === 2 ? true : n >= 6 && (n - 2) % 4 === 0;
  };
  const test = (set) => {
    const times = new Map();
    for (const r of set) for (const e of edges[r]) times.set(e, (times.get(e) || 0) + 1);
    const outline = [...times].filter(([, n]) => n === 1).map(([e]) => e);
    const around = new Set(outline.flatMap((e) => e.split('-').map(Number)));
    if (!huckel(around)) return;
    outline.forEach((e) => aromatic.add(e));
    set.forEach((r) => done.add(r));
  };
  // Single rings first, then fused ones, as the whole can be aromatic where a part is not.
  const groups = [];
  const seen = new Set();
  usable.forEach((_, i) => {
    if (seen.has(i)) return;
    const g = new Set([i]);
    for (const r of g) fused[r].forEach((j) => g.add(j));
    g.forEach((r) => seen.add(r));
    groups.push([...g]);
  });
  for (const group of groups) {
    group.forEach((r) => test([r]));
    let level = group.map((r) => [r]);
    for (let size = 2; size <= Math.min(6, group.length) && done.size < usable.length; size += 1) {
      const next = new Map();
      for (const set of level) for (const r of set) for (const j of fused[r]) {
        if (set.includes(j)) continue;
        const more = [...set, j].sort((x, y) => x - y);
        next.set(more.join(), more);
      }
      level = [...next.values()].slice(0, 3000);
      for (const set of level) if (!set.every((r) => done.has(r))) test(set);
      if (group.every((r) => done.has(r))) break;
    }
  }
  for (const e of aromatic) {
    const [a, b] = e.split('-').map(Number);
    mol.atoms[a].aromatic = true;
    mol.atoms[b].aromatic = true;
    mol.near[a].find((x) => x.to === b).aromatic = true;
    mol.near[b].find((x) => x.to === a).aromatic = true;
  }
  return rings;
}
