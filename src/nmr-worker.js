import { predict } from './nmr-model.js';
import { predictProtons } from './proton-model.js';

const databases = new Map();
async function loadDatabase(file, proton) {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some static servers already set Content-Encoding: gzip for .gz files.
  const stream = bytes[0] === 0x1f && bytes[1] === 0x8b
    ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')) : bytes;
  const levels = await new Response(stream).json();
  if (proton) {
    if (levels?.nucleus !== '1H' || levels.version !== 2 || !Object.keys(levels.solvents || {}).length || !Object.keys(levels.entries || {}).length) {
      throw new Error('Invalid proton data');
    }
    return levels;
  }
  if (!Array.isArray(levels) || levels.length !== 5 || !levels[4]) throw new Error('Invalid carbon data');
  return levels;
}

self.onmessage = async ({ data: { id, input } }) => {
  try {
    const proton = input.nucleus === '1H';
    const file = proton ? '1h.json.gz' : '13c.json.gz';
    if (!databases.has(file)) {
      databases.set(file, loadDatabase(file, proton).catch(() => {
        databases.delete(file);
        throw new Error('Could not load the ' + (proton ? '¹H' : '¹³C') + ' reference data. Check nmr/' + file + ' and try again.');
      }));
    }
    const model = proton ? predictProtons : predict;
    self.postMessage({ id, result: model(input, await databases.get(file)) });
  } catch (err) {
    self.postMessage({ id, error: err.message || 'Unable to predict this structure.' });
  }
};
