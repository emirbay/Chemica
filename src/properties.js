/*
 * Molecular properties of a drawing.
 *
 * Weights come from the engine. The other values follow published methods, with
 * the definitions of RDKit so that they can be compared:
 *  - logP and molar refractivity: S. A. Wildman, G. M. Crippen, J. Chem. Inf. Comput. Sci. 1999, 39, 868
 *  - polar surface area: P. Ertl, B. Rohde, P. Selzer, J. Med. Chem. 2000, 43, 3714 (N and O only)
 * The patterns below are taken from RDKit (BSD licence, see LICENSE-rdkit.txt).
 */
import { engineText, flatten, MAIN_GROUP, numbers, ringBonds } from './check.js';
import { markAromatic } from './aromatic.js';
import { placeDoubleBonds } from './kekule.js';
import { compile } from './smarts.js';

/** Atom type, contribution to logP, contribution to molar refractivity. The first match counts. */
const CRIPPEN = [
  ['[CH4]', 0.1441, 2.503],
  ['[CH3]C', 0.1441, 2.503],
  ['[CH2](C)C', 0.1441, 2.503],
  ['[CH](C)(C)C', 0.0, 2.433],
  ['[C](C)(C)(C)C', 0.0, 2.433],
  ['[CH3][N,O,P,S,F,Cl,Br,I]', -0.2035, 2.753],
  ['[CH2X4]([N,O,P,S,F,Cl,Br,I])[A;!#1]', -0.2035, 2.753],
  ['[CH1X4]([N,O,P,S,F,Cl,Br,I])([A;!#1])[A;!#1]', -0.2051, 2.731],
  ['[CH0X4]([N,O,P,S,F,Cl,Br,I])([A;!#1])([A;!#1])[A;!#1]', -0.2051, 2.731],
  ['[C]=[!C;A;!#1]', -0.2783, 5.007],
  ['[CH2]=C', 0.1551, 3.513],
  ['[CH1](=C)[A;!#1]', 0.1551, 3.513],
  ['[CH0](=C)([A;!#1])[A;!#1]', 0.1551, 3.513],
  ['[C](=C)=C', 0.1551, 3.513],
  ['[CX2]#[A;!#1]', 0.0017, 3.888],
  ['[CH3]c', 0.08452, 2.464],
  ['[CH3]a', -0.1444, 2.412],
  ['[CH2X4]a', -0.0516, 2.488],
  ['[CHX4]a', 0.1193, 2.582],
  ['[CH0X4]a', -0.0967, 2.576],
  ['[cH0]-[A;!C;!N;!O;!S;!F;!Cl;!Br;!I;!#1]', -0.5443, 4.041],
  ['[c][#9]', 0.0, 3.257],
  ['[c][#17]', 0.245, 3.564],
  ['[c][#35]', 0.198, 3.18],
  ['[c][#53]', 0.0, 3.104],
  ['[cH]', 0.1581, 3.35],
  ['[c](:a)(:a):a', 0.2955, 4.346],
  ['[c](:a)(:a)-a', 0.2713, 3.904],
  ['[c](:a)(:a)-C', 0.136, 3.509],
  ['[c](:a)(:a)-N', 0.4619, 4.067],
  ['[c](:a)(:a)-O', 0.5437, 3.853],
  ['[c](:a)(:a)-S', 0.1893, 2.673],
  ['[c](:a)(:a)=[C,N,O]', -0.8186, 3.135],
  ['[C](=C)(a)[A;!#1]', 0.264, 4.305],
  ['[C](=C)(c)a', 0.264, 4.305],
  ['[CH1](=C)a', 0.264, 4.305],
  ['[C]=c', 0.264, 4.305],
  ['[CX4][A;!C;!N;!O;!P;!S;!F;!Cl;!Br;!I;!#1]', 0.2148, 2.693],
  ['[#6]', 0.08129, 3.243],
  ['[#1][#6,#1]', 0.123, 1.057],
  ['[#1]O[CX4,c]', -0.2677, 1.395],
  ['[#1]O[!#6;!#7;!#8;!#16]', -0.2677, 1.395],
  ['[#1][!#6;!#7;!#8]', -0.2677, 1.395],
  ['[#1][#7]', 0.2142, 0.9627],
  ['[#1]O[#7]', 0.2142, 0.9627],
  ['[#1]OC=[#6,#7,O,S]', 0.298, 1.805],
  ['[#1]O[O,S]', 0.298, 1.805],
  ['[#1]', 0.1125, 1.112],
  ['[NH2+0][A;!#1]', -1.019, 2.262],
  ['[NH+0]([A;!#1])[A;!#1]', -0.7096, 2.173],
  ['[NH2+0]a', -1.027, 2.827],
  ['[NH1+0]([!#1;A,a])a', -0.5188, 3.0],
  ['[NH+0]=[!#1;A,a]', 0.08387, 1.757],
  ['[N+0](=[!#1;A,a])[!#1;A,a]', 0.1836, 2.428],
  ['[N+0]([A;!#1])([A;!#1])[A;!#1]', -0.3187, 1.839],
  ['[N+0](a)([!#1;A,a])[A;!#1]', -0.4458, 2.819],
  ['[N+0](a)(a)a', -0.4458, 2.819],
  ['[N+0]#[A;!#1]', 0.01508, 1.725],
  ['[NH3,NH2,NH;+,+2,+3]', -1.95, 0],
  ['[n+0]', -0.3239, 2.202],
  ['[n;+,+2,+3]', -1.119, 0],
  ['[NH0;+,+2,+3]([A;!#1])([A;!#1])([A;!#1])[A;!#1]', -0.3396, 0.2604],
  ['[NH0;+,+2,+3](=[A;!#1])([A;!#1])[!#1;A,a]', -0.3396, 0.2604],
  ['[NH0;+,+2,+3](=[#6])=[#7]', -0.3396, 0.2604],
  ['[N;+,+2,+3]#[A;!#1]', 0.2887, 3.359],
  ['[N;-,-2,-3]', 0.2887, 3.359],
  ['[N;+,+2,+3](=[N;-,-2,-3])=N', 0.2887, 3.359],
  ['[#7]', -0.4806, 2.134],
  ['[o]', 0.1552, 1.08],
  ['[OH,OH2]', -0.2893, 0.8238],
  ['[O]([A;!#1])[A;!#1]', -0.0684, 1.085],
  ['[O](a)[!#1;A,a]', -0.4195, 1.182],
  ['[O]=[#7,#8]', 0.0335, 3.367],
  ['[OX1;-,-2,-3][#7]', 0.0335, 3.367],
  ['[OX1;-,-2,-2][#16]', -0.3339, 0.7774],
  ['[O;-0]=[#16;-0]', -0.3339, 0.7774],
  ['[O-]C(=O)', -1.326, 0],
  ['[OX1;-,-2,-3][!#1;!N;!S]', -1.189, 0.0],
  ['[O]=c', 0.1788, 3.135],
  ['[O]=[CH]C', -0.1526, 0.0],
  ['[O]=C(C)([A;!#1])', -0.1526, 0.0],
  ['[O]=[CH][N,O]', -0.1526, 0.0],
  ['[O]=[CH2]', -0.1526, 0.0],
  ['[O]=[CX2]=O', -0.1526, 0.0],
  ['[O]=[CH]c', 0.1129, 0.2215],
  ['[O]=C([C,c])[a;!#1]', 0.1129, 0.2215],
  ['[O]=C(c)[A;!#1]', 0.1129, 0.2215],
  ['[O]=C([!#1;!#6])[!#1;!#6]', 0.4833, 0.389],
  ['[#8]', -0.1188, 0.6865],
  ['[#9-0]', 0.4202, 1.108],
  ['[#17-0]', 0.6895, 5.853],
  ['[#35-0]', 0.8456, 8.927],
  ['[#53-0]', 0.8857, 14.02],
  ['[#9,#17,#35,#53;-]', -2.996, 0],
  ['[#53;+,+2,+3]', -2.996, 0],
  ['[+;#3,#11,#19,#37,#55]', -2.996, 0],
  ['[#15]', 0.8612, 6.92],
  ['[S;-,-2,-3,-4,+1,+2,+3,+5,+6]', -0.0024, 7.365],
  ['[S-0]=[N,O,P,S]', -0.0024, 7.365],
  ['[S;A]', 0.6482, 7.591],
  ['[s;a]', 0.6237, 6.691],
  ['[#3,#11,#19,#37,#55]', -0.3808, 5.754],
  ['[#4,#12,#20,#38,#56]', -0.3808, 5.754],
  ['[#5,#13,#31,#49,#81]', -0.3808, 5.754],
  ['[#14,#32,#50,#82]', -0.3808, 5.754],
  ['[#33,#51,#83]', -0.3808, 5.754],
  ['[#34,#52,#84]', -0.3808, 5.754],
  ['[#21,#22,#23,#24,#25,#26,#27,#28,#29,#30]', -0.0025, 0],
  ['[#39,#40,#41,#42,#43,#44,#45,#46,#47,#48]', -0.0025, 0],
  ['[#72,#73,#74,#75,#76,#77,#78,#79,#80]', -0.0025, 0]
];
const ACCEPTOR = '[$([O,S;H1;v2]-[!$(*=[O,N,P,S])]),$([O,S;H0;v2]),$([O,S;-]),$([N;v3;!$(N-*=!@[O,N,P,S])]),$([nH0X2,o,s;+0])]';
const DONOR = '[N!H0v3,N!H0+v4,OH+0,SH+0,nH+0]';
const NOT_AT_END = '!$(*#*)&!D1&!$(C(F)(F)F)&!$(C(Cl)(Cl)Cl)&!$(C(Br)(Br)Br)&!$(C([CH3])([CH3])[CH3])&!$([CH3])';
const ROTATABLE = `[${NOT_AT_END}&!$([CD3](=[N,O,S])-!@[#7,O,S!D1])&!$([#7,O,S!D1]-!@[CD3]=[N,O,S])&!$([CD3](=[N+])-!@[#7!D1])&!$([#7!D1]-!@[CD3]=[N+])]-,:;!@[${NOT_AT_END}]`;

