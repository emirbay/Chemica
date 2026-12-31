import { assignCarbons } from './carbon-assignment.js';
import { swapProtons } from './proton-swaps.js';

// Peak lists contain positions only. Keep original indices even for equal shifts.
export const peakLimit = 512;
export const listLimit = 128 * 1024;
export const defaultTolerance = { '1H': 0.5, '13C': 5 };
const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function shift(value, line) {
  if (!Number.isFinite(value) || Math.abs(value) > 1000) {
    throw new RangeError('Expected a shift from −1000 to 1000 ppm on line ' + line + '.');
  }
  return value;
}

// Single-line CSV fields, including quoted labels with embedded commas.
function fields(line, separator, n) {
  if (!separator) return line.split(/\s+/);
  const out = [];
  let value = '', quoted = false, closed = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c !== '"') value += c;
      else if (line[i+1] === '"') { value += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === separator) {
      out.push(value.trim());
      value = '';
      closed = false;
    } else if (c === '"' && !value.trim() && !closed) quoted = true;
    else if (c === '"' || (closed && c.trim())) throw new Error('Invalid quotes on line ' + n + '.');
    else value += c;
  }
  if (quoted) throw new Error('Unclosed quote on line ' + n + '.');
  return [...out, value.trim()];
}

function peaks(input, nucleus) {
  const out = [];
  const add = (value, line) => {
    if (out.length >= peakLimit) throw new RangeError('Use at most ' + peakLimit + ' measured peaks.');
    out.push(shift(value, line));
  };
  if (Array.isArray(input)) {
    for (const value of input) add(value, out.length + 1);
  } else {
    if (typeof input !== 'string' || input.length > listLimit) throw new Error('Provide a short ppm list or an array of numbers.');
    const lines = input.split(/\r\n?|\n/).map((s,i) => [s.trim(), i+1]).filter(([s]) => s && !s.startsWith('#'));
    let header, column, isotope, separator;
    for (const [line, n] of lines) {
      const sep = header ? separator : ['\t',';',','].find(s => line.includes(s));
      const row = fields(line, sep, n);
      if (!header && !out.length) {
        const labels = row.map(s => s.toLowerCase().replace(/[\s_()\-]/g, ''));
        const matches = labels.map(s => /^(?:ppm|δ|shift|chemicalshift|delta|observed|experimental|measured)(?:ppm)?$/.test(s));
        column = matches.indexOf(true);
        if (column !== -1) {
          if (matches.filter(Boolean).length > 1) throw new Error('Choose one measured ppm column.');
          header = labels;
          isotope = labels.indexOf('nucleus');
          separator = sep;
          continue;
        }
      }
      if (header) {
        if (row.length !== header.length) throw new Error('Column count changed on line ' + n + '.');
        if (isotope >= 0 && row[isotope].toUpperCase().replaceAll('¹','1').replaceAll('³','3').replace(/\^/g,'') !== nucleus) {
          throw new Error('Line ' + n + ' does not match the selected nucleus.');
        }
      } else if (lines.length > 1 && row.length > 1) {
        throw new Error('For multiple columns include a ppm header. Otherwise use one shift per line or a single row.');
      }
      for (const raw of header ? [row[column]] : row) {
        const value = raw.replace(/^−/, '-');
        if (!number.test(value)) throw new Error('Invalid shift on line ' + n + '. Use decimal points and a ppm column for tables.');
        add(Number(value), n);
      }
    }
  }
  if (!out.length) throw new Error('Enter at least one measured shift in ppm.');
  return out;
}

const within = (a,b,t) => Math.abs(a-b) <= t + 1e-12;

// In one dimension uncrossing two legal pairs preserves the tolerance and
// cannot increase summed absolute error. Optimize sorted prefixes, preferring
// more pairs first, then lower cost. Forced rows are removed before sorting.
function assignByDistance(rows, measured, used, tolerance) {
  const free = rows.filter(r => !r.manual).sort((a,b) => a.predicted - b.predicted);
  const indices = measured.map((_,i) => i).filter(i => !used.has(i)).sort((a,b) => measured[a] - measured[b]);
  const stride = indices.length + 1;
  const step = new Uint8Array((free.length + 1) * stride);
  const count = new Uint16Array(stride), cost = new Float64Array(stride);
  const candidates = new Uint16Array(measured.length);
  for (let i = 1; i <= free.length; i++) {
    const row = free[i-1];
    let prevCount = 0, prevCost = 0;
    for (let j = 1; j < stride; j++) {
      const cell = i * stride + j, k = indices[j-1];
      const topCount = count[j], topCost = cost[j];
      if (count[j-1] > topCount || (count[j-1] === topCount && cost[j-1] < topCost)) {
        count[j] = count[j-1];
        cost[j] = cost[j-1];
        step[cell] = 1;
      }
      if (within(row.predicted, measured[k], tolerance)) {
        row.candidates.push(k);
        candidates[k]++;
        const next = prevCost + Math.abs(row.predicted - measured[k]);
        if (prevCount + 1 > count[j] || (prevCount + 1 === count[j] && next < cost[j])) {
          count[j] = prevCount + 1;
          cost[j] = next;
          step[cell] = 2;
        }
      }
      prevCount = topCount;
      prevCost = topCost;
    }
  }
  let i = free.length, j = indices.length;
  while (i && j) {
    const move = step[i * stride + j];
    if (move === 2) {
      free[--i].peakIndex = indices[--j];
      used.add(indices[j]);
    } else if (move === 1) j--;
    else i--;
  }
  for (const row of free) {
    row.ambiguous = row.candidates.length > 1 || row.candidates.some(k => candidates[k] > 1);
  }
}

