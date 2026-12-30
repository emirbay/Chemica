// Alternative browsing order. Never change physical energies or the order of
// the energy-sorted API rows. Pair distances are invariant to rigid motion.
export function shapeMetrics(atoms, rows) {
  const shapes = rows.map(({ coordinates }) => {
    const xyz = coordinates.filter((_,i) => atoms[i].element !== 'H');
    const pairs = [];
    let sum = 0;
    for (let i = 1; i < xyz.length; i++) for (let j = 0; j < i; j++) {
      const sq = (xyz[i][0]-xyz[j][0])**2 + (xyz[i][1]-xyz[j][1])**2 + (xyz[i][2]-xyz[j][2])**2;
      pairs.push(Math.sqrt(sq));
      sum += sq;
    }
    return { pairs, n: xyz.length, radius: Math.sqrt(sum)/xyz.length };
  });
  const distance = shapes.map(({ pairs, n }) => shapes.map(other => {
    let sum = 0;
    for (let i = 0; i < pairs.length; i++) sum += (pairs[i]-other.pairs[i])**2;
    return Math.sqrt(2*sum)/n;
  }));
  return { shapes, distance };
}

export function diverseOrder(atoms, rows, metrics) {
  if (rows.length <= 1) return rows.map((_,i) => i);
  const { shapes, distance } = metrics ?? shapeMetrics(atoms,rows);
  // Heuristic calibrated on the original 300-crystal panel. Favor common
  // shapes, mildly reward extension, then cover different torsion families.
  const cost = rows.map(({ relativeEnergy }, i) =>
    relativeEnergy + 1.5*distance[i].reduce((a,b) => a+b,0)/rows.length - 0.75*shapes[i].radius);
  return greedyOrder(cost,distance,3);
}

export function greedyOrder(cost, distance, weight) {
  const order = [];
  const remaining = new Set(cost.keys());
  while (remaining.size) {
    let best, lowest = Infinity;
    for (const i of remaining) {
      const novelty = order.length ? Math.min(...order.map(j => distance[i][j])) : 0;
      const score = cost[i] - weight*novelty;
      if (score < lowest) { best = i; lowest = score; }
    }
    if (best === undefined) throw new Error('Invalid conformer score.');
    order.push(best);
    remaining.delete(best);
  }
  return order;
}
