// Reproducible import of the carbon index used by nmr-predictor 1.2.0.
// Usage: node data/pack-nmr.mjs /path/to/nmrshiftdb2-13c.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const raw = readFileSync(process.argv[2]);
const hash = createHash('sha256').update(raw).digest('hex');
if (hash !== 'b7a8a0725fd62db6ac963d2e7d288d24992b846d01a83086639ded7ca7984188') {
  throw new Error('Unexpected carbon index. Review its source and format before replacing the pinned data.');
}
const levels = JSON.parse(raw);
// A one-atom match says only "carbon". Do not use it to predict a shift.
levels[0] = null;
let count = 0;
for (const records of levels.slice(1)) {
  for (const [code, { median, ncs, std }] of Object.entries(records)) {
    if (!Number.isFinite(median) || !Number.isInteger(ncs) || ncs < 1) throw new Error('Invalid record');
    records[code] = [Number(median.toFixed(2)), ncs, ncs > 1 && Number.isFinite(std) ? Number(std.toFixed(2)) : null];
    count++;
  }
}
const packed = gzipSync(JSON.stringify(levels), { level: 9 });
writeFileSync(new URL('nmr/13c.json.gz', import.meta.url), packed);
console.log(count, 'HOSE environments,', packed.length, 'bytes');
