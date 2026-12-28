import { pkaFeatures } from './pka-features.js';
import fit from './pka-fit.json' with { type: 'json' };
import index from './pka-index.json' with { type: 'json' };
import { references } from './pka-data.js';
import { atPH, curve } from './ion-equilibrium.js';
import { molecule, partitionProperties } from './properties.js';
import { markAromatic } from './aromatic.js';
import { engineText, numbers } from './check.js';

// Restrict graph comparisons to references of the same size and site count.
const candidates = new Map();
for (const ref of references) {
  const graphs = [index[ref.name]];
  if (ref.name === 'Histidine') graphs.push(index['Histidine (alternate)']);
  for (const graph of graphs) {
    const key = graph.length * 10 + ref.pKa.length;
    if (!candidates.has(key)) candidates.set(key, []);
    candidates.get(key).push({ ref, graph });
  }
}

function lookup(parent, sites) {
  const bucket = candidates.get(parent.atoms.length * 10 + sites.length);
  return bucket?.find(({ ref, graph }) => (!ref.type || ref.type === sites[0].type) && matches(parent, graph))?.ref ?? null;
}

// Match the complete neutral parent, preserving element, H count and bond type.
// Reference atoms are in SMILES traversal order. Every link points backwards.
function matches({ atoms, near }, graph) {
  const mapping = [];
  const degrees = graph.map(() => 0);
  graph.forEach(([, , , ...edges], i) => edges.forEach(([j]) => { degrees[i]++; degrees[j]++; }));
  const visit = (i) => {
    if (i === graph.length) return true;
    const [element, h, charge, ...links] = graph[i];
    for (let j = 0; j < atoms.length; j++) {
      const a = atoms[j];
      if (element !== a.number || h !== a.hydrogens || charge !== a.charge || degrees[i] !== a.degree || mapping.includes(j)) continue;
      if (!links.every(([k, type]) => near[j].some((e) => e.to === mapping[k] && (e.aromatic ? 4 : e.order) === type))) continue;
      mapping.push(j);
      if (visit(i + 1)) return true;
      mapping.pop();
    }
    return false;
  };
  return visit(0);
}

