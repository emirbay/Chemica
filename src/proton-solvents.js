// Only exact, single-solvent labels can supply a solvent-specific median.
export const solvents = [
  ['all', 'All solvents'],
  ['CDCl3', 'CDCl₃', 'Chloroform-D1 (CDCl3)'],
  ['DMSO-d6', 'DMSO-d₆', 'Dimethylsulphoxide-D6 (DMSO-D6, C2D6SO)'],
  ['D2O', 'D₂O', 'Deuteriumoxide (D2O)'],
  ['CD3OD', 'CD₃OD', 'Methanol-D4 (CD3OD)'],
  ['acetone-d6', 'Acetone-d₆', 'Acetone-D6 ((CD3)2CO)'],
  ['CCl4', 'CCl₄', 'TETRACHLORO-METHANE (CCl4)'],
];

export function validateSolvent(id) {
  if (!solvents.some(([key]) => key === id)) throw new RangeError('Unsupported ¹H solvent. Choose a listed solvent or all.');
  return id;
}

export function solventFor(label) {
  return solvents.find(([, , name]) => name && name === label)?.[0] || 'all';
}
