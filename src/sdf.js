/*
 * SDF records: one or more MOL blocks, each followed by named properties.
 *
 * The engine drops the properties of a file with a single record and writes
 * every disconnected part (such as the sodium of a salt) as a record of its
 * own. So records are read and written here. In the drawing, the properties
 * are kept on every part of the record they came from.
 */

/** Tells the records of a multi-record file apart. Kept in KET, never written to SDF. */
const RECORD = 'chemica:record';

const lf = (s) => s.replace(/\r\n?/g, '\n');

export const isSdf = (s) =>
  typeof s === 'string' && !/^\s*(\$RXN|\$RDFILE|<|\{)/.test(s) && /^M {2}END/m.test(s) && (/^\$\$\$\$/m.test(s) || /^M {2}END[^\n]*\n+>.*<[^\n]+>/m.test(lf(s)));

/** -> [{ mol, properties: [{ key, value }] }] */
export function parseSdf(source) {
  return lf(source)
    .split(/^\$\$\$\$.*\n?/m)
    .filter((r) => /^M {2}END/m.test(r))
    .map((record) => {
      const end = /^M {2}END.*$/m.exec(record);
      const cut = end.index + end[0].length;
      const properties = [];
      let blank = true;
      for (const line of record.slice(cut).split('\n').slice(1)) {
        if (blank && line.startsWith('>')) {
          const name = /<(.*)>/.exec(line)?.[1] ?? line.slice(1).trim();
          properties.push({ key: name, value: [] });
        } else if (properties.length) properties[properties.length - 1].value.push(line);
        blank = line.trim() === '';
      }
      return { mol: `${record.slice(0, cut)}\n`, properties: properties.map((p) => ({ key: p.key, value: p.value.join('\n').replace(/\n+$/, '') })) };
    });
}

export const formatRecord = (mol, properties) =>
  `${mol.replace(/\s+$/, '')}\n${properties.map((p) => `>  <${p.key}>\n${p.value}\n\n`).join('')}$$$$\n`;

const molecules = (ket) => ket.root.nodes.filter((n) => n.$ref).map((n) => ket[n.$ref]);

/** One KET per record -> one KET, records side by side where they would overlap. */
export function joinRecords(kets, records) {
  const many = kets.length > 1;
  const file = Math.random().toString(36).slice(2, 8); // so records of two files never mix
  const out = { ...kets[0], root: { ...kets[0].root, nodes: [] } };
  for (const key of Object.keys(out)) if (/^mol\d+$/.test(key)) delete out[key];
  let n = 0;
  let right = -Infinity;
  kets.forEach((ket, i) => {
    const mols = molecules(ket);
    const xs = mols.flatMap((m) => (m.atoms || []).map((a) => a.location[0]));
    const left = xs.length ? Math.min(...xs) : 0;
    const dx = i > 0 && xs.length && left < right + 2 ? right + 2 - left : 0;
    if (xs.length) right = Math.max(right, Math.max(...xs) + dx);
    for (const m of mols) {
      const name = `mol${n}`;
      n += 1;
      const properties = [...records[i].properties.filter((p) => p.key !== RECORD), ...(many ? [{ key: RECORD, value: `${file}-${i + 1}` }] : [])];
      out[name] = {
        ...m,
        atoms: m.atoms?.map((a) => ({ ...a, location: [a.location[0] + dx, ...a.location.slice(1)] })),
        ...(m.stereoFlagPosition ? { stereoFlagPosition: { ...m.stereoFlagPosition, x: m.stereoFlagPosition.x + dx } } : {}),
        ...(properties.length ? { properties } : {}),
      };
      out.root.nodes.push({ $ref: name });
    }
  });
  return out;
}

/** Only plain molecules can be split into records. */
export const canSplit = (ket) => ket.root.nodes.every((n) => !n.$ref || /^mol\d+$/.test(n.$ref));

/** KET -> [{ ket, properties }], one per SDF record */
export function splitRecords(ket) {
  const refs = ket.root.nodes.filter((n) => n.$ref);
  const groups = new Map();
  const loose = [];
  for (const node of refs) {
    const p = canSplit(ket) ? ket[node.$ref].properties || [] : [];
    if (!p.length) loose.push(node);
    else {
      const id = JSON.stringify(p);
      if (!groups.has(id)) groups.set(id, { nodes: [], properties: p.filter((x) => x.key !== RECORD) });
      groups.get(id).nodes.push(node);
    }
  }
  const list = [...groups.values()];
  if (loose.length) {
    // Parts drawn next to a single record belong to it; with several records nobody can tell to which.
    if (list.length === 1) list[0].nodes = refs;
    else list.push({ nodes: loose, properties: [] });
  }
  return list.map(({ nodes, properties }) => ({ ket: { ...ket, root: { ...ket.root, nodes } }, properties }));
}