const SYMBOLS = ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe '
  + 'Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og').split(' ');
const numberOf = new Map([...SYMBOLS.map((s, i) => [s, i + 1]), ['D', 1], ['T', 1]]);
const USUAL = { B: 3, C: 4, N: 3, O: 2, P: 3, S: 2, As: 3, Se: 2, Te: 2, Si: 4 };

let compiled = null;
/** Compiled when first needed: the panel is optional. */
const patterns = () => {
  compiled ??= { crippen: CRIPPEN.map(([s, logP, mr]) => [compile(s), logP, mr]), acceptor: compile(ACCEPTOR), donor: compile(DONOR), rotatable: compile(ROTATABLE) };
  return compiled;
};

/** Atoms with hydrogens counted and rings written with single and double bonds. */
export function molecule(struct) {
  const g = flatten(struct);
  const ket = { mol0: { type: 'molecule', atoms: g.atoms.map((a) => ({ label: a.label, charge: a.charge, ...(a.implicitHCount !== undefined && { implicitHCount: a.implicitHCount }) })), bonds: g.bonds } };
  const wasAromatic = new Set(g.bonds.filter((b) => b.type === 4).flatMap((b) => b.atoms));
  const rings = ringBonds(g);
  placeDoubleBonds(ket, true);
  if (g.bonds.some((b) => b.type === 4)) throw new Error('An aromatic ring in this drawing is not possible.');
  const drawn = [...struct.atoms.values()];
  const heavy = [];
  g.atoms.forEach((a, i) => { if (numberOf.get(a.label) !== 1 || g.near[i].length !== 1 || numberOf.get(g.atoms[g.near[i][0].to].label) === 1) heavy.push(i); });
  const at = new Map(heavy.map((i, n) => [i, n]));
  const sum = (i) => g.near[i].reduce((n, { bond }) => n + (g.bonds[bond].type <= 3 ? g.bonds[bond].type : 0), 0);
  const atoms = heavy.map((i) => {
    const a = g.atoms[i];
    let implicit = Math.max(0, drawn[i].implicitH || 0);
    if (wasAromatic.has(i)) {
      const usual = a.label === 'C' || a.label === 'Si' ? USUAL[a.label] - Math.abs(a.charge) : (USUAL[a.label] || 0) + (a.label === 'B' ? -a.charge : a.charge);
      implicit = Math.max(0, usual - sum(i) - (a.radical ? 1 : 0));
    }
    const drawnH = g.near[i].filter(({ to }) => !at.has(to)).length;
    const degree = g.near[i].length - drawnH;
    return { number: numberOf.get(a.label), charge: a.charge, radical: a.radical, implicit, hydrogens: implicit + drawnH, degree, connections: degree + implicit + drawnH, valence: sum(i) + implicit, aromatic: false };
  });
  const near = heavy.map((i) => g.near[i].filter(({ to }) => at.has(to)).map(({ to, bond }) => ({ to: at.get(to), order: g.bonds[bond].type, aromatic: false, ring: rings.has(bond) })));
  return { atoms, near, g, heavy };
}