// Functional-class priors also provide a fallback outside the fitted families.
export function detect({ atoms, near, heavy }) {
  const sites = [];
  const z = (i) => atoms[i].number;
  const multiple = (i, elements) => near[i].some((e) => e.order === 2 && !e.aromatic && elements.includes(z(e.to)));
  const carbonyl = (i) => z(i) === 6 && multiple(i, [8, 16]);
  // The pyridine prior is inappropriate for carbonyl-containing systems
  // such as xanthines. Follow only ring bonds, avoiding pendant amides.
  const conjugatedRingCarbonyl = (i) => {
    const ring = new Set([i]);
    for (const j of ring) {
      if (carbonyl(j)) return true;
      for (const e of near[j]) if (e.ring && (atoms[e.to].aromatic || carbonyl(e.to) || z(e.to) === 7)) ring.add(e.to);
    }
    return false;
  };
  // The aromatic ring of a given size that holds an atom, as a list of atoms in ring order.
  const ringOf = (i, size) => {
    const walk = (path) => {
      const last = path[path.length - 1];
      for (const e of near[last]) {
        if (!e.aromatic) continue;
        if (path.length === size && e.to === i) return path;
        if (path.length < size && !path.includes(e.to)) {
          const found = walk([...path, e.to]);
          if (found) return found;
        }
      }
      return null;
    };
    return walk([i]);
  };
  const sulfonyl = (i) => z(i) === 16 && near[i].filter((e) => e.order === 2 && z(e.to) === 8).length === 2;
  // An aromatic nitrogen with a free pair, which can take a proton.
  const pyridineLike = (i) => z(i) === 7 && atoms[i].aromatic && atoms[i].degree === 2 && atoms[i].hydrogens === atoms[i].charge && near[i].every((e) => e.aromatic);
  // One shared basic site. A proton drawn on either equivalent N must be
  // removed from that N when forming the neutral parent.
  const sharedSite = (ring) => ring.filter(pyridineLike)
    .sort((a, b) => atoms[b].charge - atoms[a].charge || a - b)[0];
  const add = (i, type, group, pKa, pair, rank) => {
    sites.push({ atom: heavy[i] + 1, index: i, type, group, pKa, pair, rank });
  };
  atoms.forEach((a, i) => {
    const bonds = near[i];
    const parent = bonds[0]?.to;
    // Include ionized input as well as the neutral parent.
    if ((z(i) === 8 || z(i) === 16) && a.degree === 1 && bonds[0].order === 1
        && ((a.charge === 0 && a.hydrogens === 1) || (a.charge === -1 && !a.hydrogens))) {
      if (z(i) === 16 && z(parent) === 6 && !carbonyl(parent)) {
        // Thiocyanic acid and its anion cannot use an alkyl thiol prior.
        if (near[parent].some((e) => e.order === 3 && z(e.to) === 7)) return;
        add(i, 'acid', atoms[parent].aromatic ? 'Aryl thiol' : 'Thiol', atoms[parent].aromatic ? 6.6 : 10.4, ['SH', 'S⁻'], 2);
      } else if (z(i) === 8 && carbonyl(parent)) {
        const alpha = near[parent].find(({ to }) => z(to) === 6)?.to;
        if (alpha === undefined && atoms[parent].hydrogens !== 1) return;
        const adj = alpha === undefined ? [] : near[alpha].filter(({ to }) => to !== parent);
        const amino = adj.some(({ to }) => z(to) === 7);
        const halo = adj.filter(({ to }) => [9, 17, 35, 53].includes(z(to))).length;
        const pKa = amino ? 2.4 : atoms[alpha]?.aromatic ? 4.2 : halo ? [4.8, 2.9, 1.4, 0.6][halo] :
          adj.some(({ to }) => z(to) === 8) ? 3.9 : 4.8;
        add(i, 'acid', 'Carboxylic acid', pKa, ['COOH', 'COO⁻'], amino ? 0 : 1);
      } else if (z(i) === 8 && z(parent) === 6 && atoms[parent].aromatic) {
        add(i, 'acid', 'Phenol', 10, ['OH', 'O⁻'], 4);
      } else if (z(i) === 8 && sulfonyl(parent)) {
        add(i, 'acid', 'Sulfonic acid', -1, ['SO₃H', 'SO₃⁻'], 0);
      } else if (z(i) === 8 && z(parent) === 15 && !atoms[parent].charge && near[parent].filter((e) => e.order === 2 && z(e.to) === 8).length === 1) {
        // Acids of phosphorus(V). The hydroxy groups on one atom lose their protons one after another.
        const around = near[parent];
        const hydroxy = around.filter((e) => e.order === 1 && z(e.to) === 8 && atoms[e.to].degree === 1).map((e) => e.to).sort((x, y) => x - y);
        const carbons = around.filter((e) => z(e.to) === 6);
        const esters = around.filter((e) => e.order === 1 && z(e.to) === 8 && atoms[e.to].degree === 2).length;
        if (hydroxy.length + carbons.length + esters !== 3) return; // amides, thio acids and the like
        const [group, steps] = hydroxy.length === 3 ? ['Phosphoric acid', [2.1, 7.2, 12.3]]
          : hydroxy.length === 2 ? (esters ? ['Phosphate ester', [1.5, 6.3]] : ['Phosphonic acid', carbons.some((e) => atoms[e.to].aromatic) ? [1.8, 7.1] : [2.4, 7.7]])
            : esters === 2 ? ['Phosphate diester', [1.3]] : esters ? ['Phosphonate ester', [2.0]] : ['Phosphinic acid', [3.0]];
        const step = hydroxy.indexOf(i);
        add(i, 'acid', group, steps[step], ['POH', 'PO⁻'], [0, 2.5, 5][step]);
        if (hydroxy.length > 1) sites.at(-1).sequence = heavy[parent] + 1;
      }
    }
    if (z(i) !== 7) return;
    const ring = a.aromatic ? ringOf(i, 5) : null;
    const ringN = ring ? ring.filter((j) => z(j) === 7).length : 0;
    // The N-H of a tetrazole or triazole is an acid. Drawn with or without its proton.
    if (ringN >= 3 && a.degree === 2 && ((a.charge === 0 && a.hydrogens === 1) || (a.charge === -1 && !a.hydrogens))) {
      add(i, 'acid', ringN === 4 ? 'Tetrazole N–H' : 'Triazole N–H', ringN === 4 ? 4.9 : 10, ['NH', 'N⁻'], ringN === 4 ? 1 : 4);
      return;
    }
    // Sulfonamide N-H.
    const sulfur = a.aromatic ? null : bonds.find((e) => e.order === 1 && sulfonyl(e.to));
    if (sulfur) {
      if (![0, -1].includes(a.charge) || a.degree > 2 || a.degree + a.hydrogens !== 3 + a.charge || (!a.charge && !a.hydrogens)) return;
      const other = bonds.find((e) => e !== sulfur);
      const pKa = !other ? (near[sulfur.to].some((e) => atoms[e.to].aromatic) ? 10.1 : 10.9)
        : carbonyl(other.to) || sulfonyl(other.to) ? 5
          : atoms[other.to].aromatic ? (near[other.to].some((e) => e.aromatic && z(e.to) === 7) ? 6.5 : 8.3) : 11.4;
      add(i, 'acid', other && carbonyl(other.to) ? 'Acyl sulfonamide' : 'Sulfonamide', pKa, ['SO₂NH', 'SO₂N⁻'], 3);
      return;
    }
    if (![0, 1].includes(a.charge)) return;
    // Amidine and guanidine: the proton goes to the doubly bonded nitrogen.
    const imine = a.aromatic ? null : bonds.find((e) => e.order === 2 && z(e.to) === 6 && !atoms[e.to].aromatic);
    if (imine) {
      if (a.degree + a.hydrogens !== 2 + a.charge) return;
      const c = imine.to;
      const rest = near[c].filter((e) => e.to !== i);
      const amino = rest.filter((e) => z(e.to) === 7 && e.order === 1 && !atoms[e.to].aromatic && !atoms[e.to].charge);
      if (!amino.length || rest.some((e) => ![6, 7].includes(z(e.to)) || (z(e.to) === 7 && !amino.includes(e)))) return;
      // Only plain ones: a carbonyl, an aromatic ring or another heteroatom on a nitrogen changes the value by several units.
      const nitrogens = [i, ...amino.map((e) => e.to)];
      const outside = nitrogens.flatMap((n) => near[n].filter((e) => e.to !== c).map((e) => e.to));
      if (outside.some((j) => z(j) !== 6 || atoms[j].aromatic || carbonyl(j) || multiple(j, [7]) || near[j].some((e) => e.order === 3))) return;
      const carbon = rest.find((e) => z(e.to) === 6);
      const pKa = amino.length === 2 ? (outside.length ? 12.5 : 13.6) : carbon && atoms[carbon.to].aromatic ? 11.6 : 12.4;
      const h = a.hydrogens - a.charge;
      add(i, 'base', amino.length === 2 ? 'Guanidine' : 'Amidine', pKa, h ? ['NH₂⁺', 'NH'] : ['NH⁺', 'N'], 4.5);
      return;
    }
    if (a.aromatic) {
      if (pyridineLike(i)) {
        if (ringN === 4) return; // a tetrazole takes a proton only below pH 0
        if (ringN === 3) {
          // One site for the ring. 1,2,3-triazoles are weaker bases than 1,2,4-triazoles.
          if (sharedSite(ring) !== i) return;
          const row = ring.some((j) => z(j) === 7 && near[j].filter((e) => e.aromatic && z(e.to) === 7).length === 2);
          add(i, 'base', 'Triazole nitrogen', row ? 1.2 : 2.5, ['NH⁺', 'N'], 2);
          return;
        }
        if (ring) {
          // Next to N, O or S in a five-membered ring: pyrazole, thiazole and oxazole are weak bases.
          const beside = bonds.map((e) => z(e.to));
          const hetero = ring.filter((j) => j !== i && z(j) !== 6).map(z);
          if (beside.includes(8) || beside.includes(16)) return; // isoxazole, isothiazole: below pH 0
          if (beside.includes(7) || hetero.includes(16)) { add(i, 'base', beside.includes(7) ? 'Pyrazole nitrogen' : 'Thiazole nitrogen', 2.5, ['NH⁺', 'N'], 2); return; }
          if (hetero.includes(8)) { add(i, 'base', 'Oxazole nitrogen', 0.8, ['NH⁺', 'N'], 2); return; }
        }
        if (conjugatedRingCarbonyl(i)) throw new Error('An aromatic nitrogen in a carbonyl-containing ring system needs a more specific pKa model.');
        // Two nitrogens in a six-membered ring weaken each other: pyridazine 2.3, pyrimidine 1.3, pyrazine 0.6.
        const six = ring ? null : ringOf(i, 6);
        const others = six ? six.map((j, k) => (k && z(j) === 7 ? Math.min(k, 6 - k) : 0)).filter(Boolean) : [];
        if (others.length > 1) return; // triazines take a proton only below pH 0
        if (others.length) {
          if (sharedSite(six) !== i) return; // one site for the ring
          add(i, 'base', 'Diazine nitrogen', [0, 2.3, 1.3, 0.6][others[0]], ['NH⁺', 'N'], 2);
          return;
        }
        const azole = ringN === 2;
        add(i, 'base', azole ? 'Azole nitrogen' : 'Pyridine-like N', azole ? 6.9 : 5.2, ['NH⁺', 'N'], 2);
      }
      return;
    }
    if (a.degree > 3 || a.degree + a.hydrogens !== 3 + a.charge || bonds.some((e) => e.order !== 1 || z(e.to) !== 6)) return;
    if (bonds.some(({ to }) => carbonyl(to) || multiple(to, [7]) || near[to].some((e) => e.order === 3))) return; // amides, ureas, amidines, cyanamides and ynamines
    const aryl = bonds.some(({ to }) => atoms[to].aromatic);
    const alphaAmino = bonds.some(({ to }) => near[to].some((e) => carbonyl(e.to)));
    const names = ['Ammonia', 'Primary amine', 'Secondary amine', 'Tertiary amine'];
    const pairs = [['NH₄⁺', 'NH₃'], ['NH₃⁺', 'NH₂'], ['NH₂⁺', 'NH'], ['NH⁺', 'N']];
    add(i, 'base', aryl ? 'Aromatic amine' : names[a.degree], aryl ? 4.6 : alphaAmino ? 9.6 : [9.3, 10.6, 10.8, 9.8][a.degree], pairs[a.degree], alphaAmino ? 3 : 3.5);
  });
  // Representative loss order for reference amino acids is determined
  // by group identity, including the two different amines in lysine.
  return sites.sort((a, b) => a.rank - b.rank || a.atom - b.atom);
}

