import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createReleaseEvidence, sourceFingerprint, sha256, validateReleaseMetadata, hashWrittenReleaseAssets, EXPECTED_BACKEND } from '../lib/releaseEvidence.mjs';
function fixture() {
 const root = mkdtempSync(join(tmpdir(), 'numispath-release-'));
 const write = (file, value) => { mkdirSync(join(root, file, '..'), { recursive: true }); writeFileSync(join(root, file), value); };
 write('config/swish-backend.json', JSON.stringify({ origin: EXPECTED_BACKEND, connection: 'direct', niche: 'coins' }));
 write('src/lib/pixelhoover/studio.ts', "export const HOOVER_STUDIO_VERSION='test-engine';");
 write('src/lib/localCoinPhoto.ts', "export const PHOTO_PIPELINE_VERSION = HOOVER_STUDIO_VERSION + ' / studio-auto';");
 return { root, write, dispose: () => rmSync(root, { recursive: true, force: true }) };
}
test('fingerprints source changes but never include .env or dist', () => {
 const f = fixture();
 try {
  const first = sourceFingerprint(f.root);
  f.write('.env', 'PRIVATE_SECRET=not-public'); f.write('dist/index.html', 'generated');
  assert.equal(sourceFingerprint(f.root), first);
  f.write('src/App.tsx', 'new workspace code'); assert.notEqual(sourceFingerprint(f.root), first);
  const next = sourceFingerprint(f.root); f.write('scripts/build-numispath.mjs', 'workspace builder'); assert.notEqual(sourceFingerprint(f.root), next);
  const built = sourceFingerprint(f.root); f.write('tsconfig.app.json', '{}'); assert.notEqual(sourceFingerprint(f.root), built);
 } finally { f.dispose(); }
});
test('release metadata records source-derived engine and rejects development or stale markers', () => {
 const f = fixture();
 try {
  const expected = createReleaseEvidence(f.root, 'production', { 'index.html': sha256('html'), 'assets/app.js': sha256('js'), 'assets/app.css': sha256('css') });
  assert.equal(expected.photoEngine, 'test-engine / studio-auto');
  assert.equal(expected.frontendRevision, null); assert.equal(expected.worktreeDirty, null);
  assert(validateReleaseMetadata(expected, expected).every(check => check.passed));
  for (const patch of [{ buildKind: 'development' }, { backendOrigin: 'https://wrong.example' }, { sourceFingerprint: 'old' }, { photoEngine: 'old-engine' }, { frontendRevision: 'invented' }, { bundledAssets: { 'assets/app.js': sha256('js'), 'assets/app.css': sha256('css') } }, { bundledAssets: { '../secret.js': sha256('js') } }]) {
   assert(validateReleaseMetadata({ ...expected, ...patch }, expected).some(check => !check.passed));
  }
 } finally { f.dispose(); }
});
test('release build cannot silently switch to another backend', () => {
 const f = fixture();
 try { f.write('config/swish-backend.json', JSON.stringify({ origin: 'https://wrong.example', connection: 'direct', niche: 'coins' })); assert.throws(() => createReleaseEvidence(f.root), /existing direct SWISH/); }
 finally { f.dispose(); }
});
test('release workflow builds this workspace and supplies verification and browser smoke tests', () => {
 const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
 const workflow = read('.github/workflows/web-checks.yml');
 assert.match(workflow, /npx vite build/); assert.match(workflow, /node scripts\/verify-launch.mjs/);
 assert.match(workflow, /launch-playwright.config.mjs/);
 const checklist = read('src/pages/LiveChecklist.tsx');
 assert.match(checklist, /verifiedDefaults:Progress = \{\}/); assert.doesNotMatch(checklist, /97\.31%|entry-1':true|all eight real photo outlines restored/);
 assert.match(read('vite.config.ts'), /import \{ numispathAssets \} from '\.\/scripts\/vite\/numispathAssets'/);
 assert.match(read('scripts/build-numispath.mjs'), /await build\(config\)/);
 assert.doesNotMatch(read('scripts/build-numispath.mjs'), /git.*fetch|readFileSync|applyCollectorPortal/);
 assert.match(read('scripts/launch-playwright.config.mjs'), /vite preview/);
 assert.match(read('scripts/launch-playwright.config.mjs'), /cwd: fileURLToPath\(new URL\('\.\.\/',import.meta.url\)\)/);
});

test('written-asset hashing covers late bundle transformations and fails closed on missing or invalid paths',()=>{
 const f=fixture();
 try{
  f.write('dist/assets/app.js','late transformed bytes');
  f.write('dist/index.html','html');
  const hashes=hashWrittenReleaseAssets(join(f.root,'dist'),['index.html','assets/app.js','assets/app.js']);
  assert.deepEqual(hashes,{'index.html':sha256('html'),'assets/app.js':sha256('late transformed bytes')});
  assert.notEqual(hashes['assets/app.js'],sha256('intermediate bytes'));
  assert.throws(()=>hashWrittenReleaseAssets(join(f.root,'dist'),['missing.js']),/ENOENT/);
  assert.throws(()=>hashWrittenReleaseAssets(join(f.root,'dist'),['../.env']),/Invalid release asset path/);
 }finally{f.dispose();}
 assert.match(readFileSync(new URL('../../scripts/vite/numispathAssets.ts',import.meta.url),'utf8'),/writeBundle:[\s\S]*hashWrittenReleaseAssets/);
});
