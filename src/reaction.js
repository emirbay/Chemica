/*
 * Which molecule is a reactant, an agent or a product?
 *
 * On the canvas a reaction is only molecules, "+" signs and an arrow. The
 * drawing engine guesses roles from that geometry, and in some layouts merges
 * or loses components. Roles are therefore worked out here:
 *  - on import, the layout is kept only if it reads back as the roles in the
 *    file; otherwise the components are lined up so that it does
 *  - on export, roles are assigned by position along the arrow, and every
 *    component is guaranteed to end up on exactly one side
 */
import { meanBond, mergeGraphs, ConversionError } from './mrv.js';

const SIDES = ['reactants', 'agents', 'products'];

function box(atoms) {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (const a of atoms) {
    b.x0 = Math.min(b.x0, a.x);
    b.x1 = Math.max(b.x1, a.x);
    b.y0 = Math.min(b.y0, a.y);
    b.y1 = Math.max(b.y1, a.y);
  }
  return { ...b, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: b.y1 - b.y0 };
}

/** Connected components; atoms sharing an S-group also stay together. */
function components(g) {
  const parent = new Map(g.atoms.map((a) => [a.id, a.id]));
  const root = (i) => {
    let r = i;
    while (parent.get(r) !== r) r = parent.get(r);
    parent.set(i, r);
    return r;
  };
  const join = (a, b) => parent.set(root(a), root(b));
  g.bonds.forEach((b) => join(b.refs[0], b.refs[1]));
  g.sgroups.forEach((s) => s.atoms.forEach((a) => join(a, s.atoms[0])));
  const out = new Map();
  for (const a of g.atoms) {
    const r = root(a.id);
    if (!out.has(r)) out.set(r, []);
    out.get(r).push(a);
  }
  return [...out.values()];
}

function subgraph(g, atoms) {
  const ids = new Set(atoms.map((a) => a.id));
  return {
    atoms: g.atoms.filter((a) => ids.has(a.id)),
    bonds: g.bonds.filter((b) => ids.has(b.refs[0])),
    sgroups: g.sgroups.filter((s) => ids.has(s.atoms[0])),
    chiral: g.chiral,
  };
}

/** Splits one drawing into { reactants, agents, products } using the arrow and plus signs. */
export function assignRoles(graph, arrow, pluses) {
  const [p, q] = arrow;
  const len = Math.hypot(q.x - p.x, q.y - p.y);
  if (!len) throw new ConversionError('The reaction arrow has no length');
  const u = { x: (q.x - p.x) / len, y: (q.y - p.y) / len };
  const along = (o) => (o.x - p.x) * u.x + (o.y - p.y) * u.y;
  const across = (o) => -(o.x - p.x) * u.y + (o.y - p.y) * u.x;
  const sideOf = (t) => (t <= 0 ? 'reactants' : t >= len ? 'products' : 'agents');

  const items = components(graph).map((atoms) => {
    const b = box(atoms);
    const c = { x: b.cx, y: b.cy };
    return { atoms, t: along(c), s: across(c) };
  });
  const signs = pluses.map((o) => ({ t: along(o), s: across(o) }));
  const result = { arrow };
  for (const side of SIDES) {
    const mine = items.filter((i) => sideOf(i.t) === side);
    const plus = signs.filter((o) => sideOf(o.t) === side);
    const group = (key) => {
      const m = new Map();
      for (const i of mine) {
        const k = key(i);
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(i);
      }
      return [...m.values()];
    };
    let groups;
    if (side === 'agents') groups = mine.map((i) => [i]);
    else {
      const byT = (i) => plus.filter((o) => o.t < i.t).length;
      groups = group(byT);
      // Stacked layout: the signs separate molecules across the arrow instead.
      if (groups.length < plus.length + 1) groups = group((i) => `${byT(i)}/${plus.filter((o) => o.s < i.s).length}`);
      groups.sort((a, b) => a[0].t - b[0].t);
    }
    result[side] = groups.map((gr) => subgraph(graph, gr.flatMap((i) => i.atoms)));
  }
  return result;
}

