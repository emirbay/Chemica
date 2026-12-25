/*
 * MRV (Marvin document) <-> MDL V3000 conversion.
 *
 * MRV is read into / written from V3000 because V3000 can carry everything the
 * drawing engine understands: charges, isotopes, radicals, atom maps, enhanced
 * stereo groups, query bonds and S-groups.
 *
 * Rule for things we cannot represent: if dropping it would change the
 * molecule, throw. If it only loses annotation, convert and add a warning.
 */

const MRV_BOND = 1.54; // mean bond length used in MRV files

export class ConversionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConversionError';
  }
}

export const isMrv = (s) =>
  typeof s === 'string' && /<MDocument\b|<MChemicalStruct\b/.test(s);

/* ---------------------------------------------------------------- reading */

const kids = (el, name) =>
  Array.from(el.children).filter((c) => c.localName.toLowerCase() === name.toLowerCase());
const num = (v, what) => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new ConversionError(`MRV: invalid ${what} "${v}"`);
  return n;
};
const unescapeMrv = (s) =>
  s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

// RAD: 1 singlet, 2 doublet, 3 triplet
const RADICAL_IN = { monovalent: 2, 1: 2, divalent: 1, divalent1: 1, 2: 1, divalent3: 3 };
const RADICAL_OUT = { 1: 'divalent1', 2: 'monovalent', 3: 'divalent3' };
const QUERY_BOND_IN = { SD: 5, SA: 6, DA: 7, Any: 8 };
const QUERY_BOND_OUT = {
  5: ['1', 'SD'],
  6: ['1', 'SA'],
  7: ['1', 'DA'],
  8: ['1', 'Any'],
};

const NORMAL_VALENCE = new Set(['H', 'B', 'C', 'N', 'O', 'F', 'Si', 'P', 'S', 'Cl', 'Se', 'Br', 'I', 'As']);

/** atomArray has two spellings: one <atom> per atom, or space separated columns. */
function readAtomRecords(molEl) {
  const out = [];
  for (const arr of kids(molEl, 'atomArray')) {
    const ids = (arr.getAttribute('atomID') || '').trim();
    if (ids) {
      const idList = ids.split(/\s+/);
      const recs = idList.map((id) => ({ id }));
      for (const { name, value } of Array.from(arr.attributes)) {
        if (name === 'atomID' || name.startsWith('xmlns')) continue;
        const vals = value.trim().split(/\s+/);
        // Marvin leaves off trailing empty values; too many cannot be matched to atoms
        if (vals.length > idList.length)
          throw new ConversionError(`MRV: atomArray column "${name}" has ${vals.length} values for ${idList.length} atoms`);
        vals.forEach((v, i) => {
          // "0" and "-" are the fillers for "not set" (mrvValence uses "-" only)
          if (v === '-' || (v === '0' && !/^[xyz][23]$|^mrvValence$|^rgroupRef$/.test(name))) return;
          recs[i][name] = v;
        });
      }
      out.push(...recs);
    }
    for (const a of kids(arr, 'atom')) {
      const rec = {};
      for (const { name, value } of Array.from(a.attributes)) rec[name] = value;
      for (const s of kids(a, 'scalar')) rec[s.getAttribute('dictRef') || s.getAttribute('title')] = s.textContent;
      if (!rec.id) throw new ConversionError('MRV: atom without id');
      out.push(rec);
    }
  }
  return out;
}

function readBondRecords(molEl) {
  const out = [];
  for (const arr of kids(molEl, 'bondArray')) {
    for (const b of kids(arr, 'bond')) {
      const refs = (b.getAttribute('atomRefs2') || '').trim().split(/\s+/);
      if (refs.length !== 2) throw new ConversionError('MRV: bond without two atoms');
      const st = kids(b, 'bondStereo')[0];
      out.push({
        id: b.getAttribute('id'),
        refs,
        order: b.getAttribute('order'),
        queryType: b.getAttribute('queryType'),
        convention: b.getAttribute('convention'),
        stereo: st
          ? {
              text: (st.textContent || '').trim() || (st.getAttribute('dictRef') || '').replace('cml:', ''),
              value: st.getAttribute('conventionValue'),
            }
          : null,
      });
    }
  }
  return out;
}

function parseBond(b) {
  let type;
  let cfg = 0;
  let cisTrans = false;
  if (b.queryType) {
    type = QUERY_BOND_IN[b.queryType];
    if (!type) throw new ConversionError(`MRV: query bond type "${b.queryType}" is not supported`);
  } else if (b.convention === 'cxn:coord') type = 9;
  else if (b.convention === 'cxn:hydrogen') type = 10;
  else if (b.order === 'A') type = 4;
  else if (/^[123]$/.test(b.order || '')) type = Number(b.order);
  else throw new ConversionError(`MRV: bond order "${b.order}" is not supported`);

  if (b.stereo) {
    const { text, value } = b.stereo;
    if (text === 'W' || value === '1') cfg = 1;
    else if (text === 'H' || value === '6') cfg = 3;
    else if (value === '4' || value === '3') cfg = 2;
    else if (/^[CT]$/i.test(text)) cisTrans = true; // restates the geometry already given by the coordinates
    else if (text) throw new ConversionError(`MRV: bond stereo "${text}" is not supported`);
  }
  return { type, cfg, cisTrans };
}

