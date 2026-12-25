/*
 * Checks MOL, SDF and RXN text before it replaces the drawing. The engine is
 * forgiving: a file cut off half way loads as a fragment, and wrong counts as
 * nothing at all. Here a file is "empty" only if it is a complete, valid file
 * that says so; everything inconsistent is an error.
 */
import { ConversionError, logicalLines } from './mrv.js';

const fail = (what) => {
  throw new ConversionError(`The file is damaged or incomplete: ${what}`);
};
const count = (s, what) => {
  if (!/^\s*\d+\s*$/.test(s || '')) fail(`${what} is missing or not a number`);
  return Number(s);
};

const NUM = String.raw`\s*[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?`;
const ATOM = new RegExp(`^${NUM}\\s${NUM}\\s${NUM}\\s+\\S`);
const ATOM_FIXED = /^[\s\d.+-]{30} ?\S/; // columns may touch: "  -10.0000-120.0000"
const BOND = /^[ \d]{2}\d[ \d]{2}\d[ \d]{2}\d/;

/** Another structure after the end of this one: the "$$$$" between two records is missing, and the second would be lost. */
function checkTail(lines) {
  let value = false; // inside the value of a property, where any text is fine
  for (const l of lines) {
    if (l.startsWith('>')) value = true;
    else if (!l.trim()) value = false;
    else if (!value && (/^M {2}END/.test(l) || /^[ \d]{6}.*V[23]000\s*$/.test(l))) fail('two structures follow each other without the "$$$$" line that separates records');
  }
}

/** "M  CHG  2   4   1   6  -1": a bad value would leave the atom without its charge. */
function checkProperty(line, atoms) {
  const tag = line.slice(3, 6);
  const t = line.slice(6).trim().split(/\s+/);
  if (!t.every((x) => /^[-+]?\d+$/.test(x)) || t.length !== 1 + 2 * Number(t[0])) fail(`the line "${line.trim()}" is not valid`);
  for (let i = 1; i < t.length; i += 2) if (t[i] < 1 || t[i] > atoms) fail(`"M  ${tag}" refers to atom ${t[i]}, but there are ${atoms} atoms`);
}

/** Checks one V2000/V3000 connection table; returns the number of atoms. */
function checkMol(lines) {
  const at = lines.findIndex((l) => /V[23]000\s*$/.test(l));
  const line = lines[at >= 0 ? at : 3];
  if (line === undefined) fail('the counts line is missing');
  if (at > 3) fail('the counts line is not on line 4');
  if (/V3000\s*$/.test(line)) return checkV3000(lines);

  const first = (at >= 0 ? at : 3) + 1;
  const atoms = count(line.slice(0, 3), 'the atom count');
  const bonds = count(line.slice(3, 6), 'the bond count');
  for (let i = first; i < first + atoms; i += 1)
    if (lines[i] === undefined || !(ATOM.test(lines[i]) || ATOM_FIXED.test(lines[i])) || /^M {2}/.test(lines[i])) fail(`atom ${i - first + 1} of ${atoms} is missing or unreadable`);
  for (let i = first + atoms; i < first + atoms + bonds; i += 1) {
    const l = lines[i];
    if (l === undefined || !BOND.test(l)) fail(`bond ${i - first - atoms + 1} of ${bonds} is missing or unreadable`);
    for (const end of [Number(l.slice(0, 3)), Number(l.slice(3, 6))]) if (end < 1 || end > atoms) fail(`a bond refers to atom ${end}, but there are ${atoms} atoms`);
  }
  const rest = lines.slice(first + atoms + bonds);
  const end = rest.findIndex((l) => /^M {2}END/.test(l));
  // Files from before the version stamp may lack "M  END".
  if (end < 0 && at >= 0) fail('the end marker "M  END" is missing');
  for (const l of rest.slice(0, end < 0 ? 0 : end)) if (/^M {2}(CHG|RAD|ISO)/.test(l)) checkProperty(l, atoms);
  if (end >= 0) checkTail(rest.slice(end + 1));
  const next = rest[0] || '';
  if (ATOM.test(next) && /[A-Za-z*]/.test(next.slice(30, 34))) fail('there are more atoms than the counts line says');
  if (BOND.test(next) && !/[A-Za-z]/.test(next)) fail('there are more bonds than the counts line says');
  return atoms;
}

