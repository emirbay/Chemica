import { applyWedgeChecks, wedgeChecks } from './conformer-handedness.js';
import { rankConformers } from './conformer-ml.js';
import { combine, fragment } from './conformer-fragments.js';
import { Molecule, ConformerGenerator, ForceFieldMMFF94 } from 'openchemlib';

// Horn's quaternion alignment. A proper rotation cannot superimpose a mirror
// image. Correspondences use the input atom order, without matching hydrogens.
export function alignedRmsd(a, b) {
  const centered = xyz => {
    const mean = [0, 1, 2].map(k => xyz.reduce((s, p) => s + p[k], 0) / xyz.length);
    return xyz.map(p => p.map((x, k) => x - mean[k]));
  };
  const left = centered(a), right = centered(b);
  const cov = Array(9).fill(0);
  let norm = 0;
  for (let n = 0; n < left.length; n++) {
    for (let i = 0; i < 3; i++) {
      norm += left[n][i] ** 2 + right[n][i] ** 2;
      for (let j = 0; j < 3; j++) cov[3*i+j] += left[n][i] * right[n][j];
    }
  }
  const [xx,xy,xz,yx,yy,yz,zx,zy,zz] = cov;
  const m = [
    [xx+yy+zz, yz-zy, zx-xz, xy-yx],
    [yz-zy, xx-yy-zz, xy+yx, zx+xz],
    [zx-xz, xy+yx, yy-xx-zz, yz+zy],
    [xy-yx, zx+xz, yz+zy, zz-xx-yy],
  ];
  // Jacobi diagonalization of a real symmetric 4x4 matrix.
  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < 3; i++) for (let j = i+1; j < 4; j++) {
      if (Math.abs(m[i][j]) < 1e-12) continue;
      const angle = Math.atan2(2*m[i][j], m[j][j]-m[i][i]) / 2;
      const c = Math.cos(angle), s = Math.sin(angle);
      for (let k = 0; k < 4; k++) {
        const x = m[k][i], y = m[k][j];
        m[k][i] = c*x-s*y;
        m[k][j] = s*x+c*y;
      }
      for (let k = 0; k < 4; k++) {
        const x = m[i][k], y = m[j][k];
        m[i][k] = c*x-s*y;
        m[j][k] = s*x+c*y;
      }
    }
  }
  const optimum = Math.max(...m.map((row,i) => row[i]));
  return Math.sqrt(Math.max(0, norm-2*optimum) / a.length);
}

const radii = { H: 0.31, C: 0.76, N: 0.71, O: 0.66, F: 0.57, P: 1.07, S: 1.05, Cl: 1.02, Br: 1.20, I: 1.39 };
function plausible(atoms, bonds, xyz) {
  if (!xyz.every(p => p.every(Number.isFinite))) return false;
  const bonded = atoms.map(() => new Set());
  for (const { a, b } of bonds) {
    bonded[a].add(b);
    bonded[b].add(a);
  }
  for (let i = 0; i < atoms.length; i++) for (let j = 0; j < i; j++) {
    const d = Math.hypot(...xyz[i].map((x,k) => x-xyz[j][k]));
    const sum = radii[atoms[i].element] + radii[atoms[j].element];
    if (bonded[i].has(j) ? (d < sum*0.68 || d > sum*1.35) : d < sum*0.95) return false;
  }
  return true;
}

// The fresh 3D parse has no wedges or stored atom parity. Its stereochemistry
// must follow from coordinates alone. Keep the same heavy-atom order.
function stereo(m) {
  m.ensureHelperArrays(Molecule.cHelperCIP);
  const known = new Map();
  let open = false;
  for (let i = 0; i < m.getAtoms(); i++) {
    const p = m.getAtomParity(i);
    if (p === Molecule.cAtomParityUnknown) open = true;
    else if (p) known.set('a'+i, p);
  }
  for (let i = 0; i < m.getBonds(); i++) {
    if (m.getBondOrder(i) !== 2 || m.isAromaticBond(i) || m.isSmallRingBond(i)) continue;
    const p = m.getBondParity(i);
    if (p === Molecule.cBondParityUnknown) open = true;
    else if (p) known.set('b'+[m.getBondAtom(0,i),m.getBondAtom(1,i)].sort().join('-'), p);
  }
  return { known, open };
}