const signature = (r) =>
  JSON.stringify(SIDES.map((s) => (s === 'agents'
    // Agents carry no "+", so only their atoms can be compared, not their grouping.
    ? r[s].flatMap((g) => g.atoms.map((a) => a.id)).sort()
    : r[s].map((g) => g.atoms.map((a) => a.id).sort().join()).sort())));

/** Moves molecules apart so each has unique atom ids across the whole reaction. */
function uniqueIds(r) {
  const out = { ...r };
  let n = 0;
  for (const side of SIDES) {
    out[side] = r[side].map((g) => {
      const k = `${(n += 1)}:`;
      return {
        ...g,
        atoms: g.atoms.map((a) => ({ ...a, id: k + a.id })),
        bonds: g.bonds.map((b) => ({ ...b, id: k + b.id, refs: b.refs.map((x) => k + x) })),
        sgroups: g.sgroups.map((s) => ({ ...s, atoms: s.atoms.map((x) => k + x), patoms: s.patoms?.map((x) => k + x) })),
      };
    });
  }
  return out;
}

/** @returns {{graph, arrow, pluses}} one drawing whose geometry states the given roles */
export function layOutReaction(input) {
  const r = uniqueIds(input);
  const all = SIDES.flatMap((s) => r[s]);
  const graph = () => mergeGraphs(SIDES.flatMap((s) => r[s]));
  const unit = meanBond(all);
  const want = signature(r);

  const signsBetween = (list) => {
    const b = list.map((g) => box(g.atoms)).sort((x, y) => x.cx - y.cx);
    return b.slice(1).map((n, i) => ({ x: (b[i].x1 + n.x0) / 2, y: (b[i].cy + n.cy) / 2 }));
  };

  // 1. Keep the drawing as it is if it already reads correctly.
  const placed = all.every((g) => g.atoms.every((a) => a.placed));
  if (placed && all.length) {
    let { arrow } = r;
    if (!arrow && r.reactants.length && r.products.length) {
      const left = Math.max(...r.reactants.map((g) => box(g.atoms).x1));
      const right = Math.min(...r.products.map((g) => box(g.atoms).x0));
      const y = box(all.flatMap((g) => g.atoms)).cy;
      if (right - left > 2.5 * unit) arrow = [{ x: left + 0.75 * unit, y }, { x: right - 0.75 * unit, y }];
    }
    if (arrow && arrow[1].x - arrow[0].x > unit) {
      const pluses = [...signsBetween(r.reactants), ...signsBetween(r.products)];
      if (signature(assignRoles(graph(), arrow, pluses)) === want) return { graph: graph(), arrow, pluses };
    }
  }

  // 2. Otherwise line everything up: A + B --(agents above)--> C + D
  const gap = 1.5 * unit;
  const pluses = [];
  let x = 0;
  const move = (g, dx, dy) => {
    g.atoms = g.atoms.map((a) => ({ ...a, x: a.x + dx, y: a.y + dy }));
  };
  const row = (list) => list.forEach((g, i) => {
    if (i) {
      pluses.push({ x: x + gap / 2, y: 0 });
      x += gap;
    }
    const b = box(g.atoms);
    move(g, x - b.x0, -b.cy);
    x += b.w;
  });
  row(r.reactants);
  const agentBoxes = r.agents.map((g) => box(g.atoms));
  const length = Math.max(3 * unit, Math.max(0, ...agentBoxes.map((b) => b.w)) + unit);
  const arrow = [{ x: x + gap / 2, y: 0 }, { x: x + gap / 2 + length, y: 0 }];
  let y = unit;
  r.agents.forEach((g, i) => {
    const b = agentBoxes[i];
    move(g, arrow[0].x + length / 2 - b.cx, y - b.y0);
    y += b.h + unit;
  });
  x = arrow[1].x + gap / 2;
  row(r.products);
  return { graph: graph(), arrow, pluses };
}