function parseAtom(rec, warnings) {
  if (!rec.elementType) throw new ConversionError(`MRV: the file is damaged: atom ${rec.id} has no element`);
  const a = { id: rec.id, x: 0, y: 0, z: 0, label: rec.elementType, props: {} };
  if (rec.x3 !== undefined && rec.y3 !== undefined && rec.z3 !== undefined) a.xyz = ['x3', 'y3', 'z3'].map((k) => num(rec[k], 'coordinate'));
  if (rec.x2 !== undefined && rec.y2 !== undefined) {
    a.x = num(rec.x2, 'coordinate');
    a.y = num(rec.y2, 'coordinate');
    a.placed = true;
  } else if (rec.x3 !== undefined && rec.y3 !== undefined) {
    a.x = num(rec.x3, 'coordinate');
    a.y = num(rec.y3, 'coordinate');
    a.z = num(rec.z3 || 0, 'coordinate');
    a.placed = true;
  }
  if (rec.formalCharge) a.props.CHG = num(rec.formalCharge, 'charge');
  if (rec.isotope) a.props.MASS = num(rec.isotope, 'isotope');
  if (rec.radical && rec.radical !== '0') {
    const r = RADICAL_IN[rec.radical];
    if (!r) throw new ConversionError(`MRV: radical "${rec.radical}" is not supported`);
    a.props.RAD = r;
  }
  if (rec.mrvValence !== undefined) {
    const v = num(rec.mrvValence, 'valence');
    a.props.VAL = v === 0 ? -1 : v;
  }
  if (rec.hydrogenCount) a.hydrogens = num(rec.hydrogenCount, 'hydrogen count');
  if (rec.mrvMap) a.map = num(rec.mrvMap, 'atom map');

  if (rec.mrvQueryProps) {
    const m = /^L([,!])(.+?):(.*)$/.exec(rec.mrvQueryProps);
    if (!m || m[3]) throw new ConversionError(`MRV: atom query "${rec.mrvQueryProps}" is not supported`);
    a.label = `${m[1] === '!' ? 'NOT ' : ''}[${m[2].split(m[1]).filter(Boolean).join(',')}]`;
  } else if (a.label === 'R') {
    const n = Number(rec.rgroupRef || 0);
    if (n > 0) {
      a.label = 'R#';
      a.props.RGROUPS = `(1 ${n})`;
    }
  } else if (a.label === 'D' || a.label === 'T') {
    a.props.MASS = a.label === 'D' ? 2 : 3;
    a.label = 'H';
  }
  if (rec.mrvPseudo) {
    a.label = unescapeMrv(rec.mrvPseudo);
  } else if (rec.mrvAlias) {
    warnings.push(`Atom alias "${rec.mrvAlias}" was not kept (atom stays ${a.label}).`);
  }
  const g = /^(abs|and|or)(\d*)$/.exec(rec.mrvStereoGroup || '');
  if (g) a.stereoGroup = g[1] === 'abs' ? 'ABS' : (g[1] === 'and' ? 'RAC' : 'REL') + (g[2] || '1');
  return a;
}