// A nitro group can be drawn as N(=O)=O or [N+](=O)[O-]. Its internal
// charge separation is not a permanent ion. Work on the analysis graph only.
function normalizeNitro({ atoms, near }) {
  const paired = new Set();
  atoms.forEach((a, i) => {
    if (a.number !== 7 || a.degree !== 3 || !near[i].some((e) => atoms[e.to].number === 6 && e.order === 1)) return;
    const oxygen = near[i].filter((e) => atoms[e.to].number === 8 && atoms[e.to].degree === 1);
    const doubles = oxygen.filter((e) => e.order === 2 && !atoms[e.to].charge);
    if (doubles.length === 2 && !a.charge) {
      const edge = doubles[0];
      edge.order = 1;
      near[edge.to][0].order = 1;
      a.charge = 1;
      a.valence--;
      atoms[edge.to].charge = -1;
      atoms[edge.to].valence--;
    }
    const negative = oxygen.find((e) => e.order === 1 && atoms[e.to].charge === -1);
    if (negative && a.charge === 1 && doubles.length) {
      paired.add(i);
      paired.add(negative.to);
    }
  });
  return paired;
}

// Normalize a four-coordinate [P+]-[O-] resonance drawing for analysis.
// Remember the chosen bond so form images can use the same representation.
function normalizePhosphoryl({ atoms, near, heavy }) {
  const changes = [];
  atoms.forEach((p, i) => {
    if (p.number !== 15 || p.charge !== 1 || p.degree !== 4 ||
        !near[i].every((e) => e.order === 1 && [6, 8].includes(atoms[e.to].number))) return;
    const oxygen = near[i].find(({ to }) => atoms[to].number === 8 && atoms[to].charge === -1 &&
      atoms[to].degree === 1 && !atoms[to].hydrogens);
    if (!oxygen) return;
    const j = oxygen.to;
    oxygen.order = near[j][0].order = 2;
    p.charge = atoms[j].charge = 0;
    p.valence++;
    atoms[j].valence++;
    changes.push([heavy[i], heavy[j]]);
  });
  return changes;
}

