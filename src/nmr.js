import { engineText, numbers } from './check.js';
import { molecule } from './properties.js';

// Build an independent snapshot in editor order. All temporary maps are on this
// copy so a conversion or explicit hydrogen never changes the user's numbering.
export async function carbonInput(struct, service, { nucleus = '13C' } = {}) {
  if (nucleus !== '13C') throw new Error('Only ¹³C prediction is available.');
  if (struct.rxnArrows.size || struct.multitailArrows?.size) throw new Error('Choose one molecule from the reaction for ¹³C NMR.');
  if (!struct.atoms.size) return null;
  if (struct.atoms.size > 300) throw new Error('Use a single molecule with at most 300 drawn atoms.');
  const { g } = molecule(struct);
  if (g.atoms.some((a) => a.query || a.asks || a.radical)
      || g.bonds.some((b) => ![1, 2, 3].includes(b.type) || b.topology)) {
    throw new Error('Queries, radicals and special bonds are outside this model.');
  }
  const carbonAtoms = [];
  let deuterated = false;
  g.atoms.forEach((a, i) => {
    // Ketcher may represent ²H as either D or an isotope on H. Normalize
    // only the flattened copy, keeping all atom positions for selection.
    if (a.label === 'D' || (a.label === 'H' && a.isotope === 2)) {
      a.label = 'H';
      a.isotope = 0;
      deuterated = true;
    }
    if (a.label === 'T' || (a.isotope && !(a.label === 'C' && a.isotope === 13))) {
      throw new Error('This model supports only the isotope labels ²H (deuterium) and ¹³C.');
    }
    if (a.label === 'C') {
      if (a.valence === 0 && g.atoms.length === 1) throw new Error('An isolated zero-valence carbon is outside the ¹³C model.');
      carbonAtoms.push(i + 1);
      a.isotope = 0;
    }
  });
  if (!carbonAtoms.length) throw new Error('No carbon atoms found. Draw a molecule containing carbon.');
  const seen = new Set([0]);
  for (const i of seen) for (const { to } of g.near[i]) seen.add(to);
  if (seen.size !== g.atoms.length) throw new Error('Draw one connected molecule. Remove counterions and other fragments first.');
  if (g.atoms.some((a) => !/^(H|C|N|O|F|P|S|Cl|Br|I|Si)$/.test(a.label))) {
    throw new Error('This ¹³C model supports common organic molecules without metals or unusual elements.');
  }
  const ket = engineText(g);
  if (numbers((await service.check({ struct: ket, types: ['valence'] })).valence).length) {
    throw new Error('Review the valences in Check Structure before predicting shifts.');
  }
  const input = JSON.parse(ket);
  input.mol0.atoms.forEach((a, i) => { a.mapping = i + 1; });
  const result = await service.convert({ struct: JSON.stringify(input), output_format: 'chemical/x-mdl-molfile' },
    { 'molfile-saving-mode': '2000' });
  return { molfile: result.struct, carbonAtoms, deuterated, hasFormalCharge: g.atoms.some((a) => a.charge !== 0) };
}

// The optional data and OpenChemLib live in a dedicated worker. Never hold
// Chemica's structure queue while fetching or searching the carbon index.
let worker;
let sequence = 0;
const pending = new Map();
function stop(message) {
  worker?.terminate();
  worker = null;
  for (const request of pending.values()) {
    clearTimeout(request.timer);
    request.reject(new Error(message));
  }
  pending.clear();
}

export function predictCarbon(input) {
  if (!input) return null;
  if (!worker) {
    worker = new Worker(new URL('nmr/worker.js', document.baseURI), { type: 'module' });
    worker.onerror = () => stop('Cannot start ¹³C prediction. Check that dist/nmr is served with the editor.');
    worker.onmessage = ({ data: { id, result, error } }) => {
      const request = pending.get(id);
      if (!request) return;
      clearTimeout(request.timer);
      pending.delete(id);
      if (error) request.reject(new Error(error));
      else request.resolve(result);
    };
  }
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => stop('¹³C prediction timed out. Try again or use a smaller structure.'), 45000);
    pending.set(id, { resolve, reject, timer });
    worker.postMessage({ id, input });
  });
}
