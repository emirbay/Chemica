import { METALS } from './elements.js';
import { engineText, numbers } from './check.js';
import { molecule } from './properties.js';

// A wedge on a double bond is read as a *single* bond by OpenChemLib.
// For a pyramidal three-neighbor center, relocate it to a free single
// bond. Match the sign of the determinant of the three neighbor vectors.
function moveDoubleWedges(atoms, bonds) {
  for (const wedge of bonds) {
    if (wedge.type !== 2 || ![1,6].includes(wedge.stereo)) continue;
    const center = wedge.atoms[0], origin = atoms[center];
    const edges = bonds.filter(b => b.atoms.includes(center));
    const target = edges.find(b => b.type === 1 && !b.stereo);
    const sign = edge => {
      const j = edges.indexOf(edge);
      const neighbor = i => atoms[edges[(j+i)%3].atoms.find(id => id !== center)];
      const a = neighbor(1), b = neighbor(2);
      const area = (a.x-origin.x)*(b.y-origin.y)-(a.y-origin.y)*(b.x-origin.x);
      return Math.abs(area) < 1e-8 ? 0 : Math.sign(area);
    };
    if (edges.length !== 3 || !target || edges.some(b => b !== wedge && b.stereo) || !sign(wedge) || !sign(target)) {
      throw new Error('Place the stereo wedge on a single bond before generating 3D coordinates.');
    }
    if (target.atoms[0] !== center) target.atoms.reverse();
    target.stereo = sign(target) === sign(wedge) ? wedge.stereo : 7-wedge.stereo;
    wedge.stereo = 0;
  }
}

// Snapshot while we own the editor queue. Only conversion runs in that queue.
// Temporary atom numbers travel through Indigo and OpenChemLib on a copy.
export async function conformerInput(struct, service, { maxConformers, forceField = 'MMFF94', optimize = true } = {}) {
  if (maxConformers !== undefined && (!Number.isInteger(maxConformers) || maxConformers < 1 || maxConformers > 50)) {
    throw new Error('Choose a whole number from 1 to 50 for maxConformers.');
  }
  if (forceField !== 'MMFF94' || optimize !== true) throw new Error('3D generation requires MMFF94 optimization.');
  if (struct.rxnArrows.size || struct.rxnPluses.size || struct.multitailArrows?.size) throw new Error('Choose one molecule from the reaction.');
  if (!struct.atoms.size) return null;
  if (struct.atoms.size > 300) throw new Error('Use at most 300 drawn atoms.');
  if ([...struct.atoms.values()].some(a => /^(&|or)/i.test(a.stereoLabel || ''))) {
    throw new Error('Choose one stereoisomer before generating 3D coordinates for AND/OR stereo groups.');
  }
  const { g } = molecule(struct);
  const metals = [...new Set(g.atoms.filter(a => METALS.has(a.label)).map(a => a.label))];
  if (g.bonds.some(b => b.type === 9 || b.atoms.some(i => METALS.has(g.atoms[i].label)))) {
    throw new Error('Metal coordination'+(metals.length ? ' ('+metals.join(', ')+')' : '')+' cannot be generated with MMFF94. Open a 3D MOL or SDF to view the supplied coordinates.');
  }
  if (g.atoms.some(a => a.query || a.asks || a.radical) || g.bonds.some(b => ![1, 2, 3].includes(b.type) || b.topology)) {
    throw new Error('3D generation cannot use queries, radicals or special bonds.');
  }
  const groups = [];
  const seen = new Set();
  for (let i = 0; i < g.atoms.length; i++) {
    if (seen.has(i)) continue;
    const ids = new Set([i]);
    for (const id of ids) {
      seen.add(id);
      for (const { to } of g.near[id]) ids.add(to);
    }
    groups.push([...ids].sort((a,b) => a-b));
  }
  const multiple = groups.length > 1;
  if (groups.length > 8) throw new Error('Use at most 8 separate fragments.');
  for (const a of g.atoms) {
    if (a.label === 'D' || a.label === 'T') {
      a.isotope = a.label === 'D' ? 2 : 3;
      a.label = 'H';
    }
    if (METALS.has(a.label)) {
      if (!multiple || a.charge <= 0) throw new Error(a.label+' can only be shown as a separate positive ion. Open a 3D MOL or SDF to view metal coordination.');
    } else if (!/^(H|C|N|O|F|P|S|Cl|Br|I)$/.test(a.label)) {
      throw new Error('3D generation supports small organic molecules containing H, C, N, O, F, P, S, Cl, Br or I.');
    }
    if (a.z) throw new Error('Open a 3D MOL or SDF to view existing coordinates, or use a 2D drawing for generation.');
  }
  if (!multiple && !g.atoms.some(a => a.label === 'C')) throw new Error('Draw a molecule containing carbon for 3D generation.');
  if (g.atoms.filter(a => a.label !== 'H').length > 80) throw new Error('Use at most 80 non-hydrogen atoms for 3D generation.');
  const parts = [];
  for (const ids of groups) {
    const local = new Map(ids.map((id,i) => [id,i]));
    const atoms = ids.map(id => g.atoms[id]);
    const bonds = g.bonds.filter(b => local.has(b.atoms[0])).map(b => ({ ...b, atoms: b.atoms.map(i => local.get(i)) }));
    const info = { editorIds: ids.map(i => i+1), maps: atoms.map(a => a.map) };
    const [atom] = atoms;
    const { label, charge, isotope } = atom;
    if (multiple && atoms.length === 1 && (METALS.has(label) ||
        (/^(F|Cl|Br|I)$/.test(label) && charge === -1) ||
        (label === 'O' && charge === 0 && (atom.implicitHCount ?? 2) === 2 && atom.valence !== 0))) {
      parts.push({ ...info, fixed: { element: label, charge, isotope } });
      continue;
    }
    if (atoms.some(a => a.valence === 0)) throw new Error('Use an ordinary 2D molecular drawing with defined valences.');
    moveDoubleWedges(atoms, bonds);
    const ket = engineText({ atoms, bonds });
    if (numbers((await service.check({ struct: ket, types: ['valence'] })).valence).length) {
      throw new Error('Review the valences in Check Structure before generating conformers.');
    }
    const copy = JSON.parse(ket);
    copy.mol0.atoms.forEach((a, i) => { a.mapping = i + 1; });
    const { struct: molfile } = await service.convert({ struct: JSON.stringify(copy), output_format: 'chemical/x-mdl-molfile' },
      { 'molfile-saving-mode': '2000' });
    parts.push({ ...info, molfile, maxConformers, expectedBonds: bonds.map(b => [...b.atoms,b.type]),
      charges: atoms.map(a => a.charge), isotopes: atoms.map(a => a.isotope), labels: atoms.map(a => a.label),
      open: bonds.some(b => b.stereo === 3 || b.stereo === 4) });
  }
  return multiple ? { parts, metals } : parts[0];
}

// Separate workers isolate CPU-bound generation from the editor. A timeout
// terminates native-length computations even when the worker cannot respond.
export function runConformers(input) {
  if (!input) return null;
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('conformers/worker.js', document.baseURI), { type: 'module' });
    const timer = setTimeout(() => stop('3D generation timed out. Try fewer conformers or a smaller structure.'), 40000);
    function stop(error, result) {
      clearTimeout(timer);
      worker.terminate();
      if (error) reject(new Error(error));
      else resolve(result);
    }
    worker.onerror = () => stop('Cannot start 3D generation. Check that dist/conformers is served with the editor.');
    worker.onmessage = ({ data }) => stop(data.error, data.result);
    worker.postMessage(input);
  });
}
