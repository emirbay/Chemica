// Sparse ridge regression. Each equivalent aromatic assignment has one
// response. Reweight large residuals to limit the effect of outlying records.
export function fitAromatic(rows, penalty = 2, downfieldWeight = 3) {
  const columns = new Map();
  const intercept = rows.reduce((sum,r) => sum + r.ppm, 0) / rows.length;
  const residual = Float64Array.from(rows, r => r.ppm - intercept);
  const weights = new Float64Array(rows.length);
  rows.forEach(({ features }, i) => {
    const counts = new Map();
    for (const key of features) counts.set(key, (counts.get(key) || 0) + 1);
    for (const [key, count] of counts) {
      if (!columns.has(key)) columns.set(key, { key, indices: [], values: [], beta: 0 });
      const term = columns.get(key);
      term.indices.push(i);
      term.values.push(count);
    }
  });
  const terms = [...columns.values()].filter(t => t.indices.length >= 3);
  for (let pass = 0; pass < 4; pass++) {
    // Only the training target sets this weight. No measured shift is
    // required to decide whether an aromatic query receives a correction.
    for (let i = 0; i < rows.length; i++) {
      const robust = pass ? Math.min(1, .35 / Math.abs(residual[i])) : 1;
      weights[i] = (rows[i].ppm > 8.5 ? downfieldWeight : 1) * robust;
    }
    for (const term of terms) {
      let norm = penalty;
      for (let j = 0; j < term.indices.length; j++) norm += weights[term.indices[j]] * term.values[j] ** 2;
      term.norm = norm;
    }
    for (let sweep = 0; sweep < 30; sweep++) {
      for (const term of terms) {
        const { indices, values, beta, norm } = term;
        let change = -penalty * beta;
        for (let j = 0; j < indices.length; j++) {
          const i = indices[j];
          change += residual[i] * weights[i] * values[j];
        }
        change /= norm;
        term.beta += change;
        for (let j = 0; j < indices.length; j++) residual[indices[j]] -= change * values[j];
      }
    }
  }
  return { intercept: +intercept.toFixed(7), rows: rows.length,
    coefficients: Object.fromEntries(terms.map(t => [t.key, +t.beta.toFixed(7)])) };
}