function neutralParent(mol, sites) {
  const atoms = mol.atoms.map((a) => ({ ...a }));
  for (const { index } of sites) {
    const a = atoms[index];
    const change = -a.charge;
    a.hydrogens += change;
    a.connections += change;
    a.valence += change;
    a.implicit += change;
    a.charge = 0;
  }
  return { ...mol, atoms };
}

// For measured macroscopic constants use successive dissociation steps.
// Independent sites combine freely. Steps on the same phosphate must
// occur in order, including when a different site lies between them.
function formsFor(sites, measured, fixed) {
  const forms = [];
  const count = measured ? sites.length + 1 : 2 ** sites.length;
  for (let i = 0; i < count; i++) {
    let offset = 0;
    let steps = 0;
    const protonated = sites.map(({ pKa }, k) => {
      const lost = measured ? k < i : Boolean(i & (1 << k));
      if (lost) { steps++; offset += pKa; }
      return lost ? 0 : 1;
    });
    if (!measured && sites.some(({ sequence }, k) => sequence && !protonated[k] &&
        sites.some((s, j) => j < k && s.sequence === sequence && protonated[j]))) continue;
    const charges = sites.map(({ type }, k) => protonated[k] - (type === 'acid' ? 1 : 0));
    const charge = charges.reduce((sum, x) => sum + x, fixed);
    const labels = sites.map(({ pair }, k) => pair[1 - protonated[k]]);
    forms.push({ steps, offset, charge, protonated, charges, labels, unionized: !fixed && charges.every((v) => v === 0) });
  }
  return forms;
}

