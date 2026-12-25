/*
 * A small SMARTS matcher for the atom types and counts in properties.js.
 * Covers what those patterns use: elements, a A *, #n, D H X v, charges,
 * ! & , ; $(...), bonds - = # : ~ @ ! , ; branches and ring closures.
 */
const NUMBER = { H: 1, B: 5, C: 6, N: 7, O: 8, F: 9, Si: 14, P: 15, S: 16, Cl: 17, As: 33, Se: 34, Br: 35, I: 53 };

const either = (list) => (list.length === 1 ? list[0] : (...x) => list.some((f) => f(...x)));
const both = (list) => (list.length === 1 ? list[0] : (...x) => list.every((f) => f(...x)));
/** Splits at a character that is not inside ( ) or [ ]. */
function split(text, at) {
  const out = [''];
  let depth = 0;
  for (const c of text) {
    if (c === '(' || c === '[') depth += 1;
    if (c === ')' || c === ']') depth -= 1;
    if (c === at && !depth) out.push('');
    else out[out.length - 1] += c;
  }
  return out;
}

function atomTest(text) {
  const byPart = (at, join, next) => {
    const list = split(text, at);
    return list.length > 1 ? join(list.map((t) => atomTest(t))) : next();
  };
  return byPart(';', both, () => byPart(',', either, () => byPart('&', both, () => {
    const tests = [];
    let rest = text;
    while (rest) {
      const not = rest[0] === '!';
      if (not) rest = rest.slice(1);
      let test;
      let m;
      if (rest.startsWith('$(')) {
        let depth = 0;
        let i = 1;
        for (; i < rest.length; i += 1) {
          if (rest[i] === '(') depth += 1;
          if (rest[i] === ')') depth -= 1;
          if (!depth) break;
        }
        const inner = compile(rest.slice(2, i));
        test = (mol, a) => inner(mol, a);
        rest = rest.slice(i + 1);
      } else if ((m = /^#(\d+)/.exec(rest))) test = ((n) => (mol, a) => mol.atoms[a].number === n)(+m[1]);
      else if ((m = /^\^(\d)/.exec(rest))) throw new Error('SMARTS: hybridization is not supported');
      else if ((m = /^([DHXv])(\d*)/.exec(rest))) test = ((k, n) => (mol, a) => mol.atoms[a][k] === n)({ D: 'degree', H: 'hydrogens', X: 'connections', v: 'valence' }[m[1]], m[2] ? +m[2] : 1);
      else if ((m = /^([+-])(\d*)/.exec(rest))) test = ((n) => (mol, a) => mol.atoms[a].charge === n)((m[1] === '+' ? 1 : -1) * (m[2] ? +m[2] : 1) + 0);
      else if ((m = /^\*/.exec(rest))) test = () => true;
      else if ((m = /^(Cl|Br|Si|As|Se|[BCNOPSFI])/.exec(rest))) test = ((n) => (mol, a) => mol.atoms[a].number === n && !mol.atoms[a].aromatic)(NUMBER[m[1]]);
      else if ((m = /^A/.exec(rest))) test = (mol, a) => !mol.atoms[a].aromatic;
      else if ((m = /^a/.exec(rest))) test = (mol, a) => mol.atoms[a].aromatic;
      else if ((m = /^[bcnops]/.exec(rest))) test = ((n) => (mol, a) => mol.atoms[a].number === n && mol.atoms[a].aromatic)(NUMBER[m[0].toUpperCase()]);
      else throw new Error(`SMARTS: cannot read "${rest}"`);
      if (m) rest = rest.slice(m[0].length);
      const positive = test;
      tests.push(not ? (mol, a) => !positive(mol, a) : positive);
    }
    return both(tests);
  })));
}

function bondTest(text) {
  if (!text) return (b) => b.aromatic || b.order === 1;
  const part = (t) => {
    const tests = [];
    for (const [, not, c] of t.matchAll(/(!?)([-=#:~@])/g)) {
      const test = {
        '-': (b) => b.order === 1 && !b.aromatic, '=': (b) => b.order === 2 && !b.aromatic, '#': (b) => b.order === 3, ':': (b) => b.aromatic, '~': () => true, '@': (b) => b.ring,
      }[c];
      tests.push(not ? (b) => !test(b) : test);
    }
    return both(tests);
  };
  return both(text.split(';').map((t) => either(t.split(',').map(part))));
}

/** @returns {(mol, atom, second?) => number[]|null} the atoms of a match that starts at this atom, and goes on to the second if given */
export function compile(text) {
  const atoms = [];
  const bonds = []; // per atom: { to, test } to earlier atoms; the first one is walked along
  const branches = [];
  const rings = new Map();
  let prev = null;
  let bond = '';
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === '(') branches.push(prev);
    else if (c === ')') prev = branches.pop();
    else if (/\d/.test(c)) {
      if (rings.has(c)) {
        bonds[prev].push({ to: rings.get(c), test: bondTest(bond) });
        rings.delete(c);
      } else rings.set(c, prev);
      bond = '';
    } else if (/[-=#:~@!,;]/.test(c)) bond += c;
    else {
      let inner = /^(Cl|Br|Si|As|Se)/.exec(text.slice(i))?.[0] || c;
      let used = inner.length;
      if (c === '[') {
        let depth = 0;
        let j = i;
        do {
          if (text[j] === '[') depth += 1;
          if (text[j] === ']') depth -= 1;
          j += 1;
        } while (depth);
        inner = text.slice(i + 1, j - 1);
        used = j - i;
      }
      atoms.push(atomTest(inner));
      bonds.push(prev === null ? [] : [{ to: prev, test: bondTest(bond) }]);
      prev = atoms.length - 1;
      bond = '';
      i += used - 1;
    }
  }
  return (mol, start, second) => {
    const at = [start];
    const go = (n) => {
      if (n === atoms.length) return true;
      const [walk, ...closures] = bonds[n];
      for (const next of mol.near[at[walk.to]]) {
        if ((n === 1 && second !== undefined && next.to !== second) || at.includes(next.to) || !walk.test(next) || !atoms[n](mol, next.to)) continue;
        if (!closures.every((r) => mol.near[next.to].some((b) => b.to === at[r.to] && r.test(b)))) continue;
        at[n] = next.to;
        if (go(n + 1)) return true;
        at.length = n;
      }
      return false;
    };
    return atoms[0](mol, start) && go(1) ? at : null;
  };
}
