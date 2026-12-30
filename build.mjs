import { build } from 'esbuild';
import { cp, mkdir, rm, readdir, readFile, writeFile } from 'node:fs/promises';

const out = 'dist';
const engine = 'node_modules/ketcher-standalone/dist/binaryWasm';
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/engine`, { recursive: true });
await mkdir(`${out}/js/client`, { recursive: true });
await mkdir(`${out}/gui/lib`, { recursive: true });

await build({
  entryPoints: { editor: 'src/editor.jsx' },
  bundle: true, format: 'esm', splitting: true, chunkNames: 'chunks/[name]-[hash]', outdir: `${out}/engine`, minify: true, target: 'es2022', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}', global: 'globalThis' },
  loader: { '.svg': 'dataurl', '.png': 'dataurl', '.woff': 'file', '.woff2': 'file', '.ttf': 'file', '.eot': 'file', '.sdf': 'text' },
  inject: ['src/shims.js'],
  legalComments: 'linked', logLevel: 'error',
});

// Keep the optional predictor and its data out of the main drawing bundle.
await cp('data/nmr', `${out}/nmr`, { recursive: true });
await cp('node_modules/openchemlib/LICENSE', `${out}/nmr/LICENSE-openchemlib.txt`);
await build({
  entryPoints: ['src/nmr-worker.js'], outfile: `${out}/nmr/worker.js`,
  bundle: true, format: 'esm', minify: true, target: 'es2022', legalComments: 'linked',
});

// Conformer generation and the force-field tables load only on a 3D request.
await build({
  entryPoints: ['src/conformer-worker.js'], outfile: `${out}/conformers/worker.js`,
  bundle: true, format: 'esm', minify: true, target: 'es2022', legalComments: 'linked',
});
// The worker includes precompiled trees. Also distribute the portable ONNX model.
await cp('data/conformers/ranker.onnx', `${out}/conformers/ranker.onnx`);
await cp('data/conformers/NOTICE.txt', `${out}/conformers/NOTICE.txt`);
await cp('node_modules/openchemlib/dist/resources.json', `${out}/conformers/resources.json`);
await cp('node_modules/openchemlib/LICENSE', `${out}/conformers/LICENSE-openchemlib.txt`);

const { version } = JSON.parse(await readFile('package.json', 'utf8'));
const client = { define: { CHEMICA_VERSION: JSON.stringify(version) }, bundle: true, minify: true, target: 'es2020', logLevel: 'error', entryPoints: ['src/chemica.js'] };
await build({ ...client, format: 'iife', outfile: `${out}/chemica.js` });
await build({ ...client, format: 'esm', outfile: `${out}/chemica.mjs` });

// The engine worker finds its .wasm next to itself; keep names as they are.
for (const f of await readdir(engine)) {
  if (/^(indigoWorker.*\.js|indigo-ketcher-\d.*\.wasm)$/.test(f)) await cp(`${engine}/${f}`, `${out}/engine/${f}`);
}
const html = await readFile('src/editor.html', 'utf8');
await writeFile(`${out}/editor.html`, html);
// Same file names as a Marvin JS installation, so existing <script>/<iframe> paths resolve.
await writeFile(`${out}/editorws.html`, html);
await cp(`${out}/chemica.js`, `${out}/js/client/client.js`);
await cp(`${out}/chemica.js`, `${out}/js/marvinjslauncher.js`);
await cp('src/origin.js', `${out}/js/origin.js`);
await writeFile(`${out}/gui/lib/promise-1.0.0.min.js`, '/* Promise is built into every supported browser. */\n');
await cp('node_modules/indigo-ketcher/LICENSE', `${out}/LICENSE-ketcher-indigo.txt`);
await cp('data/pka/NOTICE.txt', `${out}/NOTICE-pka.txt`);
await cp('rdkit-license.txt', `${out}/LICENSE-rdkit.txt`);
console.log('built', out);