// Reject transformations of the original graph, even if a plausible geometry
// and a finite force-field energy are returned.
function matchesDrawing(atoms, bonds, input) {
  const key = (a,b) => Math.min(a,b)+':'+Math.max(a,b);
  const expected = new Map(input.expectedBonds.map(([a,b,type]) => [key(a,b),type]));
  for (const atom of atoms) {
    if (atom.editorId == null) continue;
    const i = atom.editorId-1;
    if (atom.charge !== input.charges[i] || atom.isotope !== input.isotopes[i]) return false;
  }
  for (const { a,b,order } of bonds) {
    if (!atoms[a].editorId || !atoms[b].editorId) continue;
    const pair = key(atoms[a].editorId-1,atoms[b].editorId-1);
    if (expected.get(pair) !== order) return false;
    expected.delete(pair);
  }
  return !expected.size;
}

function snapshot(c, input, required, checks, retryMirror = true) {
  c.ensureHelperArrays(Molecule.cHelperNeighbours);
  const atoms = [], bonds = [];
  const ids = new Set();
  for (let i = 0; i < c.getAllAtoms(); i++) {
    const editorId = c.getAtomMapNo(i) || null;
    const element = c.getAtomLabel(i);
    if (editorId) {
      if (ids.has(editorId) || input.labels[editorId-1] !== element) return null;
      ids.add(editorId);
    } else if (element !== 'H') return null;
    atoms.push({ element, editorId, charge: c.getAtomCharge(i), isotope: c.getAtomMass(i) });
  }
  if (ids.size !== input.labels.length) return null;
  for (let i = 0; i < c.getAllBonds(); i++) {
    bonds.push({ a: c.getBondAtom(0,i), b: c.getBondAtom(1,i), order: c.getBondOrder(i) });
  }
  if (!matchesDrawing(atoms, bonds, input)) throw new Error('3D generation changed the drawing. Check the atom charges, isotopes and bond orders.');
  const lines = c.toMolfile().trimEnd().split('\n');
  lines[0] = 'Chemica conformer';
  lines[1] = '  Chemica           3D';
  const coordinates = atoms.map(({editorId}, i) => {
    const line = lines[i+4];
    const map = input.maps[editorId-1] || 0;
    lines[i+4] = line.slice(0,39) + '  0' + line.slice(42,60) + String(map).padStart(3) + line.slice(63);
    return [0,10,20].map(start => Number(line.slice(start,start+10)));
  });
  for (let i = 4 + atoms.length; i < 4 + atoms.length + bonds.length; i++) {
    lines[i] = lines[i].slice(0,9) + '  0' + lines[i].slice(12);
  }
  if (!plausible(atoms, bonds, coordinates)) return null;
  const molfile = lines.join('\n') + '\n';
  const observed = stereo(Molecule.fromMolfile(molfile)).known;
  applyWedgeChecks(checks, observed, atoms, coordinates);
  const mismatches = [...required].filter(([key,value]) => observed.get(key) !== value);
  if (mismatches.length) {
    // A rigid fragment may arrive in the opposite handedness. Only try the
    // mirror if *every* specified tetrahedral center is inverted and E/Z is
    // unchanged. Re-parse and recheck the final coordinates from scratch.
    if (!retryMirror || ![...required].every(([key,value]) =>
      key[0] === 'a' ? value + observed.get(key) === 3 : observed.get(key) === value)) return null;
    for (let i = 0; i < atoms.length; i++) c.setAtomZ(i,-c.getAtomZ(i));
    return snapshot(c,input,required,checks,false);
  }
  return { atoms, bonds, coordinates, molfile, observed };
}

// Keep searches bounded for large ligands. A manual limit always wins.
export function automaticLimit(rotors, heavyAtoms) {
  const budget = rotors < 3 ? 10 : rotors < 5 ? 20 : rotors < 7 ? 32 : 50;
  return Math.min(budget, heavyAtoms > 30 ? 20 : heavyAtoms > 24 ? 32 : 50);
}

export function generate(input) {
  if (input.parts) {
    const fragments = input.parts.map((part,i) => {
      try { return fragment(part, generate); }
      catch (err) { throw new Error('Fragment '+(i+1)+'. '+err.message); }
    });
    return combine(fragments, input.metals);
  }
  return finish(sample(input));
}