/** Compare a predictNMR result with peak centres. Overrides map zero-based
 * signal indices to original peak indices, or null to keep a row unassigned. */
export function compareNMR(result, input, { tolerance = defaultTolerance[result?.nucleus], overrides = {}, matching = 'adaptive' } = {}) {
  if (matching !== 'adaptive' && matching !== 'distance') throw new RangeError('Choose adaptive or distance matching.');
  const { nucleus, signals } = result || {};
  if (!['1H','13C'].includes(nucleus) || !Array.isArray(signals) || signals.length > peakLimit) {
    throw new TypeError('Provide a ¹H or ¹³C prediction with up to ' + peakLimit + ' signals.');
  }
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 1000) throw new RangeError('Use a tolerance between 0 and 1000 ppm.');
  const measured = peaks(input, nucleus);
  const used = new Set();
  const rows = signals.map(({ atoms, ppm, id, type, unresolved, unordered }, signalIndex) => {
    if (!Number.isFinite(ppm) || !Array.isArray(atoms) || !atoms.every(Number.isInteger)) throw new TypeError('Invalid predicted signal.');
    return { signalIndex, atoms: [...atoms], id, type, unresolved: !!unresolved, unordered: !!unordered,
      predicted: ppm, peakIndex: null, manual: false, ambiguous: false, candidates: [] };
  });
  for (const [i,k] of Object.entries(overrides)) {
    if (!/^(0|[1-9]\d*)$/.test(i) || !rows[i] || (k !== null && (!Number.isInteger(k) || k < 0 || k >= measured.length))) {
      throw new RangeError('Invalid signal or measured peak index.');
    }
    if (k !== null && used.has(k)) throw new Error('A measured peak can only be assigned once.');
    if (k !== null) used.add(k);
    rows[i].manual = true;
    rows[i].peakIndex = k;
  }
  assignByDistance(rows, measured, used, tolerance);
  for (const r of rows) r.distancePeakIndex = r.peakIndex;
  if (matching === 'adaptive') {
    if (nucleus === '13C') assignCarbons(rows, signals, measured, used);
    else swapProtons(rows, signals, measured);
  }
  let absolute = 0, squares = 0;
  for (const row of rows) {
    row.reassigned = row.peakIndex !== row.distancePeakIndex;
    row.observed = row.peakIndex === null ? null : measured[row.peakIndex];
    row.delta = row.observed === null ? null : row.predicted - row.observed;
    row.outside = row.observed !== null && !within(row.predicted, row.observed, tolerance);
    if (row.delta !== null) {
      absolute += Math.abs(row.delta);
      squares += row.delta ** 2;
    }
  }
  const matched = used.size;
  return { nucleus, solvent: result.solvent, tolerance, measured, rows, matched,
    matching, reassigned: rows.filter(r => r.reassigned).length,
    missing: rows.length - matched, extra: measured.map((_,k) => k).filter(k => !used.has(k)),
    ambiguous: rows.filter(r => r.ambiguous && r.peakIndex !== null).length,
    omitted: (result.unmatched?.length || 0) + (result.exchangeable?.length || 0),
    mae: matched ? absolute / matched : null, rmse: matched ? Math.sqrt(squares / matched) : null };
}

// Only model-generated labels and numeric indices go into the report.
export function comparisonCSV(c) {
  const lines = [['nucleus','requested_solvent','signal','atom_ids','predicted_ppm','peak','measured_ppm','delta_ppm',
    'assignment','ambiguous','outside_tolerance','pair','tied','tolerance_ppm','matched','missing','extra','omitted_groups','mae_ppm','rmse_ppm','matching','reassigned','distance_peak','distance_ppm']];
  const append = (values, row) => {
    const k = row?.distancePeakIndex;
    lines.push([c.nucleus,c.solvent,...values,c.tolerance,c.matched,c.missing,c.extra.length,c.omitted,c.mae,c.rmse,
      c.matching,row?.reassigned,k == null ? '' : k+1,k == null ? '' : c.measured[k]]);
  };
  for (const r of c.rows) append([r.signalIndex+1,r.atoms.join(' '),r.predicted,r.peakIndex === null ? '' : r.peakIndex+1,
    r.observed,r.delta?.toFixed(6),r.manual ? (r.observed === null ? 'excluded' : 'manual') : r.observed === null ? 'missing' : 'auto',
    r.ambiguous,r.outside,r.unordered,r.unresolved],r);
  for (const k of c.extra) append(['','','',k+1,c.measured[k],'','extra','','','','']);
  return lines.map(row => row.join(',')).join('\n') + '\n';
}
