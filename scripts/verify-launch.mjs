import { existsSync, readFileSync } from 'node:fs';
import { resolve, relative, sep, isAbsolute } from 'node:path';
import { createReleaseEvidence, sha256, validateReleaseMetadata } from './lib/releaseEvidence.mjs';

const root = process.cwd();
const dist = resolve(root, process.argv.find(arg => arg.startsWith('--dist='))?.slice(7) || 'dist');
const checks = [];
const check = (name, passed) => checks.push({ name, passed: !!passed });
const read = file => existsSync(resolve(dist, file)) ? readFileSync(resolve(dist, file), 'utf8') : '';
const entryScripts = html => [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.js)["']/g)].map(match => match[1]);
const sameAssets = (a, b) => JSON.stringify(Object.entries(a).sort(([a], [b]) => a.localeCompare(b))) === JSON.stringify(Object.entries(b).sort(([a], [b]) => a.localeCompare(b)));
async function inspect() {
 const marker = JSON.parse(read('numispath-source.json') || '{}');
 checks.push(...validateReleaseMetadata(marker, createReleaseEvidence(root)));
 if (checks.some(item => !item.passed)) return;
 if (marker.worktreeDirty !== false || !marker.frontendRevision) console.warn('NOTE: A clean Git revision is not established. Fingerprint and asset checks are not proof of an approved GitHub/deployed revision.');
 for (const [file, hash] of Object.entries(marker.bundledAssets)) {
  const path = resolve(dist, file), offset = relative(dist, path);
  const safe = !isAbsolute(offset) && offset !== '..' && !offset.startsWith('..' + sep);
  check('Local asset integrity: ' + file, safe && existsSync(path) && sha256(readFileSync(path)) === hash);
 }
 const html = read('index.html'), scripts = entryScripts(html);
 const seller=read('seller.html'),sellerScripts=entryScripts(seller);
 check('Shared seller entry built',sellerScripts.length>0&&sellerScripts.every(src=>src.startsWith('/assets/')&&Object.prototype.hasOwnProperty.call(marker.bundledAssets,src.slice(1)))&&!seller.includes('/src/sellerMain.tsx'));
 check('Built entry, not development source', scripts.length > 0 && scripts.every(src => src.startsWith('/assets/') && Object.prototype.hasOwnProperty.call(marker.bundledAssets, src.slice(1))) && !html.includes('/src/main.tsx'));
 check('Manifest and favicon connected', html.includes('/manifest.webmanifest') && html.includes('/numispath-icon.svg') && !!read('manifest.webmanifest') && !!read('numispath-icon.svg'));
 check('SPA deep-route fallback supplied', read('_redirects').includes('/* /index.html 200'));
 check('Sensitive routes excluded from indexing', ['/app', '/studio', '/auth', '/register', '/login', '/transfer', '/status', '/live'].every(path => read('robots.txt').includes('Disallow: ' + path)));
 check('Public sitemap supplied', read('sitemap.xml').includes('https://numispath.com/tools') && !read('sitemap.xml').includes('/studio'));
 check('Header configuration supplied (host enforcement needs verification)', read('_headers').includes('Permissions-Policy: camera=(self)') && read('_headers').includes('Cache-Control: no-store'));
 const photo = JSON.parse(read('photo-engine.json') || '{}');
 check('Photo marker matches build', photo.buildId === marker.buildId && photo.photoEngine === marker.photoEngine && photo.profile === marker.profile && photo.revision === marker.frontendRevision && photo.processing === 'on-device');
 const liveArg = process.argv.find(arg => arg.startsWith('--url='));
 if (!liveArg || checks.some(item => !item.passed)) return;
 const base = new URL(liveArg.slice(6));
 if (base.protocol !== 'https:' || base.username || base.password) throw new Error('Live verification requires an HTTPS URL without embedded credentials.');
 const get = path => fetch(new URL(path, base), { cache: 'no-store', signal: AbortSignal.timeout(15000) });
 const response = await get('/numispath-source.json');
 const isJSON = response.ok && /json/i.test(response.headers.get('content-type') || '');
 check('Live release marker responds as JSON', isJSON);
 check('Live release marker is not cached', /no-store/i.test(response.headers.get('cache-control') || ''));
 if (!isJSON) return;
 const live = await response.json();
 checks.push(...validateReleaseMetadata(live, marker).map(item => ({ ...item, name: 'Live metadata: ' + item.name })));
 const matched = !checks.some(item => !item.passed) && sameAssets(live.bundledAssets, marker.bundledAssets);
 check('Live marker matches built workspace assets', matched);
 if (!matched) return;
 for (const [file, hash] of Object.entries(marker.bundledAssets)) {
  // Host configuration files are deployment inputs, not publicly served resources.
  if (file.startsWith('_')) continue;
  const asset = await get('/' + file);
  check('Live asset integrity: ' + file, asset.ok && sha256(new Uint8Array(await asset.arrayBuffer())) === hash);
 }
 const sellerResponse=await get('/seller.html');check('Live shared seller entry',sellerResponse.ok&&JSON.stringify(entryScripts(await sellerResponse.text()))===JSON.stringify(sellerScripts));
 const photoResponse = await get('/photo-engine.json');
 const photoJSON = photoResponse.ok && /json/i.test(photoResponse.headers.get('content-type') || '');
 check('Live photo marker responds as JSON', photoJSON);
 if (photoJSON) {
  const livePhoto = await photoResponse.json();
  check('Live photo marker matches release', livePhoto.buildId === marker.buildId && livePhoto.photoEngine === marker.photoEngine && livePhoto.profile === marker.profile && livePhoto.revision === marker.frontendRevision && livePhoto.processing === 'on-device');
 }
 for (const path of ['/', '/tools', '/register', '/login', '/auth/callback', '/auth/recovery', '/app/collection', '/privacy', '/terms', '/support', '/status', '/live']) {
  const page = await get(path), body = await page.text();
  check('Live SPA entry: ' + path, page.ok && new URL(page.url).protocol === 'https:' && /<div\b[^>]*id=["']root["']/.test(body) && JSON.stringify(entryScripts(body)) === JSON.stringify(scripts));
  if (path === '/') {
   check('Live MIME sniffing protection enforced', page.headers.get('x-content-type-options') === 'nosniff');
   check('Live referrer policy enforced', page.headers.get('referrer-policy') === 'strict-origin-when-cross-origin');
   check('Live same-origin camera policy enforced', /camera=\(self\)/.test(page.headers.get('permissions-policy') || ''));
  }
 }
}
await inspect().catch(error => check(error instanceof Error ? error.message : 'Release verification failed', false));
for (const item of checks) console.log((item.passed ? 'PASS ' : 'FAIL ') + item.name);
console.log('Build integrity only: account delivery, tenant isolation, camera, storage, capacity, legal acceptance and exact GitHub Actions/deployment provenance require separate recorded testing.');
if (!checks.length || checks.some(item => !item.passed)) process.exitCode = 1;