/** <molecule> element (plus nested S-groups) -> { atoms, bonds, sgroups, chiral } */
function readMolecule(molEl, warnings) {
  const g = { atoms: [], bonds: [], sgroups: [], chiral: molEl.getAttribute('absStereo') === 'true' };
  const placeholder = new Map(); // sgroup id -> placeholder atom id (contracted superatoms)
  const expansion = new Map(); // placeholder atom id -> atoms that replaced it

  const addLevel = (el) => {
    const nested = kids(el, 'molecule');
    // Groups can sit inside other groups while their placeholder atom is up here.
    const deep = (e) => kids(e, 'molecule').flatMap((n) => [n, ...deep(n)]);
    const contracted = new Set(
      deep(el).filter((n) => n.getAttribute('role') === 'SuperatomSgroup' && kids(n, 'atomArray').length).map((n) => n.getAttribute('id')),
    );
    const added = [];
    for (const rec of readAtomRecords(el)) {
      if (rec.elementType === 'R' && rec.sgroupRef && contracted.has(rec.sgroupRef)) {
        placeholder.set(rec.sgroupRef, rec.id);
        continue;
      }
      const atom = parseAtom(rec, warnings);
      atom.attachment = Number(rec.sgroupAttachmentPoint || rec.attachmentPoint || 0);
      g.atoms.push(atom);
      added.push(atom.id);
    }
    for (const b of readBondRecords(el)) {
      const bond = { ...parseBond(b), refs: [...b.refs], id: b.id };
      g.bonds.push(bond);
    }
    for (const n of nested) readSgroup(n, added);
    return added;
  };

  const readSgroup = (el, parentAtoms) => {
    const role = el.getAttribute('role');
    const id = el.getAttribute('id');
    const title = el.getAttribute('title') || '';
    const refs = () => (el.getAttribute('atomRefs') || '').trim().split(/\s+/).filter(Boolean);
    const nestedGroups = () => kids(el, 'molecule').forEach((n) => readSgroup(n, parentAtoms));
    switch (role) {
      case 'SuperatomSgroup': {
        const own = kids(el, 'atomArray').length ? addLevel(el) : refs();
        parentAtoms.push(...own.filter((a) => !parentAtoms.includes(a)));
        const ph = placeholder.get(id);
        if (ph !== undefined) {
          // Re-point bonds from the placeholder to the real attachment atoms.
          const points = kids(el, 'AttachmentPointArray').flatMap((p) => kids(p, 'attachmentPoint'));
          const fallback = g.atoms.filter((a) => own.includes(a.id) && a.attachment > 0);
          for (const bond of g.bonds.filter((b) => b.refs.includes(ph))) {
            const p = points.find((x) => x.getAttribute('bond') === bond.id);
            const target = p ? p.getAttribute('atom') : fallback.length === 1 ? fallback[0].id : null;
            if (!target) throw new ConversionError(`MRV: cannot tell where group "${title}" is attached`);
            bond.refs = bond.refs.map((r) => (r === ph ? target : r));
          }
          expansion.set(ph, own);
        }
        if (!kids(el, 'atomArray').length) nestedGroups();
        g.sgroups.push({ type: 'SUP', atoms: own, label: title, expanded: ph === undefined });
        break;
      }
      case 'SruSgroup':
        nestedGroups();
        g.sgroups.push({ type: 'SRU', atoms: refs(), label: title || 'n', connect: (el.getAttribute('connect') || 'ht').toUpperCase() });
        break;
      case 'DataSgroup':
        nestedGroups();
        g.sgroups.push({
          type: 'DAT', atoms: refs(),
          fieldName: el.getAttribute('fieldName') || '',
          fieldData: el.getAttribute('fieldData') || '',
        });
        break;
      case 'GenericSgroup':
        nestedGroups();
        g.sgroups.push({ type: 'GEN', atoms: refs() });
        break;
      case 'MonomerSgroup':
      case 'CopolymerSgroup':
      case 'ModificationSgroup':
        nestedGroups();
        warnings.push(`${role} "${title}" brackets were not kept; its atoms were.`);
        break;
      case 'MultipleSgroup':
      case 'MulticenterSgroup':
        throw new ConversionError(`MRV: ${role}${title ? ` "${title}"` : ''} is not supported yet`);
      default:
        throw new ConversionError(`MRV: unknown S-group type "${role}"`);
    }
  };

  addLevel(molEl);
  const expand = (ids) => ids.flatMap((id) => (expansion.has(id) ? expand(expansion.get(id)) : [id]));
  for (const s of g.sgroups) s.atoms = [...new Set(expand(s.atoms))];

  const have = new Set(g.atoms.map((a) => a.id));
  if (have.size !== g.atoms.length) throw new ConversionError('MRV: the file is damaged: two atoms have the same id');
  for (const id of [...g.bonds.flatMap((b) => b.refs), ...g.sgroups.flatMap((s) => s.atoms)])
    if (!have.has(id)) throw new ConversionError(`MRV: the file is damaged: atom ${id} is missing`);
  if (g.bonds.some((b) => b.cfg) && g.atoms.some((a) => a.placed) && !g.atoms.every((a) => a.placed))
    throw new ConversionError('MRV: the file is damaged: some atoms have no position, so the wedge bonds cannot be read');

  // V3000 has no plain hydrogen count. It matters only where the count cannot
  // be derived from normal valence, i.e. metals and metalloids.
  for (const a of g.atoms) {
    if (a.hydrogens && a.props.VAL === undefined && !NORMAL_VALENCE.has(a.label)) {
      const used = g.bonds.filter((b) => b.refs.includes(a.id)).reduce((n, b) => n + (b.type <= 3 ? b.type : 1), 0);
      a.props.VAL = used + a.hydrogens;
    }
  }
  return g;
}

export const mergeGraphs = (list) => ({
  atoms: list.flatMap((g) => g.atoms),
  bonds: list.flatMap((g) => g.bonds),
  sgroups: list.flatMap((g) => g.sgroups),
  chiral: list.length > 0 && list.every((g) => g.chiral),
});

