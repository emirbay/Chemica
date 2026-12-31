// Bounded decoder for a single processed, real 1D NMR channel.
export const spectrumBytes = 16 * 1024 * 1024;
const pointLimit = 1024 * 1024;
const compact = text => text.toUpperCase().replace(/[\s._-]/g, '');
const numeric = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;
const bad = message => { throw new Error(message); };
function number(raw, label) {
  if (!numeric.test(raw) || !Number.isFinite(+raw)) bad('Missing or invalid JCAMP ' + label + '.');
  return +raw;
}

function blocks(text) {
  // Ignore peak tables, atom assignments and instrument parameters. Never
  // substitute a supplied peak table for a trace or a detection result.
  const list = [];
  let block, table;
  let records = 0;
  for (const [raw] of text.matchAll(/[^\r\n]+/g)) {
    if (++records > pointLimit + 16384) bad('Too many lines in the JCAMP file.');
    const line = raw.split('$$',1)[0].trim();
    if (!line) continue;
    if (!line.startsWith('##')) {
      if (table) table.lines.push(line);
      continue;
    }
    table = null;
    const pos = line.indexOf('=');
    if (pos < 0) continue;
    const name = compact(line.slice(2,pos)), value = line.slice(pos+1).trim();
    if (name === 'TITLE') {
      if (list.length >= 256) bad('Too many blocks in the JCAMP file.');
      block = { title:value.slice(0,150), headers:Object.create(null), tables:[] };
      list.push(block);
    }
    if (!block) continue;
    if (name === 'END') { block.end = true; block = null; continue; }
    if (name === 'XYDATA' || name === 'XYPOINTS' || name === 'DATATABLE') {
      table = { format:value.toUpperCase().replace(/\s/g, ''), lines:[] };
      if (block.tables.length > 32) bad('Too many tables in the JCAMP file.');
      block.tables.push(table);
    } else if (!name.startsWith('$')) {
      if (name==='NUMDIM' && +value>1) bad('Only processed 1D spectra can be opened.');
      if (/^(?:DATA(?:TYPE|CLASS)|NUMDIM|NDIMS|OBSERVE(?:NUCLEUS|FREQUENCY)|NTUPLES|SYMBOL|VARDIM|UNITS|FACTOR|FIRST|LAST|XUNITS|[XY]FACTOR|FIRSTX|LASTX|DELTAX|NPOINTS|SHIFTREFERENCE)$/.test(name)) {
        block.headers[name] = value;
      }
    }
  }
  return list;
}

