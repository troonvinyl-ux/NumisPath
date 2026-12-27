import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createReleaseEvidence, sha256, EXPECTED_BACKEND } from '../lib/releaseEvidence.mjs';
const verifier = fileURLToPath(new URL('../verify-launch.mjs', import.meta.url));
function fixture(t) {
 const root = mkdtempSync(join(tmpdir(), 'numispath-verify-'));
 t.after(() => rmSync(root, { recursive: true, force: true }));
 const write = (file, value) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), value); };
 write('config/swish-backend.json', JSON.stringify({ origin: EXPECTED_BACKEND, connection: 'direct', niche: 'coins' }));
 write('src/lib/pixelhoover/studio.ts', "export const HOOVER_STUDIO_VERSION='fixture';");
 write('src/lib/localCoinPhoto.ts', "export const PHOTO_PIPELINE_VERSION = HOOVER_STUDIO_VERSION + ' / studio-auto';");
 const assets = {
  'index.html': '<html><head><link rel="manifest" href="/manifest.webmanifest"/><link rel="icon" href="/numispath-icon.svg"/></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>',
  'seller.html': '<html><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>',
  'assets/app.js': 'console.log("fixture")', 'assets/app.css': 'body{}',
  'manifest.webmanifest': '{}', 'numispath-icon.svg': '<svg/>',
  '_redirects': '/* /index.html 200\n',
  '_headers': '/*\n Permissions-Policy: camera=(self)\n/numispath-source.json\n Cache-Control: no-store\n',
  'robots.txt': ['/seller.html', '/app', '/studio', '/auth', '/register', '/login', '/transfer', '/status', '/live'].map(path => 'Disallow: ' + path).join('\n'),
  'sitemap.xml': '<loc>https://numispath.com/tools</loc>',
 };
 for (const [file, body] of Object.entries(assets)) write('dist/' + file, body);
 const marker = createReleaseEvidence(root, 'production', Object.fromEntries(Object.entries(assets).map(([file, body]) => [file, sha256(body)])));
 const save = () => write('dist/numispath-source.json', JSON.stringify(marker));
 save();
 write('dist/photo-engine.json', JSON.stringify({ buildId: marker.buildId, photoEngine: marker.photoEngine, profile: marker.profile, revision: marker.frontendRevision, processing: 'on-device' }));
 const run = (...args) => spawnSync(process.execPath, [verifier, ...args], { cwd: root, encoding: 'utf8', timeout: 15000 });
 return { write, marker, save, run };
}
test('local verification accepts a matching built workspace without requiring Git metadata', t => {
 const f = fixture(t), result = f.run();
 assert.equal(result.status, 0, result.stdout + result.stderr);
 assert.match(result.stdout, /PASS Local asset integrity: index.html/);
 assert.match(result.stdout, /Build integrity only/);
});
test('verification fails closed when a hashed JavaScript asset changes', t => {
 const f = fixture(t); f.write('dist/assets/app.js', 'tampered');
 const result = f.run(); assert.equal(result.status, 1); assert.match(result.stdout, /FAIL Local asset integrity: assets\/app.js/);
});
test('verification rejects stale source and development markers', t => {
 const f = fixture(t); f.write('src/App.tsx', 'changed after build');
 assert.equal(f.run().status, 1);
 const g = fixture(t); g.marker.buildKind = 'development'; g.save();
 assert.equal(g.run().status, 1);
});
test('verification refuses missing HTML evidence and path traversal', t => {
 const f = fixture(t); delete f.marker.bundledAssets['index.html']; f.save();
 assert.equal(f.run().status, 1);
 const g = fixture(t); g.marker.bundledAssets['../outside.js'] = sha256('not permitted'); g.save();
 const result = g.run(); assert.equal(result.status, 1); assert.match(result.stdout, /FAIL Has HTML, JavaScript and CSS integrity evidence/);
});
test('HTTP targets are rejected before sending any live requests', t => {
 const f = fixture(t), result = f.run('--url=http://example.test');
 assert.equal(result.status, 1); assert.match(result.stdout, /Live verification requires an HTTPS URL/);
});