const supported = new Set([6, 7, 8, 9, 15, 16, 17, 35, 53]);

export async function ionization(struct, check, { pH = 7.4, images = false, useReferences = true } = {}, draw) {
  if (!Number.isFinite(pH) || pH < 0 || pH > 14) throw new RangeError('pH must be a number from 0 to 14.');
  if (!struct.atoms.size) return null;
  if (struct.rxnArrows.size || struct.multitailArrows?.size) throw new Error('Choose one molecule to analyze a reaction component.');
  if (struct.atoms.size > 300) throw new Error('Select a single small molecule with up to 300 drawn atoms.');
  const mol = molecule(struct);
  const { atoms, near, g } = mol;
  if (g.atoms.some((a) => a.query || a.asks || a.radical || a.isotope || ['D','T'].includes(a.label))
      || g.bonds.some((b) => ![1,2,3].includes(b.type))) throw new Error('Queries, isotopes, radicals and special bonds are outside this model.');
  const connected = new Set([0]);
  for (const i of connected) near[i]?.forEach(({ to }) => connected.add(to));
  if (connected.size !== atoms.length) throw new Error('Draw one molecule. Remove counterions or other disconnected fragments before analysis.');
  if (atoms.some((a) => !supported.has(a.number))) throw new Error('This model covers common organic acids and bases. Metals, boron and silicon compounds are outside its scope.');
  if (numbers((await check(engineText(g))).valence).length) throw new Error('Review the valences in Check Structure before calculating ionization.');
  markAromatic(mol);
  const nitro = normalizeNitro(mol);
  const phosphoryl = normalizePhosphoryl(mol);
  const sites = detect(mol);
  if (sites.length > 6) throw new Error('This model supports up to six ionizable sites.');
  const parent = neutralParent(mol, sites);
  const ref = sites.length && useReferences ? lookup(parent, sites) : null;
  const permanent = parent.atoms.some((a, i) => a.charge && !nitro.has(i));
  const descriptor = !ref && !permanent && sites.length === 1 && pkaFeatures(parent, sites[0]);
  if (descriptor) {
    const { features, family } = descriptor;
    const weights = fit[family];
    const correction = Object.keys(features).sort().reduce((sum, key) =>
      sum + (weights[key] || 0) * features[key], weights.intercept);
    // Limit a correction to the observed calibration range for its family.
    const estimate = sites[0].pKa + Math.max(weights.min, Math.min(weights.max, correction));
    sites[0].pKa = Math.round(10 * estimate) / 10;
    // Same minimum feature multiplicity support used by the calibration folds.
    const support = Math.min(...Object.entries(features).map(([key, n]) => weights.support[key]?.[n - 1] ?? 0));
    const level = support >= 8 ? 'high' : support >= 2 ? 'medium' : 'low';
    sites[0].confidence = { level, ...fit.calibration[level] };
  }
  sites.forEach((site, i) => {
    if (ref) site.pKa = ref.pKa[i];
    site.source = ref ? 'reference' : 'estimate';
    site.model = ref ? 'reference' : descriptor ? 'ridge' : 'group';
    site.confidence ??= null;
    site.neutralH = parent.atoms[site.index].hydrogens;
  });
  const issues = [];
  const fixed = parent.atoms.reduce((q, a) => q + a.charge, 0);
  const ampholyte = sites.some((s) => s.type === 'base') && sites.some((s) => s.type === 'acid');
  if (!sites.length) {
    const thiocyanate = atoms.some((a, i) => a.number === 16 && a.degree === 1 &&
      atoms[near[i][0].to].number === 6 && near[near[i][0].to].some((e) => e.order === 3 && atoms[e.to].number === 7));
    issues.push(thiocyanate ? 'Thiocyanic acid and thiocyanate need a separate pKa model.'
      : 'No supported ionizable group was detected. Ionization outside this model is possible.');
  }
  if (descriptor) issues.push('Estimated from the functional group and nearby substituents. Uncommon environments can shift pKa by several units.');
  else if (sites.length && !ref) issues.push('Rough functional-group estimates. Local substituents, solvent and interactions between sites may shift pKa.');
  const sequential = sites.some((s) => s.sequence);
  const mixed = sequential && !sites.every((s) => s.sequence === sites[0].sequence);
  if (sequential && !ref) issues.push('Stepwise pKa estimates apply to each phosphorus center. Other centers are modeled independently.');
  if (sites.length > 1 && ref) issues.push('Stepwise pKa values describe net charge levels. Site assignments show a representative form at each level.');
  if (permanent) issues.push('Additional formal charges were held fixed. No logD is reported.');
  if (ampholyte) issues.push('A zwitterion can carry opposite charges at once. This model does not estimate logD for ampholytes.');
  const logP = !ampholyte && !permanent && sites.length ? partitionProperties(parent).logP : null;
  const model = {
    reference: ref ? { ...ref, pKa: [...ref.pKa] } : null, sites, fixedCharge: fixed, logP, issues,
    method: !sites.length ? 'unsupported' : ref ? 'stepwise' : mixed ? 'mixed' : sequential ? 'stepwise' : 'independent',
    forms: sites.length ? formsFor(sites, !!ref, fixed) : [],
  };
  if (!sites.length) return { ...model, current: null, curve: [] };
  model.current = atPH(model, pH);
  model.curve = curve(model);
  if (images && sites.length && (model.forms.length > 8 || sites.some((s) => atoms[s.index].hydrogens !== atoms[s.index].implicit))) {
    issues.push('Only the site labels are shown for explicit site hydrogens or more than eight forms.');
  }
  // Render only isolated copies. Moving the slider never writes to the editor.
  if (images && draw && model.forms.length <= 8 && sites.every((s) => atoms[s.index].hydrogens === atoms[s.index].implicit)) {
    for (const form of model.forms) {
      try {
        const copy = struct.clone();
        const list = [...copy.atoms.values()];
        for (const [p, o] of phosphoryl) {
          const ids = [...copy.atoms.keys()];
          const bond = [...copy.bonds.values()].find(({ begin, end }) =>
            (begin === ids[p] && end === ids[o]) || (begin === ids[o] && end === ids[p]));
          bond.type = 2;
          list[p].charge = list[o].charge = 0;
        }
        sites.forEach((site, k) => {
          const a = list[site.atom - 1];
          a.charge = form.charges[k];
          a.implicitH = site.neutralH + a.charge;
          a.implicitHCount = a.implicitH;
        });
        form.image = await draw(copy);
      } catch {
        issues.push('Only the site labels are available for this preview.');
        break;
      }
    }
  }
  return model;
}