// AFFN and packed signed numbers, plus ASDF pseudo-digits. A DIF line
// repeats the previous ordinate as an absolute checkpoint on the next line.
const sqz = '@ABCDEFGHI', dif = '%JKLMNOPQR', dup = ' STUVWXYZs';
const decimal = /[+-]?(?:\d+\.?\d*|\.\d+)/y;
const exp = /[eE][+-]?\d+/y;
function decode(lines, count, first, last, xf, yf, pairs) {
  const x = new Float64Array(count), y = new Float64Array(count);
  const step = (last-first)/(count-1);
  let n = 0, prev = 0, difference = false, roundedAxis = false;
  const put = (v, axis) => {
    if (n >= count) bad('JCAMP contains more points than declared.');
    x[n] = pairs ? axis * xf : first + step*n;
    y[n] = v * yf;
    if (!Number.isFinite(x[n]) || !Number.isFinite(y[n]) || Math.abs(y[n]) > 1e100) bad('Invalid JCAMP point.');
    prev = v;
    n++;
  };
  for (const line of lines) {
    let i = 0, column = 0, axis, lastValue, lastKind;
    const check = difference;
    // A compressed pseudo-digit E adjacent to the x integer is not
    // an exponent. Scientific notation in uncompressed tables is allowed.
    const compressed = check || /[@A-DF-Za-df-z%]/.test(line) ||
      (!pairs && /^[+-]?\d+[eE]\d+$/.test(line));
    while (i < line.length) {
      const char = line[i];
      if (/[\s,;]/.test(char)) { i++; continue; }
      let value, kind = 'absolute';
      if (/[+\d.-]/.test(char)) {
        decimal.lastIndex = i;
        const match = decimal.exec(line);
        if (!match) bad('Invalid number in the JCAMP trace.');
        const start = i;
        i = decimal.lastIndex;
        if (!compressed && /[eE]/.test(line[i] || '')) {
          exp.lastIndex = i;
          if (exp.test(line)) i = exp.lastIndex;
        }
        value = +line.slice(start,i);
      } else {
        const upper = char.toUpperCase();
        let digit = sqz.indexOf(upper);
        if (dup.includes(char)) { kind = 'repeat'; digit = dup.indexOf(char); }
        else if (dif.includes(upper)) { kind = 'difference'; digit = dif.indexOf(upper); }
        if (digit < 0 || pairs || !column) bad('Invalid or unsupported JCAMP encoding.');
        const start = ++i;
        while (i < line.length && line[i] >= '0' && line[i] <= '9') i++;
        value = Number(digit + line.slice(start,i));
        if (kind !== 'repeat' && char !== upper) value = -value;
      }
      if (!Number.isFinite(value)) bad('Invalid JCAMP data value.');
      if (pairs) {
        if (column++ % 2) put(value,axis);
        else axis = value;
        continue;
      }
      if (!column++) {
        // Some exporters round x checkpoints to whole stored units.
        const expected = first + step*(n-Number(check));
        const drift = Math.abs(value*xf - expected);
        const rounding = Math.abs(xf)*.51 + 1e-6;
        if (drift > rounding + Math.abs(step)*.51) roundedAxis = true;
        if (drift > rounding + Math.abs(step)*(n === 0 ? .51 : 3)) {
          bad('JCAMP x checkpoint does not agree with the axis.');
        }
        continue;
      }
      if (column === 2) {
        if (kind !== 'absolute') bad('Expected an absolute ordinate at the start of each JCAMP row.');
        if (check) {
          if (value !== prev) bad('JCAMP difference checkpoint failed.');
          difference = false;
          lastKind = kind;
          lastValue = value;
          continue;
        }
      }
      if (kind === 'repeat') {
        if (!lastKind || lastKind === 'repeat' || value < 1 || value > count-n+1) bad('Invalid JCAMP repeat count.');
        for (let k=1; k<value; k++) put(difference ? prev+lastValue : lastValue);
      } else {
        difference = kind === 'difference';
        put(difference ? prev+value : value);
        lastValue = value;
      }
      lastKind = kind;
    }
    if (column < 2 || (pairs && column % 2)) bad('Incomplete JCAMP row.');
  }
  if (n !== count) bad('JCAMP point count differs from NPOINTS.');
  return { x,y,roundedAxis };
}