// Separating search from selection also allows a paired offline benchmark
// to use the same candidate stream for both old and new budgets.
export function sample(input) {
  const { molfile } = input;
  const m = Molecule.fromMolfile(molfile);
  const { known, open } = stereo(m);
  const centers = new Map();
  for (let i=0;i<m.getAtoms();i++) {
    if (known.has('a'+i) && m.isAtomParityPseudo(i)) centers.set('a'+i,m.getAtomMapNo(i));
  }
  const checks = wedgeChecks(molfile,centers);
  for (const {key,parity} of checks) known.set(key,parity);
  const rotors = m.getRotatableBondCount();
  const maxConformers = input.maxConformers ?? automaticLimit(rotors, input.labels.filter(s => s !== 'H').length);
  const uncertain = open || input.open;
  let gen = new ConformerGenerator(42);
  const failed = 'No valid 3D conformer found. Check the molecular geometry, stereochemistry and MMFF94 support.';
  let first = gen.initializeConformers(m, { maxTorsionSets: 500 }) && gen.getNextConformerAsMolecule();
  // A clash in every database torsion can leave an otherwise valid molecule
  // with no starting geometry. Try a different discrete search only then.
  if (!first) {
    gen = new ConformerGenerator(73);
    if (!gen.initializeConformers(Molecule.fromMolfile(molfile), {
      strategy: ConformerGenerator.STRATEGY_ADAPTIVE_RANDOM, use60degreeSteps: true, maxTorsionSets: 1500,
    })) throw new Error(failed);
    first = gen.getNextConformerAsMolecule();
  }
  const candidates = [];
  let attempted = 0, rejected = 0;
  for (let i = 0; i < maxConformers; i++) {
    const c = i ? gen.getNextConformerAsMolecule() : first;
    if (!c) break;
    attempted++;
    let record, energy;
    try {
      // An exactly collinear starting triple bond can make the angular
      // derivatives singular in MMFF94. Shift the starting coordinates by
      // at most 0.001 Å per axis. Still require full minimization to converge.
      if (Array.from({ length: c.getAllBonds() }, (_, b) => c.getBondOrder(b)).includes(3)) {
        for (let j = 0; j < c.getAllAtoms(); j++) {
          c.setAtomX(j, c.getAtomX(j) + 0.001*Math.sin(j+1));
          c.setAtomY(j, c.getAtomY(j) + 0.001*Math.cos(2*j));
        }
      }
      const ff = new ForceFieldMMFF94(c, 'MMFF94');
      if (ff.minimise({ maxIts: 1500 }) === 0) energy = ff.getTotalEnergy();
    } catch {
      // MMFF can reject a particular geometry or lack an atom type.
    }
    if (Number.isFinite(energy)) record = snapshot(c, input, known, checks);
    if (!record) { rejected++; continue; }
    // Fix one possible configuration for any centers the drawing left open.
    // Never compare different stereoisomers as conformers.
    if (!candidates.length && uncertain) {
      for (const [key, value] of record.observed) known.set(key, value);
    }
    candidates.push({ ...record, energy, attempt: attempted });
  }
  if (!candidates.length) throw new Error(failed);
  return { candidates, attempted, rejected, uncertain, maxConformers, rotors };
}

export function finish({ candidates, attempted, rejected, uncertain, maxConformers }) {
  if (!candidates.length) throw new Error('No valid candidates in this sample.');
  candidates.sort((a,b) => a.energy-b.energy);
  const { atoms, bonds } = candidates[0];
  const unique = [], conformers = [];
  for (const { energy, coordinates, molfile } of candidates) {
    const heavy = coordinates.filter((_, i) => atoms[i].element !== 'H');
    if (unique.some(ref => alignedRmsd(ref, heavy) < 0.3)) continue;
    unique.push(heavy);
    conformers.push({ energy, relativeEnergy: energy-candidates[0].energy, coordinates, molfile });
  }
  const warnings = [];
  if (uncertain) warnings.push('Unspecified stereochemistry. This 3D model and its exports show one possible configuration.');
  if (rejected) warnings.push(`${rejected} of ${attempted} candidates failed optimization or geometry checks and were omitted.`);
  return { atoms, bonds, conformers, warnings, source: 'generated', maxConformers,
    ...rankConformers(atoms,bonds,conformers), attempted, rejected, forceField: 'MMFF94', energyUnit: 'kcal/mol' };
}