function checkV3000(lines) {
  const end = lines.findIndex((l) => /^M {2}END/.test(l));
  if (end < 0) fail('the end marker "M  END" is missing');
  checkTail(lines.slice(end + 1));
  return checkCtabs(logicalLines(lines.join('\n'))).reduce((n, c) => n + c, 0);
}

/** Every BEGIN CTAB ... END CTAB must hold as many atoms and bonds as it declares. */
function checkCtabs(lines) {
  const sizes = [];
  let c = null;
  let section = '';
  for (const l of lines) {
    if (l === 'BEGIN CTAB') {
      if (c) fail('a structure block is not closed');
      c = { atoms: 0, bonds: 0 };
      section = '';
    } else if (l === 'END CTAB') {
      if (section) fail(`the ${section} section is not closed`);
      if (!c || !c.want) fail('a counts line is missing');
      if (c.atoms !== c.want[0]) fail(`${c.want[0]} atoms are declared, ${c.atoms} found`);
      if (c.bonds !== c.want[1]) fail(`${c.want[1]} bonds are declared, ${c.bonds} found`);
      sizes.push(c.atoms);
      c = null;
    } else if (c && /^BEGIN /.test(l)) {
      if (section) fail(`the ${section} section is not closed`);
      section = l.slice(6);
    } else if (c && /^END /.test(l)) {
      if (l.slice(4) !== section) fail(`unexpected "${l}"`);
      section = '';
    }
    else if (c && !section && /^COUNTS\b/.test(l)) {
      const t = l.split(/\s+/);
      c.want = [count(t[1], 'the atom count'), count(t[2], 'the bond count')];
    } else if (c && section === 'ATOM') {
      c.atoms += 1;
      const wrong = /\s((?:CHG|RAD|MASS|VAL)=(?![-+]?\d+(?:\s|$))\S*)/.exec(l);
      if (wrong) fail(`"${wrong[1]}" of atom ${c.atoms} is not valid`);
    }
    else if (c && section === 'BOND') c.bonds += 1;
  }
  if (c || !sizes.length) fail('a structure block is missing or not closed');
  return sizes;
}

function checkRxn(text) {
  const lines = text.split('\n');
  if (/V3000/.test(lines[0])) {
    if (!lines.some((l) => /^M {2}END/.test(l))) fail('the end marker "M  END" is missing');
    const body = logicalLines(text);
    const t = (body.find((l) => /^COUNTS\b/.test(l)) || '').split(/\s+/);
    const want = count(t[1], 'the reactant count') + count(t[2], 'the product count') + (t[3] ? count(t[3], 'the agent count') : 0);
    if (!want && !body.includes('BEGIN CTAB')) return 0;
    const sizes = checkCtabs(body);
    if (sizes.length !== want) fail(`${want} molecules are declared, ${sizes.length} found`);
    return sizes.reduce((n, c) => n + c, 0);
  }
  const c = lines[4] || '';
  const agents = c.slice(6, 9).trim() ? count(c.slice(6, 9), 'the agent count') : 0;
  const want = count(c.slice(0, 3), 'the reactant count') + count(c.slice(3, 6), 'the product count') + agents;
  const mols = text.split(/^\$MOL[ \t]*\n/m).slice(1);
  if (mols.length !== want) fail(`${want} molecules are declared, ${mols.length} found`);
  return mols.reduce((n, m) => n + checkMol(m.split('\n')), 0);
}

/**
 * @param format the format named by the caller, or null
 * @returns {{handled:boolean, empty:boolean}} handled is false for text that is none of these formats
 */
export function checkMdl(format, source) {
  const text = source.replace(/\r\n?/g, '\n');
  const f = format ? format.split(':')[0] : null;
  if (text.trimStart().startsWith('$RXN')) return { handled: true, empty: checkRxn(text.trimStart()) === 0 };
  if (text.trimStart().startsWith('$RDFILE') || f === 'rdf') return { handled: false, empty: false };
  // "mol" is also what callers say for "any structure text", so only judge text that looks like a file.
  const looksLikeMol = /V[23]000[ \t]*$|^M {2}(END|V30)/m.test(text) || ((f === 'mol' || f === 'sdf') && text.trim().includes('\n') && !text.trimStart().startsWith('<') && !text.trimStart().startsWith('{'));
  if (!looksLikeMol) return { handled: false, empty: false };
  const records = text.split(/^\$\$\$\$.*\n?/m).filter((r, i) => i === 0 || r.trim());
  return { handled: true, empty: records.reduce((n, r) => n + checkMol(r.split('\n')), 0) === 0 };
}