const quote = (s) => (/[\s"]/.test(s) || s === '' ? `"${s.replace(/"/g, '""')}"` : s);

/** V3000 lines are limited to 80 characters; "-" continues on the next line. */
function v30(line) {
  const out = [];
  let rest = line;
  while (rest.length > 72) {
    out.push(`M  V30 ${rest.slice(0, 71)}-`);
    rest = rest.slice(71);
  }
  out.push(`M  V30 ${rest}`);
  return out;
}

export function graphToCtab(g) {
  const index = new Map(g.atoms.map((a, i) => [a.id, i + 1]));
  if (index.size !== g.atoms.length) throw new ConversionError('The file is damaged: two atoms have the same number');
  const at = (id) => {
    const i = index.get(id);
    if (!i) throw new ConversionError(`MRV: reference to missing atom "${id}"`);
    return i;
  };
  const groups = new Map();
  for (const a of g.atoms) if (a.stereoGroup) groups.set(a.stereoGroup, [...(groups.get(a.stereoGroup) || []), at(a.id)]);

  const L = [];
  const put = (s) => L.push(...v30(s));
  put('BEGIN CTAB');
  put(`COUNTS ${g.atoms.length} ${g.bonds.length} ${g.sgroups.length} 0 ${g.chiral ? 1 : 0}`);
  put('BEGIN ATOM');
  g.atoms.forEach((a, i) => {
    const props = Object.entries(a.props).map(([k, v]) => ` ${k}=${v}`).join('');
    put(`${i + 1} ${a.label.startsWith('NOT ') ? `"${a.label}"` : quote(a.label)} ${a.x.toFixed(4)} ${a.y.toFixed(4)} ${a.z.toFixed(4)} ${a.map || 0}${props}`);
  });
  put('END ATOM');
  if (g.bonds.length) {
    put('BEGIN BOND');
    g.bonds.forEach((b, i) => put(`${i + 1} ${b.type} ${at(b.refs[0])} ${at(b.refs[1])}${b.cfg ? ` CFG=${b.cfg}` : ''}`));
    put('END BOND');
  }
  if (g.sgroups.length) {
    put('BEGIN SGROUP');
    g.sgroups.forEach((s, i) => {
      const inside = new Set(s.atoms);
      const crossing = g.bonds.map((b, k) => (inside.has(b.refs[0]) !== inside.has(b.refs[1]) ? k + 1 : 0)).filter(Boolean);
      let t = `${i + 1} ${s.type} 0 ATOMS=(${s.atoms.length} ${s.atoms.map(at).join(' ')})`;
      if (crossing.length && s.type !== 'DAT') t += ` XBONDS=(${crossing.length} ${crossing.join(' ')})`;
      if (s.type === 'MUL') t += ` MULT=${s.mult} PATOMS=(${s.patoms.length} ${s.patoms.map(at).join(' ')})`;
      if (s.type === 'SRU') t += ` CONNECT=${s.connect || 'HT'}`;
      if (s.label) t += ` LABEL=${quote(s.label)}`;
      if (s.type === 'SUP' && s.expanded) t += ' ESTATE=E';
      if (s.type === 'DAT') {
        t += ` FIELDNAME=${quote(s.fieldName || ' ')}`;
        if (s.fieldData) t += ` FIELDDATA=${quote(s.fieldData)}`;
      }
      put(t);
    });
    put('END SGROUP');
  }
  if (groups.size) {
    put('BEGIN COLLECTION');
    for (const [k, list] of groups) put(`MDLV30/STE${k} ATOMS=(${list.length} ${list.join(' ')})`);
    put('END COLLECTION');
  }
  put('END CTAB');
  return L;
}

/**
 * Is this a 3D structure? If so returns it with its 3D coordinates and without
 * wedges: in 3D the coordinates define the stereochemistry, and wedges that
 * disagree with them would be ambiguous.
 */
export function as3d(g) {
  const pos = g.atoms.map((a) => a.xyz || [a.x, a.y, a.z]);
  const deep = pos.some((p) => Math.abs(p[2]) > 1e-3);
  const drawn = g.atoms.every((a) => a.xyz && a.placed && !a.z) && g.bonds.some((b) => b.cfg);
  if (!deep || drawn) return null;
  return {
    ...g,
    atoms: g.atoms.map((a, i) => ({ ...a, x: pos[i][0], y: pos[i][1], z: pos[i][2] })),
    bonds: g.bonds.map((b) => (b.type === 1 ? { ...b, cfg: 0 } : b)),
  };
}

/**
 * 3D graph -> V2000. The engine derives stereochemistry correctly from 3D
 * coordinates in V2000, but not in V3000.
 */
export function mol3dText(g) {
  if (g.atoms.length > 999 || g.bonds.length > 999) throw new ConversionError('3D structures with more than 999 atoms are not supported');
  const at = new Map(g.atoms.map((a, i) => [a.id, i + 1]));
  const n3 = (v) => String(v).padStart(3);
  const f = (v) => v.toFixed(4).padStart(10);
  const L = ['', '  Chemica           3D', '', `${n3(g.atoms.length)}${n3(g.bonds.length)}  0  0  0  0  0  0  0  0999 V2000`];
  for (const a of g.atoms) {
    if (!/^[A-Z][a-z]?$/.test(a.label)) throw new ConversionError(`3D structures with the atom label "${a.label}" are not supported`);
    const v = Number(a.props.VAL || 0);
    L.push(`${f(a.x)}${f(a.y)}${f(a.z)} ${a.label.padEnd(3)} 0  0  0  0  0${n3(v === -1 ? 15 : v)}  0  0  0${n3(a.map || 0)}  0  0`);
  }
  for (const b of g.bonds) {
    if (b.type > 8) throw new ConversionError('3D structures with coordination or hydrogen bonds are not supported');
    L.push(`${n3(at.get(b.refs[0]))}${n3(at.get(b.refs[1]))}${n3(b.type)}${b.type === 2 && b.cfg === 2 ? '  3' : '  0'}`); // 3: "either", whatever the coordinates look like
  }
  for (const [key, code] of [['CHG', 'CHG'], ['RAD', 'RAD'], ['MASS', 'ISO']])
    for (const a of g.atoms) if (Number(a.props[key] || 0)) L.push(`M  ${code}  1 ${n3(at.get(a.id))} ${n3(a.props[key])}`);
  return [...L, 'M  END', ''].join('\n');
}

export const molText = (g) =>
  ['', '  Chemica', '', '  0  0  0     0  0            999 V3000', ...graphToCtab(g), 'M  END', ''].join('\n');

/** sides: { reactants, agents, products }, each a list of graphs */
export function rxnText({ reactants, agents, products }) {
  const L = ['$RXN V3000', '', '      Chemica', '', `M  V30 COUNTS ${reactants.length} ${products.length}${agents.length ? ` ${agents.length}` : ''}`];
  const block = (n, gs) => {
    if (!gs.length) return;
    L.push(`M  V30 BEGIN ${n}`);
    gs.forEach((g) => L.push(...graphToCtab(g)));
    L.push(`M  V30 END ${n}`);
  };
  block('REACTANT', reactants);
  block('PRODUCT', products);
  block('AGENT', agents);
  L.push('M  END', '');
  return L.join('\n');
}

const PARENTS = {
  molecule: ['mchemicalstruct', 'molecule', 'reactantlist', 'agentlist', 'productlist'],
  reaction: ['mchemicalstruct'],
  reactantlist: ['reaction'], agentlist: ['reaction'], productlist: ['reaction'],
  atomarray: ['molecule'], bondarray: ['molecule'],
  atom: ['atomarray'], bond: ['bondarray'],
};

const KNOWN = {
  atom: /^(id|elementType|x2|y2|x3|y3|z3|formalCharge|isotope|radical|hydrogenCount|rgroupRef|sgroupRef|sgroupAttachmentPoint|attachmentPoint|attachmentOrder|attachmentOrders|residue\w+|lonePair|reactionStereo|title|convention|occupancy|spinMultiplicity|mrv\w+)$/i,
  bond: /^(id|atomRefs2|order|queryType|convention|title|topology|mrv\w+)$/i,
};
const damaged = (what) => {
  throw new ConversionError(`MRV: the file is damaged: ${what}`);
};

const WHOLE = /^(formalCharge|isotope|hydrogenCount|mrvMap|mrvValence)$/;
const VITAL = ['formalCharge', 'isotope', 'radical', 'hydrogenCount', 'elementType', 'mrvMap', 'mrvValence', 'mrvStereoGroup', 'order', 'queryType'];
/** Are the words one typing error apart? */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/** A charge that is skipped because it is damaged leaves another molecule behind. */
function checkValues(e, known) {
  const columns = Boolean(e.getAttribute('atomID') || e.getAttribute('bondID'));
  for (const { name, value } of Array.from(e.attributes)) {
    if (VITAL.includes(name)) {
      if (!value.trim()) damaged(`"${name}" of <${e.localName}> has no value`);
      if (WHOLE.test(name) && !value.trim().split(/\s+/).every((v) => /^[-+]?\d+$/.test(v) || v === '-')) damaged(`"${name}" of <${e.localName}> is "${value}"`);
      if (!columns && /\s/.test(value.trim())) damaged(`"${name}" of <${e.localName}> has more than one value`);
    } else {
      const meant = VITAL.find((v) => v.toLowerCase() === name.toLowerCase() || (!known.test(name) && near(v, name)));
      if (meant) damaged(`"${name}" of <${e.localName}> should probably be "${meant}"`);
    }
  }
}

/**
 * Structure data in a place where it would not be read means a damaged file.
 * Unknown elements are fine for annotation, but not where structure is expected.
 */
function checkStructure(all, warnings) {
  const looseText = (e) => Array.from(e.childNodes).some((n) => (n.nodeType === 3 || n.nodeType === 4) && n.nodeValue.trim());
  for (const e of all) {
    const name = e.localName.toLowerCase();
    if (name === 'sgroupatom') continue; // older Marvin files; the group's atoms are listed as usual too
    const parent = (e.parentElement?.localName || '').toLowerCase();
    if (PARENTS[name] && !PARENTS[name].includes(parent)) damaged(`<${e.localName}> inside <${e.parentElement?.localName || 'nothing'}>`);
    if (!PARENTS[name] && ['mchemicalstruct', 'reactantlist', 'agentlist', 'productlist', 'atomarray', 'bondarray'].includes(parent)) damaged(`unexpected <${e.localName}>`);
    if (parent === 'molecule' && !PARENTS[name] && /arr|atom|bond|mol/.test(name) && name !== 'attachmentpointarray') damaged(`unexpected <${e.localName}>`);
    if (parent === 'reaction' && !PARENTS[name] && /list|react|prod|agent|mol/.test(name) && name !== 'reactionsign') damaged(`unexpected <${e.localName}>`);
    // MDocument holds the structure and drawing objects, all named M..., plus properties
    if (parent === 'mdocument' && name !== 'mchemicalstruct' && (!/^(m[a-z]+|propertylist)$/.test(name) || /^mol|chem|struct/.test(name))) damaged(`unexpected <${e.localName}>`);
    if ((['atomarray', 'bondarray', 'molecule', 'reaction', 'mchemicalstruct'].includes(name) || /list$/.test(name) && PARENTS[name]) && looseText(e)) damaged(`text inside <${e.localName}>`);

    const attributes = Array.from(e.attributes).filter((a) => !a.name.startsWith('xmlns') && a.value.trim());
    if (name === 'atomarray' && attributes.length && !e.getAttribute('atomID')?.trim()) damaged('atoms without ids');
    if (name === 'bondarray' && attributes.length) damaged('bonds in an unknown notation');
    if (name === 'molecule' && attributes.some((a) => /^(atomID|elementType|[xyz][23]|atomRefs2)$/i.test(a.name))) damaged('atoms outside <atomArray>');
    const known = KNOWN[name === 'atomarray' ? 'atom' : name];
    if (known) checkValues(e, known);
    const odd = known && attributes.find((a) => a.name !== 'atomID' && !known.test(a.name));
    if (odd) warnings.push(`Unknown property "${odd.name}" of <${e.localName}> was ignored.`);
  }
}

/**
 * @returns {{graph?:object, reaction?:object, warnings:string[]}} exactly one of graph / reaction
 */
export function parseMrv(source) {
  const doc = new DOMParser().parseFromString(source.trim(), 'application/xml');
  const bad = doc.getElementsByTagName('parsererror')[0];
  if (bad) throw new ConversionError('MRV: the file is not well-formed XML');
  const all = Array.from(doc.getElementsByTagName('*'));
  const warnings = [];
  const structs = all.filter((e) => e.localName === 'MChemicalStruct');
  if (!structs.length && !all.some((e) => e.localName === 'MDocument')) throw new ConversionError('MRV: no MChemicalStruct element found');
  checkStructure(all, warnings);
  if (all.some((e) => /^(MTextBox|MPolyline|MRectangle|MEllipse)$/.test(e.localName))) warnings.push('Text boxes and drawn shapes were not imported.');

  const reactions = structs.flatMap((s) => kids(s, 'reaction'));
  const loose = structs.flatMap((s) => kids(s, 'molecule')).map((m) => readMolecule(m, warnings));
  if (reactions.length > 1 || (reactions.length && loose.some((g) => g.atoms.length)))
    throw new ConversionError('MRV: more than one reaction, or a reaction mixed with separate molecules, is not supported');
  if (!reactions.length) {
    const graph = mergeGraphs(loose);
    if (!graph.atoms.length && all.some((e) => /^M[A-Z]/.test(e.localName) && !/^(MDocument|MChemicalStruct)$/.test(e.localName)))
      throw new ConversionError('MRV: the file holds only text or shapes, no structure');
    return { graph, warnings };
  }

  const r = reactions[0];
  const side = (name) => kids(r, name).flatMap((l) => kids(l, 'molecule')).map((m) => readMolecule(m, warnings)).filter((g) => g.atoms.length);
  const reaction = { reactants: side('reactantList'), agents: side('agentList'), products: side('productList') };
  const arrow = kids(r, 'arrow')[0];
  if (arrow) {
    if (!/^(DEFAULT)?$/.test(arrow.getAttribute('type') || ''))
      warnings.push(`Reaction arrow "${arrow.getAttribute('type')}" was drawn as a plain arrow.`);
    const c = ['x1', 'y1', 'x2', 'y2'].map((k) => parseFloat(arrow.getAttribute(k)));
    if (c.every(Number.isFinite)) reaction.arrow = [{ x: c[0], y: c[1] }, { x: c[2], y: c[3] }];
  }
  return { reaction, warnings };
}

/* ---------------------------------------------------------------- writing */

export function logicalLines(text) {
  const out = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.startsWith('M  V30 ')) continue;
    const body = raw.slice(7);
    cur = cur === null ? body : cur + body;
    if (cur.endsWith('-')) cur = cur.slice(0, -1);
    else {
      out.push(cur.trim());
      cur = null;
    }
  }
  return out;
}

/** Splits on blanks, keeping "quoted strings" and (lists) together. */
function tokens(line) {
  const out = [];
  let t = '';
  let depth = 0;
  let q = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === '"') {
      if (q && line[i + 1] === '"') {
        t += '"';
        i += 1;
      } else q = !q;
    } else if (!q && /\s/.test(c) && !depth) {
      if (t) out.push(t);
      t = '';
    } else {
      if (!q && (c === '(' || c === '[')) depth += 1;
      if (!q && (c === ')' || c === ']')) depth -= 1;
      t += c;
    }
  }
  if (t) out.push(t);
  return out;
}
const props = (toks) => Object.fromEntries(toks.filter((t) => t.includes('=')).map((t) => [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)]));
const list = (s) => (s || '').replace(/[()]/g, '').trim().split(/\s+/).slice(1).map(Number);

function readCtab(lines, prefix) {
  const g = { atoms: [], bonds: [], sgroups: [], chiral: false };
  const id = (i) => `${prefix}${i}`;
  let sect = null;
  const byId = new Map();
  for (const line of lines) {
    const b = /^BEGIN (\w+)/.exec(line);
    if (b) {
      sect = b[1];
      if (sect === 'RGROUP') throw new ConversionError('R-group definitions are not supported in MRV and reaction export yet');
      continue;
    }
    if (/^END /.test(line)) {
      sect = 'CTAB';
      continue;
    }
    if (line.startsWith('COUNTS')) {
      g.chiral = line.split(/\s+/)[5] === '1';
      continue;
    }
    const t = tokens(line);
    if (sect === 'ATOM') {
      if (t[1] === 'NOT') t.splice(1, 2, `NOT ${t[2]}`);
      const a = { id: id(t[0]), label: t[1], x: +t[2], y: +t[3], z: +t[4], map: +t[5], props: props(t.slice(6)), placed: true };
      g.atoms.push(a);
      byId.set(a.id, a);
    } else if (sect === 'BOND') {
      const p = props(t.slice(4));
      g.bonds.push({ id: `b${id(t[0])}`, type: +t[1], refs: [id(t[2]), id(t[3])], cfg: +(p.CFG || 0) });
    } else if (sect === 'SGROUP' && !/^DEFAULT/.test(line)) {
      const p = props(t.slice(3));
      g.sgroups.push({
        type: t[1], atoms: list(p.ATOMS).map(id), label: p.LABEL, connect: p.CONNECT, expanded: p.ESTATE === 'E',
        fieldName: p.FIELDNAME || '', fieldData: p.FIELDDATA || '', mult: p.MULT, patoms: list(p.PATOMS).map(id),
      });
    } else if (sect === 'COLLECTION') {
      const m = /^MDLV30\/STE(ABS|RAC|REL)(\d*)\s+ATOMS=(\(.*\))/.exec(line);
      if (m) for (const i of list(m[3])) byId.get(id(i)).stereoGroup = m[1] + m[2];
    }
  }
  return g;
}

/**
 * V3000 numbers its atoms and bonds explicitly, in any order and with gaps. The
 * engine ignores the numbers and counts lines, which connects the wrong atoms.
 */
export function isRenumbered(source) {
  if (!/^M {2}V30 BEGIN ATOM/m.test(source)) return false;
  let next = 0;
  for (const l of logicalLines(source)) {
    if (/^BEGIN (ATOM|BOND)$/.test(l)) next = 1;
    else if (/^END (ATOM|BOND)$/.test(l)) next = 0;
    else if (next) {
      if (parseInt(l, 10) !== next) return true;
      next += 1;
    }
  }
  return false;
}

/** V3000 MOL or RXN text -> { graph } or { reaction } */
export function parseV3000(source) {
  const lines = logicalLines(source);
  if (!lines.length) throw new ConversionError('Expected V3000 input');
  const sides = { REACTANT: [], PRODUCT: [], AGENT: [], NONE: [] };
  let side = 'NONE';
  let buf = null;
  let n = 0;
  for (const l of lines) {
    const m = /^(BEGIN|END) (REACTANT|PRODUCT|AGENT|CTAB)$/.exec(l);
    if (m && m[2] !== 'CTAB') side = m[1] === 'BEGIN' ? m[2] : 'NONE';
    else if (m && m[1] === 'BEGIN') buf = [];
    else if (m) {
      const g = readCtab(buf, `${(n += 1)}_`);
      if (g.atoms.length) sides[side].push(g);
      buf = null;
    } else if (buf) buf.push(l);
    else if (/^BEGIN RGROUP/.test(l)) throw new ConversionError('R-group definitions are not supported in MRV and reaction export yet');
  }
  if (source.trimStart().startsWith('$RXN')) return { reaction: { reactants: sides.REACTANT, agents: sides.AGENT, products: sides.PRODUCT } };
  return { graph: mergeGraphs(sides.NONE) };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
const fix = (n) => String(Number(n.toFixed(5)));

export function meanBond(graphs) {
  let sum = 0;
  let n = 0;
  for (const g of graphs) {
    const m = new Map(g.atoms.map((a) => [a.id, a]));
    for (const b of g.bonds) {
      const [p, q] = b.refs.map((r) => m.get(r));
      sum += Math.hypot(p.x - q.x, p.y - q.y);
      n += 1;
    }
  }
  return n && sum > 0 ? sum / n : 1;
}

const PSEUDO = /^(A|Q|X|M|AH|QH|XH|MH|\*)$/;

function moleculeXml(g, scale, ctx, warnings) {
  const ids = new Map();
  g.atoms.forEach((a) => ids.set(a.id, `a${(ctx.a += 1)}`));
  const atomXml = g.atoms.map((a) => {
    const p = a.props;
    const o = { id: ids.get(a.id), elementType: a.label, x2: fix(a.x * scale), y2: fix(a.y * scale) };
    const lst = /^(NOT )?\[(.*)\]$/.exec(a.label);
    if (lst) {
      const sep = lst[1] ? '!' : ',';
      [o.elementType] = lst[2].split(',');
      o.mrvQueryProps = `L${sep}${lst[2].split(',').join(sep)}:`;
    } else if (a.label === 'R#') {
      const rg = list(p.RGROUPS);
      if (rg.length > 1) throw new ConversionError('MRV export: an atom with several R-group labels is not supported');
      o.elementType = 'R';
      o.rgroupRef = String(rg[0] ?? 0);
    } else if (a.label === 'R') {
      o.elementType = 'R';
      o.rgroupRef = '0';
    } else if (a.label === 'D' || a.label === 'T') {
      o.elementType = 'H';
      o.isotope = a.label === 'D' ? 2 : 3;
    } else if (PSEUDO.test(a.label) || !/^[A-Z][a-z]?$/.test(a.label)) {
      // Marvin keeps the label in mrvPseudo and a nominal element alongside it
      o.elementType = a.label === '*' ? '*' : 'C';
      if (a.label !== '*') o.mrvPseudo = a.label.replace(/\s/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
    }
    if (p.CHG && Number(p.CHG)) o.formalCharge = p.CHG;
    if (p.MASS) o.isotope = p.MASS;
    if (p.RAD && Number(p.RAD)) o.radical = RADICAL_OUT[p.RAD];
    if (p.VAL && Number(p.VAL)) o.mrvValence = Number(p.VAL) === -1 ? 0 : p.VAL;
    if (a.map) o.mrvMap = a.map;
    const sg = /^(ABS|RAC|REL)(\d*)$/.exec(a.stereoGroup || '');
    if (sg) o.mrvStereoGroup = { ABS: 'abs', RAC: `and${sg[2]}`, REL: `or${sg[2]}` }[sg[1]];
    for (const k of ['HCOUNT', 'SUBST', 'UNSAT', 'RBCNT'])
      if (p[k] && Number(p[k])) throw new ConversionError(`MRV export: atom query property ${k} is not supported yet`);
    return `<atom${attrs(o)}/>`;
  });
  const bondIds = new Map();
  const bondXml = g.bonds.map((b) => {
    const o = { id: `b${(ctx.b += 1)}`, atomRefs2: b.refs.map((r) => ids.get(r)).join(' ') };
    bondIds.set(b.id, o.id);
    if (b.type === 4) o.order = 'A';
    else if (QUERY_BOND_OUT[b.type]) [o.order, o.queryType] = QUERY_BOND_OUT[b.type];
    else if (b.type === 9) o.convention = 'cxn:coord';
    else if (b.type === 10) o.convention = 'cxn:hydrogen';
    else o.order = b.type;
    let st = '';
    if (b.cfg === 1) st = '<bondStereo>W</bondStereo>';
    else if (b.cfg === 3) st = '<bondStereo>H</bondStereo>';
    else if (b.cfg === 2) st = `<bondStereo convention="MDL" conventionValue="${b.type === 2 ? 3 : 4}"/>`;
    return st ? `<bond${attrs(o)}>${st}</bond>` : `<bond${attrs(o)}/>`;
  });
  const molID = `m${(ctx.m += 1)}`;
  const sgXml = g.sgroups.map((s) => {
    const members = new Set(s.atoms);
    const base = { molID: `m${(ctx.m += 1)}`, id: `sg${(ctx.s += 1)}`, atomRefs: s.atoms.map((i) => ids.get(i)).join(' ') };
    if (s.type === 'SUP') {
      const pts = g.bonds.filter((b) => members.has(b.refs[0]) !== members.has(b.refs[1])).map((b, k) => {
        const inner = b.refs.find((r) => members.has(r));
        return `<attachmentPoint atom="${ids.get(inner)}" order="${k + 1}" bond="${bondIds.get(b.id)}"/>`;
      });
      const inner = pts.length ? `<AttachmentPointArray>${pts.join('')}</AttachmentPointArray>` : '';
      return `<molecule${attrs({ ...base, role: 'SuperatomSgroup', title: s.label || 'Group' })}>${inner}</molecule>`;
    }
    if (s.type === 'SRU')
      return `<molecule${attrs({ ...base, role: 'SruSgroup', title: s.label || 'n', connect: (s.connect || 'HT').toLowerCase() })} correspondence="" bondList=""/>`;
    if (s.type === 'DAT')
      return `<molecule${attrs({ ...base, role: 'DataSgroup' })} fieldName="${esc(s.fieldName || '')}" fieldData="${esc(s.fieldData || '')}" context="" placement="" unitsDisplayed=""/>`;
    if (s.type === 'GEN') return `<molecule${attrs({ ...base, role: 'GenericSgroup', charge: 'onAtoms' })}/>`;
    warnings.push(`${s.type} group brackets were not written to MRV; all of its atoms were.`);
    return '';
  });
  return `<molecule molID="${molID}"${g.chiral ? ' absStereo="true"' : ''}><atomArray>${atomXml.join('')}</atomArray><bondArray>${bondXml.join('')}</bondArray>${sgXml.join('')}</molecule>`;
}

/** { graph } or { reaction } -> { text, warnings } */
export function toMrv({ graph, reaction }) {
  const warnings = [];
  const ctx = { a: 0, b: 0, m: 0, s: 0 };
  const all = reaction ? [...reaction.reactants, ...reaction.agents, ...reaction.products] : [graph];
  const scale = MRV_BOND / meanBond(all);
  const xml = (gs) => gs.map((g) => moleculeXml(g, scale, ctx, warnings)).join('');
  let body;
  if (reaction) {
    const [p, q] = reaction.arrow;
    body =
      `<reaction><arrow type="DEFAULT" x1="${fix(p.x * scale)}" y1="${fix(p.y * scale)}" x2="${fix(q.x * scale)}" y2="${fix(q.y * scale)}"/>` +
      `<reactantList>${xml(reaction.reactants)}</reactantList><agentList>${xml(reaction.agents)}</agentList>` +
      `<productList>${xml(reaction.products)}</productList></reaction>`;
  } else body = graph.atoms.length ? xml([graph]) : '';
  const text =
    '<?xml version="1.0" encoding="UTF-8"?><cml xmlns="http://www.chemaxon.com" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
    'xsi:schemaLocation="http://www.chemaxon.com http://www.chemaxon.com/marvin/schema/mrvSchema_20_20_0.xsd">' +
    `<MDocument><MChemicalStruct>${body}</MChemicalStruct></MDocument></cml>`;
  return { text, warnings };
}