/** The same with every hydrogen as an atom of its own, as the logP types need it. */
function withHydrogens(mol) {
  const atoms = mol.atoms.map((a) => ({ ...a }));
  const near = mol.near.map((l) => [...l]);
  mol.atoms.forEach((a, i) => {
    for (let k = 0; k < a.hydrogens; k += 1) {
      atoms.push({ number: 1, charge: 0, radical: 0, hydrogens: 0, degree: 1, connections: 1, valence: 1, aromatic: false });
      near.push([{ to: i, order: 1, aromatic: false, ring: false }]);
      near[i].push({ to: atoms.length - 1, order: 1, aromatic: false, ring: false });
    }
  });
  return { atoms, near };
}

/** Wildman–Crippen contributions for an aromaticity-assigned graph. */
export function partitionProperties(mol) {
  const p = patterns();
  const full = withHydrogens(mol);
  let logP = 0;
  let refractivity = 0;
  full.atoms.forEach((_, i) => {
    const type = p.crippen.find(([match]) => match(full, i));
    if (type) {
      logP += type[1];
      refractivity += type[2];
    }
  });
  return { logP, refractivity };
}

/** Ertl's contributions, by neighbours, hydrogens, charge and kinds of bond. */
const AREAS = {
  7: {
    '1 0 0 #': 23.79, '1 1 0 =': 23.85, '1 2 0 -': 26.02, '1 2 1 =': 25.59, '1 3 1 -': 27.64,
    '2 0 0 -=': 12.36, '2 0 0 #=': 13.6, '2 1 0 --': 12.03, '2 0 1 #-': 4.36, '2 1 1 -=': 13.97, '2 2 1 --': 16.61, '2 0 0 ::': 12.89, '2 1 0 ::': 15.79, '2 1 1 ::': 14.14,
    '3 0 0 ---': 3.24, '3 0 0 -==': 11.68, '3 0 1 --=': 3.01, '3 1 1 ---': 4.44, '3 0 0 :::': 4.41, '3 0 0 -::': 4.93, '3 0 0 ::=': 8.39, '3 0 1 :::': 4.1, '3 0 1 -::': 3.88,
    '4 0 1 ----': 0,
  },
  8: { '1 0 0 =': 17.07, '1 1 0 -': 20.23, '1 0 -1 -': 23.06, '2 0 0 --': 9.23, '2 0 0 ::': 13.14 },
};
const SMALL_RING = { '7 2 1 0 --': 21.94, '7 3 0 0 ---': 3.01, '8 2 0 0 --': 12.53 };

