import { Resources } from 'openchemlib';
import { generate } from './conformer-model.js';

self.onmessage = async ({ data }) => {
  try {
    await Resources.registerFromUrl(new URL('resources.json', import.meta.url).href);
  } catch {
    self.postMessage({ error: 'Cannot load conformers/resources.json. Check the deployment and try again.' });
    return;
  }
  try {
    self.postMessage({ result: generate(data) });
  } catch (err) {
    self.postMessage({ error: err.message || 'Could not generate 3D coordinates for this molecule.' });
  }
};
