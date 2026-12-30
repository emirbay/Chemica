// A layout of independent components. No intermolecular forces, added bonds,
// or shared energy. Preserve original atom-map numbers in the V2000 export.
const field = (n, size = 3) => String(n).padStart(size);
function mol(atoms, bonds, xyz, title) {
  const lines = [title, '  Chemica           3D', 'Illustrative layout only. No coordination or relative positions predicted.',
    field(atoms.length)+field(bonds.length)+'  0  0  0  0  0  0  0  0999 V2000'];
  atoms.forEach(({ element, map },i) => {
    const pos = xyz[i].map(v => field(v.toFixed(4),10)).join('');
    lines.push(pos+' '+element.padEnd(3)+' 0'+'  0'.repeat(8)+field(map || 0)+'  0  0');
  });
  for (const { a, b, order } of bonds) lines.push(field(a+1)+field(b+1)+field(order)+'  0  0  0  0');
  for (const [key,tag] of [['charge','CHG'],['isotope','ISO']]) {
    const properties = atoms.flatMap((a,i) => a[key] ? [field(i+1,4)+field(a[key],4)] : []);
    while (properties.length) {
      const group = properties.splice(0,8);
      lines.push('M  '+tag+field(group.length)+group.join(''));
    }
  }
  return lines.join('\n')+'\nM  END\n';
}

function layout(atoms, bonds, coordinates, warnings, source) {
  const molfile = mol(atoms, bonds, coordinates, source === 'fragments' ? 'Chemica separate fragments' : 'Chemica '+source);
  return { atoms, bonds, warnings, source, energyUnit: null, forceField: null, attempted: 0, rejected: 0,
    conformers: [{ coordinates, molfile, energy: null, relativeEnergy: null }], diverseOrder: [0] };
}

export function fragment(input, generate) {
  const { fixed, editorIds, maps } = input;
  if (!fixed) {
    const result = generate(input);
    for (const a of result.atoms) {
      a.map = maps[a.editorId-1] || 0;
      a.editorId = a.editorId ? editorIds[a.editorId-1] : null;
    }
    return result;
  }
  const atoms = [{ ...fixed, editorId: editorIds[0], map: maps[0] }];
  if (fixed.element !== 'O') {
    return layout(atoms, [], [[0,0,0]], [], 'ion');
  }
  // Explicitly labeled idealized water for a disconnected hydrate.
  for (let i = 0; i < 2; i++) atoms.push({ element: 'H', editorId: null, charge: 0, isotope: 0 });
  return layout(atoms, [{ a: 0,b: 1,order: 1 }, { a: 0,b: 2,order: 1 }],
    [[0,0,0],[0.9572,0,0],[-0.24,0.9266,0]], ['Water uses an idealized geometry.'], 'water');
}

export function combine(fragments, metals) {
  const atoms = [], bonds = [], xyz = [];
  let cursor = 0;
  const warnings = ['Fragments are shown separately. Spacing and orientation are arbitrary. No interactions or combined energy were calculated.'];
  if (metals.length) warnings.unshift(metals.join(', ')+' shown as a separate ion. Metal coordination is unsupported. Open a 3D MOL or SDF to view a measured complex.');
  fragments.forEach((part,i) => {
    const offset = atoms.length;
    for (const a of part.atoms) atoms.push({ ...a, fragment: i });
    for (const { a,b,order } of part.bonds) bonds.push({ a: a+offset, b: b+offset, order });
    const points = part.conformers[(part.mlOrder ?? part.diverseOrder)[0]].coordinates;
    const shift = [0,1,2].map(k => {
      const values = points.map(p => p[k]);
      return k === 0 ? cursor - Math.min(...values) : -(Math.min(...values)+Math.max(...values))/2;
    });
    for (const p of points) xyz.push(p.map((v,k) => Number((v+shift[k]).toFixed(4))));
    cursor = Math.max(...xyz.map(p => p[0]))+4;
    warnings.push(...part.warnings.map(w => 'Fragment '+(i+1)+'. '+w));
  });
  return { ...layout(atoms, bonds, xyz, warnings, 'fragments'), fragments };
}
