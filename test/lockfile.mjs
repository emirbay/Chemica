// "npm ci" on another system needs that system's build tool in the lockfile.
import { readFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const { packages } = read('package-lock.json');
const pkg = read('package.json');
const bad = [];
for (const p of ['darwin-arm64', 'darwin-x64', 'linux-x64', 'linux-arm64', 'win32-x64', 'win32-arm64'])
  if (!packages[`node_modules/@esbuild/${p}`]) bad.push(`missing @esbuild/${p}`);
for (const [path, info] of Object.entries(packages))
  for (const n of Object.keys(info.optionalDependencies || {}))
    if (!packages[`${path}/node_modules/${n}`] && !packages[`node_modules/${n}`]) bad.push(`missing ${n} (for ${path || 'chemica'})`);
if (JSON.stringify(packages[''].devDependencies) !== JSON.stringify(pkg.devDependencies) || packages[''].version !== pkg.version) bad.push('package.json and package-lock.json differ; run npm install');
console.log(bad.length ? bad.join('\n') : 'lockfile covers macOS, Windows and Linux');
process.exit(bad.length ? 1 : 0);
