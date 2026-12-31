import { SYMBOLS, METALS } from './elements.js';

// Read Cartesian coordinates directly. The editor's normal 2D import path
// deliberately flattens some records and can rewrite coordination bonds.
export const fileLimit = 8 * 1024 * 1024;
const integer = value => {
  if (!/^[+-]?\d+$/.test(String(value).trim())) throw new Error('Invalid integer in the connection table.');
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new Error('Integer outside the supported range.');
  return n;
};
const coordinate = value => {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(String(value).trim()) || !(Math.abs(Number(value)) <= 1e6)) {
    throw new Error('Missing or invalid 3D coordinates.');
  }
  return Number(value);
};

function record(text) {
  const lines = text.split('\n');
  const end = lines.findIndex((s,i) => i >= 4 && /^M  END\s*$/.test(s));
  if (end < 0 || !/V[23]000\s*$/.test(lines[3])) throw new Error('Choose a 3D MOL or SDF file (V2000 or V3000).');
  const molfile = lines.slice(0,end+1).join('\n')+'\n';
  const atoms = [], bonds = [], coordinates = [], ids = new Map(), seen = new Set();
  function atom(id, element, xyz, charge, isotope) {
    if (id < 1 || ids.has(id)) throw new Error('Invalid or repeated atom number.');
    if (element === 'D' || element === 'T') { isotope = element === 'D' ? 2 : 3; element = 'H'; }
    if (!SYMBOLS.includes(element)) throw new Error('A 3D record must contain ordinary element symbols.');
    ids.set(id,atoms.length);
    atoms.push({ element, charge, isotope, editorId: null, fileId: id });
    coordinates.push(xyz.map(coordinate));
  }
  function bond(i,j,type) {
    const a = ids.get(i), b = ids.get(j);
    const key = Math.min(i,j)+'-'+Math.max(i,j);
    if (a == null || b == null || a === b || seen.has(key)) throw new Error('Invalid or repeated bond.');
    if (![1,2,3,4,9,10].includes(type)) throw new Error('Unsupported bond type in 3D file.');
    seen.add(key);
    bonds.push({ a, b, order: type <= 3 ? type : 1, type });
  }
  function counts(n,m) {
    if (n < 1 || n > 999 || m < 0 || m > 2000) throw new Error('Each 3D record needs 1–999 atoms and at most 2,000 bonds.');
    return [n,m];
  }
  if (lines[3].includes('V2000')) {
    const [n,m] = counts(integer(lines[3].slice(0,3)),integer(lines[3].slice(3,6)));
    if (end < 4+n+m) throw new Error('Incomplete 3D record.');
    for (let i = 0; i < n; i++) {
      const line = lines[4+i];
      const code = integer(line.slice(36,39).trim() || 0);
      if (code < 0 || code > 7) throw new Error('Invalid atom charge.');
      atom(i+1,line.slice(31,34).trim(),[line.slice(0,10),line.slice(10,20),line.slice(20,30)],code ? 4-code : 0,0);
      if (code===4) atoms[i].radical = 2;
      const difference = integer(line.slice(34,36).trim() || 0);
      if (difference) atoms[i].massDifference = difference;
    }
    for (const line of lines.slice(4+n,4+n+m)) {
      bond(integer(line.slice(0,3)),integer(line.slice(3,6)),integer(line.slice(6,9)));
    }
    for (const line of lines.slice(4+n+m,end)) {
      if (!/^M  (CHG|ISO|RAD)\s/.test(line)) continue;
      const [,tag,count,...fields] = line.trim().split(/\s+/);
      if (2*integer(count) !== fields.length) throw new Error('Invalid atom properties.');
      for (let k = 0; k < fields.length; k += 2) {
        const a = atoms[integer(fields[k])-1];
        if (!a) throw new Error('Unknown atom number in 3D file.');
        a[tag === 'CHG' ? 'charge' : tag === 'RAD' ? 'radical' : 'isotope'] = integer(fields[k+1]);
      }
    }
  } else {
    const rows = lines.slice(4,end).join('\n').replace(/-\nM  V30 /g,'').split('\n').map(line => line.replace(/^M  V30 /,'').trim());
    const parts = rows.find(row => row.startsWith('COUNTS '))?.split(/\s+/);
    if (!parts || !rows.includes('END CTAB')) throw new Error('Incomplete V3000 structure.');
    const [n,m] = counts(integer(parts[1]),integer(parts[2]));
    function section(name,count) {
      const start = rows.indexOf('BEGIN '+name);
      if (!count && start < 0) return [];
      if (start < 0 || rows.indexOf('END '+name) !== start+count+1) throw new Error('Incorrect V3000 '+name+' count.');
      return rows.slice(start+1,start+1+count).map(row => row.split(/\s+/));
    }
    for (const [id,s,x,y,z,map,...props] of section('ATOM',n)) {
      const prop = key => integer(props.find(v => v.startsWith(key+'='))?.split('=')[1] ?? 0);
      atom(integer(id),s,[x,y,z],prop('CHG'),prop('MASS'));
      if (prop('RAD')) atoms.at(-1).radical = prop('RAD');
    }
    for (const [,type,i,j] of section('BOND',m)) bond(integer(i),integer(j),integer(type));
  }
  if (lines[1].slice(20,22) !== '3D' && !coordinates.some(p => p[2] !== 0)) {
    throw new Error('This record looks 2D. Open a 3D file or generate coordinates from the drawing.');
  }
  if (new Set(coordinates.map(p => p.join(','))).size !== atoms.length) throw new Error('Multiple atoms share identical coordinates.');
  const warnings = [];
  if (atoms.some(a => METALS.has(a.element)) || bonds.some(b => b.type === 9)) {
    warnings.push('Metal or coordination structure. Positions and connections come directly from the file. No coordination geometry was predicted.');
  }
  if (bonds.some(b => b.type === 4)) warnings.push('Aromatic bonds are shown as single sticks.');
  return { source: 'file', title: lines[0].trim(), atoms, bonds, warnings, energyUnit: null, forceField: null,
    conformers: [{ coordinates, molfile, energy: null, relativeEnergy: null }],
    sdf: text.replace(/\n?$/,'\n')+'$$$$\n' };
}

export function read3D(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > fileLimit) throw new Error('Choose a nonempty 3D MOL or SDF up to 8 MiB.');
  const entries = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split(/^\${4}[ \t]*(?:\n|$)/m);
  if (!entries.at(-1).trim()) entries.pop();
  if (entries.length > 500) throw new Error('Open at most 500 records at a time.');
  return entries.map((value,i) => {
    try { return record(value); }
    catch (error) { throw new Error('Record '+(i+1)+'. '+error.message); }
  });
}