/** Parse text into descending ppm positions and scaled, signed ordinates. */
export function readNMR(text, { nucleus:requested } = {}) {
  if (typeof text !== 'string' || text.length > spectrumBytes || !text.trim() || (text.length > spectrumBytes/3 && new TextEncoder().encode(text).length > spectrumBytes)) bad('Choose a JCAMP-DX text file up to 16 MiB.');
  if (requested != null && !['1H','13C'].includes(requested)) bad('Select ¹H or ¹³C.');
  const data = blocks(text);
  const spectra = data.filter(b => b.tables.length && compact(b.headers.DATATYPE || '') === 'NMRSPECTRUM');
  if (!spectra.length) bad('Expected a processed 1D NMR spectrum. FIDs, 2D spectra and peak tables alone cannot be opened.');
  const channels = spectra.map(b => {
    const name = compact(b.headers.OBSERVENUCLEUS || '').replace(/[<>^]/g,'').replaceAll('¹','1').replaceAll('³','3');
    return { ...b, nucleus:name || requested };
  });
  const candidates = requested ? channels.filter(b => b.nucleus === requested) : channels;
  if (!candidates.length) bad('Spectrum nucleus does not match the selected tab. Switch to the matching nucleus.');
  if (candidates.length !== 1) bad('Select a single processed spectrum per nucleus.');
  const {title, headers:h, tables, nucleus, end} = candidates[0];
  if (!['1H','13C'].includes(nucleus)) bad('Missing or unsupported nucleus. Choose ¹H or ¹³C.');
  if (!end) bad('Incomplete JCAMP spectrum. Missing END.');
  if (h.DATACLASS && !['XYDATA','XYPOINTS','NTUPLES'].includes(compact(h.DATACLASS))) bad('Unsupported JCAMP data class.');
  if ((h.NUMDIM && number(h.NUMDIM,'NUMDIM') !== 1) || (h.NDIMS && number(h.NDIMS,'NDIMS') !== 1)) {
    bad('Expected a single 1D spectrum.');
  }
  const real = tables.filter(t => !t.format.startsWith('(X++(I..I))'));
  if (real.length !== 1 || tables.length > 2) bad('Expected a single real 1D channel.');
  const {format, lines} = real[0];
  const pairs = format.startsWith('(XY..XY)');
  if (!pairs && !/^\(X\+\+\(([YR])\.\.\1\)\)/.test(format)) bad('Unsupported JCAMP data layout.');
  if (h.NTUPLES) {
    const list = label => (h[label] || '').split(',').map(s => s.trim());
    const symbols = list('SYMBOL');
    const yi = symbols.indexOf(format.startsWith('(X++(R') ? 'R' : 'Y');
    if (symbols[0] !== 'X' || yi < 1 || list('VARDIM')[0] !== list('VARDIM')[yi]) bad('Expected a 1D real NTUPLES channel.');
    h.XUNITS = list('UNITS')[0];
    h.XFACTOR = list('FACTOR')[0];
    h.YFACTOR = list('FACTOR')[yi];
    h.FIRSTX = list('FIRST')[0];
    h.LASTX = list('LAST')[0];
    h.NPOINTS = list('VARDIM')[0];
  }
  const count = number(h.NPOINTS,'NPOINTS');
  if (!Number.isInteger(count) || count < 2 || count > pointLimit) bad('Use a spectrum with 2 to 1,048,576 points.');
  const units = compact(h.XUNITS || '');
  if (!['PPM','HZ'].includes(units)) bad('Use a ppm or Hz axis.');
  const frequency = h.OBSERVEFREQUENCY ? number(h.OBSERVEFREQUENCY,'observe frequency') : null;
  if ((units === 'HZ' || frequency != null) && !(frequency > 0)) bad('Hz axes require a positive observe frequency in MHz.');
  const xf = number(h.XFACTOR ?? '1','XFACTOR'), yf = number(h.YFACTOR ?? '1','YFACTOR');
  if (!xf || !yf) bad('JCAMP scale factors cannot be zero.');
  const first = pairs ? 0 : number(h.FIRSTX,'FIRSTX');
  const last = pairs ? 0 : h.LASTX == null ? first + number(h.DELTAX,'DELTAX')*(count-1) : number(h.LASTX,'LASTX');
  const {x,y,roundedAxis} = decode(lines,count,first,last,xf,yf,pairs);
  const divisor = units === 'HZ' ? frequency : 1;
  let offset = 0;
  if (h.SHIFTREFERENCE) {
    const parts = h.SHIFTREFERENCE.split(',').map(s => s.trim());
    const point = number(parts[2],'reference point')-1;
    if (!Number.isInteger(point) || point < 0 || point >= count) bad('Reference point outside the measured data.');
    offset = number(parts[3],'reference ppm') - x[point]/divisor;
  }
  const ascending = x[0] < x[count-1];
  for (let i=0; i<count; i++) {
    x[i] = x[i]/divisor + offset;
    if (!Number.isFinite(x[i]) || Math.abs(x[i]) > 1000 || (i && (ascending ? x[i] <= x[i-1] : x[i] >= x[i-1]))) {
      bad('Invalid or non-monotonic ppm axis.');
    }
  }
  if (ascending) { x.reverse(); y.reverse(); }
  if (x[0]-x[count-1] < 1e-6) bad('Invalid chemical shift range.');
  return { title, nucleus, frequency, units, offset, x, y, roundedAxis, assumedNucleus:!h.OBSERVENUCLEUS };
}