function polarSurface(mol, rings) {
  const inThree = new Set(rings.filter((r) => r.length === 3).flat());
  return mol.atoms.reduce((area, a, i) => {
    if (a.number !== 7 && a.number !== 8) return area;
    const kinds = mol.near[i].map((b) => (b.aromatic ? ':' : '-=#'[b.order - 1] || '-')).sort((x, y) => '#-:='.indexOf(x) - '#-:='.indexOf(y)).join('');
    const key = `${a.degree} ${a.hydrogens} ${a.charge} ${kinds}`;
    const known = (inThree.has(i) && SMALL_RING[`${a.number} ${key}`]) || AREAS[a.number][key];
    if (known !== undefined) return area + known;
    const guess = a.number === 7 ? 30.5 - a.degree * 8.2 + a.hydrogens * 1.5 : 28.5 - a.degree * 8.6 + a.hydrogens * 1.5;
    return area + Math.max(0, guess);
  }, 0);
}

/** Hill order: carbon, hydrogen, then the alphabet. Isotopes are listed on their own. */
function formulaOf(mol) {
  const count = new Map();
  const add = (key, n) => { if (n) count.set(key, (count.get(key) || 0) + n); };
  for (const a of mol.g.atoms) {
    const z = numberOf.get(a.label);
    const mass = a.label === 'D' ? 2 : a.label === 'T' ? 3 : a.isotope;
    add(z === 1 && mass === 2 ? 'D' : z === 1 && mass === 3 ? 'T' : mass ? `[${mass}${SYMBOLS[z - 1]}]` : SYMBOLS[z - 1], 1);
  }
  mol.atoms.forEach((a) => add('H', a.implicit));
  const element = (k) => k.replace(/[[\]\d]/g, '');
  const carbon = [...count.keys()].some((k) => element(k) === 'C');
  const rank = (k) => (carbon ? (element(k) === 'C' ? 0 : /^H$/.test(element(k)) ? 1 : element(k) === 'D' ? 2 : element(k) === 'T' ? 3 : 4) : 4);
  const keys = [...count.keys()].sort((x, y) => rank(x) - rank(y) || (element(x) < element(y) ? -1 : element(x) > element(y) ? 1 : x.startsWith('[') - y.startsWith('[')));
  const charge = mol.g.atoms.reduce((n, a) => n + a.charge, 0);
  return keys.map((k) => k + (count.get(k) > 1 ? count.get(k) : '')).join('') + (charge ? (charge > 0 ? '+' : '-') + (Math.abs(charge) > 1 ? Math.abs(charge) : '') : '');
}

