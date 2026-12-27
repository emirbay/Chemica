import { predict } from './nmr-model.js';

let database;
async function loadDatabase() {
  const response = await fetch(new URL('13c.json.gz', import.meta.url));
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some static servers already set Content-Encoding: gzip for .gz files.
  const stream = bytes[0] === 0x1f && bytes[1] === 0x8b
    ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')) : bytes;
  const levels = await new Response(stream).json();
  if (!Array.isArray(levels) || levels.length !== 5 || !levels[4]) throw new Error('Invalid carbon data');
  return levels;
}

self.onmessage = async ({ data: { id, input } }) => {
  try {
    database ??= loadDatabase().catch(() => {
      database = null;
      throw new Error('Could not load the ¹³C reference data. Check nmr/13c.json.gz and try again.');
    });
    self.postMessage({ id, result: predict(input, await database) });
  } catch (err) {
    self.postMessage({ id, error: err.message || 'Unable to predict this structure.' });
  }
};
