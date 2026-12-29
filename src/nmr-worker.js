import { validCarbonModel } from './carbon-ridge.js';
import { predict } from './nmr-model.js';
import { predictProtons } from './proton-model.js';

const databases = new Map();
async function loadDatabase(file) {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some static servers already set Content-Encoding: gzip for .gz files.
  const stream = bytes[0] === 0x1f && bytes[1] === 0x8b
    ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')) : bytes;
  const levels = await new Response(stream).json();
  if (file === '13c-ridge.json.gz') {
    if (!validCarbonModel(levels)) throw new Error('Invalid carbon ridge model');
    return levels;
  }
  if (file === '1h.json.gz') {
    if (levels?.nucleus !== '1H' || levels.version !== 3 || !Number.isFinite(levels.aromatic?.intercept)
        || !Object.keys(levels.aromatic?.coefficients || {}).length
        || !Object.keys(levels.solvents || {}).length || !Object.keys(levels.entries || {}).length) {
      throw new Error('Invalid proton data');
    }
    return levels;
  }
  if (!Array.isArray(levels) || levels.length !== 5 || !levels[4]) throw new Error('Invalid carbon data');
  return levels;
}

function database(file) {
  if (!databases.has(file)) {
    databases.set(file, loadDatabase(file).catch(() => {
      databases.delete(file);
      const nucleus = file === '1h.json.gz' ? '¹H' : '¹³C';
      throw new Error('Could not load the ' + nucleus + ' reference data. Check nmr/' + file + ' and try again.');
    }));
  }
  return databases.get(file);
}

self.onmessage = async ({ data: { id, input } }) => {
  try {
    if (input.nucleus === '1H') {
      self.postMessage({ id, result: predictProtons(input, await database('1h.json.gz')) });
      return;
    }
    const [levels, ridge] = await Promise.all([
      database('13c.json.gz'),
      input.hasFormalCharge ? null : database('13c-ridge.json.gz').catch(() => null),
    ]);
    const result = predict(input, levels, ridge);
    if (!input.hasFormalCharge && !ridge) {
      result.warnings.push('Using HOSE alone. Could not load nmr/13c-ridge.json.gz. Try again to enable ridge corrections.');
    }
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: err.message || 'Unable to predict this structure.' });
  }
};
