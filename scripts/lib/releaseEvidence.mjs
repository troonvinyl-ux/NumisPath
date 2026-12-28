import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

export const EXPECTED_BACKEND = 'https://iwgaqieyoahmcjfziwga.backend.onspace.ai';
export const sha256 = value => createHash('sha256').update(value).digest('hex');
/** Hash final build artifacts after all bundling transformations, not intermediate JS. */
export function hashWrittenReleaseAssets(directory,names){
 const root=resolve(directory),digests={};
 for(const name of new Set(names)){
  if(typeof name!=='string'||!/^[-\w./]+$/.test(name)||name.startsWith('/')||name.split('/').some(part=>part===''||part==='.'||part==='..'))throw new Error('Invalid release asset path');
  digests[name]=sha256(readFileSync(resolve(root,name)));
 }
 return digests;
}
export function sourceFingerprint(root) {
 const files = [];
 const walk = path => {
  if (!existsSync(path)) return;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
   const child = join(path, entry.name);
   if (entry.isDirectory()) walk(child); else if (entry.isFile()) files.push(child);
  }
 };
 for (const directory of ['src', 'public', 'scripts/lib', 'scripts/vite']) walk(join(root, directory));
 for (const file of ['index.html','seller.html','config/swish-seller-source.json', 'vite.config.ts', 'tailwind.config.ts', 'postcss.config.js', 'tsconfig.json', 'tsconfig.app.json', 'tsconfig.node.json', 'package.json', 'package-lock.json', 'scripts/build-numispath.mjs', 'config/swish-backend.json']) {
  if (existsSync(join(root, file))) files.push(join(root, file));
 }
 const hash = createHash('sha256');
 for (const file of files.sort((a, b) => relative(root, a).localeCompare(relative(root, b), 'en'))) {
  hash.update(relative(root, file).replaceAll('\\', '/') + '\0');
  hash.update(readFileSync(file)); hash.update('\0');
 }
 return hash.digest('hex');
}
export function createReleaseEvidence(root, buildKind = 'production', bundledAssets = {}) {
 const backend = JSON.parse(readFileSync(join(root, 'config/swish-backend.json'), 'utf8'));
 if (backend.origin !== EXPECTED_BACKEND || backend.connection !== 'direct' || backend.niche !== 'coins') throw new Error('Release must use the existing direct SWISH coin backend.');
 const engine = readFileSync(join(root, 'src/lib/pixelhoover/studio.ts'), 'utf8').match(/HOOVER_STUDIO_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1];
 const suffix = readFileSync(join(root, 'src/lib/localCoinPhoto.ts'), 'utf8').match(/PHOTO_PIPELINE_VERSION\s*=\s*HOOVER_STUDIO_VERSION\s*\+\s*['"]([^'"]+)['"]/)?.[1];
 if (!engine || !suffix) throw new Error('Unable to establish the packaged photo engine version.');
 let frontendRevision = null, worktreeDirty = null;
 try {
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  if (/^[a-f0-9]{40}$/.test(revision)) frontendRevision = revision;
  worktreeDirty = !!execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
 } catch { /* Exported workspaces may have no Git metadata; never invent a revision. */ }
 const fingerprint = sourceFingerprint(root);
 return { schemaVersion: 1, profile: 'numispath-workspace', buildKind, frontendRevision, worktreeDirty, sourceFingerprint: fingerprint, buildId: fingerprint.slice(0, 16), builtAt: new Date().toISOString(), backendOrigin: backend.origin, photoEngine: engine + suffix, bundledAssets };
}
export function validateReleaseMetadata(marker, expected) {
 const checks = [];
 const check = (name, passed) => checks.push({ name, passed: !!passed });
 check('Production workspace build', marker?.schemaVersion === 1 && marker?.profile === 'numispath-workspace' && marker?.buildKind === 'production');
 check('Existing SWISH backend', marker?.backendOrigin === EXPECTED_BACKEND);
 check('Current workspace fingerprint', /^[a-f0-9]{64}$/.test(marker?.sourceFingerprint || '') && marker?.sourceFingerprint === expected.sourceFingerprint && marker?.buildId === expected.buildId);
 check('Frontend revision agrees with available Git metadata', marker?.frontendRevision === expected.frontendRevision);
 check('Current photo engine', marker?.photoEngine === expected.photoEngine);
 const assets = marker?.bundledAssets;
 check('Has HTML, JavaScript and CSS integrity evidence', !!assets && typeof assets === 'object' && !Array.isArray(assets) && Object.prototype.hasOwnProperty.call(assets, 'index.html') && Object.keys(assets).some(name => name.endsWith('.js')) && Object.keys(assets).some(name => name.endsWith('.css')) && Object.entries(assets).every(([name, hash]) => !name.startsWith('/') && !name.split('/').some(part => part === '..' || part === '.' || part === '') && /^[\w./-]+$/.test(name) && typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash)));
 return checks;
}