const total = (text) => String(text).split(';').reduce((n, t) => n + Number(t), 0);
const round = (v, digits) => Number(v.toFixed(digits));

/**
 * @param {object} struct the editor's drawing
 * @param {{ calculate: Function, check: Function }} engine
 * @returns {Promise<?object>} null for an empty drawing; rejects if the drawing is not one compound
 */
export async function molecularProperties(struct, engine) {
  if (!struct.atoms.size) return null;
  if (struct.rxnArrows.size || struct.multitailArrows?.size) throw new Error('Properties are calculated for molecules, not for reactions.');
  const mol = molecule(struct);
  if (mol.g.atoms.some((a) => a.query || a.asks || !numberOf.has(a.label))) throw new Error('The drawing has R-groups or query atoms, so it is not one compound.');
  if (mol.g.bonds.some((b) => b.type >= 5 && b.type <= 8)) throw new Error('The drawing has query bonds, so it is not one compound.');

  const text = engineText(mol.g);
  // A metal's number of bonds is not a settled rule, and does not stop the arithmetic.
  // As in Check Structure: only a main-group atom with no metal beside it is certainly wrong.
  const beside = (i) => mol.g.near[i]?.some(({ to }) => mol.g.atoms[to] && !MAIN_GROUP.test(mol.g.atoms[to].label));
  const wrong = numbers((await engine.check(text, ['valence'])).valence)
    .filter((i) => MAIN_GROUP.test(mol.g.atoms[i]?.label) && mol.g.atoms[i].label !== 'B' && !beside(i));
  if (wrong.length) throw new Error(`Atom ${wrong[0] + 1} has an impossible number of bonds. Use Check Structure to see it.`);
  const mass = await engine.calculate(text, ['molecular-weight', 'monoisotopic-mass']);

  const rings = markAromatic(mol);
  const p = patterns();
  const { logP, refractivity } = partitionProperties(mol);
  const matches = (test) => mol.atoms.filter((_, i) => test(mol, i)).length;
  const rotatable = new Set();
  mol.near.forEach((list, a) => list.forEach((b) => {
    if (p.rotatable(mol, a, b.to)) rotatable.add(a < b.to ? `${a}-${b.to}` : `${b.to}-${a}`);
  }));
  const carbons = mol.atoms.filter((a) => a.number === 6);
  return {
    formula: formulaOf(mol),
    molecularWeight: round(total(mass['molecular-weight']), 3),
    exactMass: round(total(mass['monoisotopic-mass']), 5),
    charge: mol.g.atoms.reduce((n, a) => n + a.charge, 0),
    hBondDonors: matches(p.donor),
    hBondAcceptors: matches(p.acceptor),
    rotatableBonds: rotatable.size,
    logP: round(logP, 2),
    tpsa: round(polarSurface(mol, rings), 2),
    molarRefractivity: round(refractivity, 2),
    heavyAtoms: mol.atoms.filter((a) => a.number > 1).length,
    rings: rings.length,
    aromaticRings: rings.filter((r) => r.every((a, i) => mol.near[a].find((b) => b.to === r[(i + 1) % r.length]).aromatic)).length,
    fractionCsp3: carbons.length ? round(carbons.filter((a) => a.connections === 4).length / carbons.length, 2) : 0,
  };
}
