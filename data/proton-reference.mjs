// Shared by the prediction index builder and the five-fold assignment fit.
import assert from 'node:assert/strict';
import { solventFor } from '../src/proton-solvents.js';

export const median = values => {
  const v = values.slice().sort((a,b) => a-b);
  return (v[Math.floor((v.length-1)/2)] + v[Math.floor(v.length/2)]) / 2;
};

export function contribute({ sites, solvent, id, documented = true }, groups, buckets, aromaticRows) {
  const sample = new Map(), mapped = new Set();
  for (const { keys, atoms, exchangeable, aromatic } of groups) {
    if (exchangeable || !keys.length) continue;
    if (aromatic) {
      const assigned = atoms.flatMap(i => sites[i] ?? []);
      if (assigned.length) aromaticRows.push({ id, keys, features: aromatic, ppm: median(assigned) });
    }
    for (const atom of atoms) {
      const shifts = sites[atom];
      if (!shifts) continue; // Unassigned parents in a partial spectrum.
      mapped.add(atom);
      assert(shifts.length === 1 || shifts.length === 2);
      for (const { key } of keys) {
        if (!sample.has(key)) sample.set(key, new Map());
        sample.get(key).set(atom, shifts);
      }
    }
  }
  assert.equal(mapped.size, Object.keys(sites).length, 'Atom mapping failed on ' + id);
  for (const [key, byAtom] of sample) {
    const values = [...byAtom.values()];
    const gaps = values.filter(v => v.length === 2).map(v => v[1] - v[0]);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push({
      ppm: median(values.map(median)),
      gap: gaps.length ? median(gaps) : null,
      solvent: documented ? solventFor(solvent) : 'all',
    });
  }
}

export function stats(rows) {
  const values = rows.map(r => r.ppm);
  const mean = values.reduce((s,x) => s+x, 0) / values.length;
  const sd = values.length > 1 ? Math.sqrt(values.reduce((s,x) => s+(x-mean)**2, 0)/(values.length-1)) : null;
  const entry = [+median(values).toFixed(3), values.length, sd === null ? null : +sd.toFixed(3)];
  const gaps = rows.map(r => r.gap).filter(g => g != null);
  if (gaps.length) entry.push(+median(gaps).toFixed(3), gaps.length);
  return entry;
}
