import type { Plugin } from 'vite';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import { createReleaseEvidence, sha256, hashWrittenReleaseAssets } from '../lib/releaseEvidence.mjs';
const ORIGIN = 'https://numispath.com';
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#0D1823"/><circle cx="256" cy="256" r="173" stroke="#DFBE77" stroke-width="9" fill="none"/><path d="M200 321V191l112 130V191" fill="none" stroke="#DFBE77" stroke-width="20"/></svg>';
const MANIFEST = JSON.stringify({ name: 'NumisPath', short_name: 'NumisPath', description: 'Identify. Record. Collect.', start_url: '/', scope: '/', display: 'standalone', theme_color: '#0D1823', background_color: '#0D1823', icons: [{ src: '/numispath-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] });
const PRIVATE_PATHS = ['/seller.html','/shop','/sell-your-collection','/opportunities','/app', '/studio', '/auth', '/login', '/register', '/forgot-password', '/reset-password', '/transfer', '/status', '/live'];
const ROBOTS = 'User-agent: *\n' + PRIVATE_PATHS.map(path => 'Disallow: ' + path).join('\n') + '\nSitemap: ' + ORIGIN + '/sitemap.xml\n';
const SITEMAP = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ['/', '/tools', '/privacy', '/terms', '/support'].map(path => '<url><loc>' + ORIGIN + path + '</loc></url>').join('') + '</urlset>';
const HEADERS = '/*\n  Cache-Control: no-cache\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(self), microphone=(), geolocation=()\n/index.html\n  Cache-Control: no-cache\n/seller.html\n  Cache-Control: no-store\n  X-Robots-Tag: noindex, nofollow\n/numispath-source.json\n  Cache-Control: no-store\n/photo-engine.json\n  Cache-Control: no-store\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n';
export function numispathAssets(): Plugin {
 let root = process.cwd();
 const staticAssets: Record<string, string> = { 'manifest.webmanifest': MANIFEST, 'numispath-icon.svg': ICON, 'robots.txt': ROBOTS, 'sitemap.xml': SITEMAP, '_redirects': '/* /index.html 200\n', '_headers': HEADERS };
 const evidenceAssets = (kind: string, bundledAssets: Record<string, string> = {}) => {
  const evidence = createReleaseEvidence(root, kind, bundledAssets);
  return { 'numispath-source.json': JSON.stringify(evidence, null, 2), 'photo-engine.json': JSON.stringify({ photoEngine: evidence.photoEngine, processing: 'on-device', profile: evidence.profile, revision: evidence.frontendRevision, buildId: evidence.buildId }, null, 2) };
 };
 return {
  name: 'numispath-release-assets', enforce: 'post',
  configResolved(config) { root = config.root; },
  transformIndexHtml(html) { return html.replace('</head>', '<link rel="manifest" href="/manifest.webmanifest"/><link rel="icon" href="/numispath-icon.svg" type="image/svg+xml"/></head>'); },
  configureServer(server) {
   server.middlewares.use((req, res, next) => {
    const file = req.url?.split('?')[0].slice(1) || '';
    const markers = file === 'numispath-source.json' || file === 'photo-engine.json';
    if (!markers && !Object.prototype.hasOwnProperty.call(staticAssets, file)) { next(); return; }
    const assets: Record<string, string> = markers ? evidenceAssets('development') : staticAssets;
    const content = assets[file];
    res.setHeader('Content-Type', file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.xml') ? 'application/xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : file.endsWith('.json') ? 'application/json' : 'text/plain');
    res.setHeader('Cache-Control', 'no-store'); res.end(content);
   });
  },
  generateBundle(_options, bundle) {
   const digests: Record<string, string> = Object.fromEntries(Object.entries(staticAssets).map(([name, source]) => [name, sha256(source)]));
   for (const [name, output] of Object.entries(bundle)) {
    if (/\.(js|css)$/.test(name) || (name === 'index.html' || name === 'seller.html')) digests[name] = sha256(output.type === 'chunk' ? output.code : output.source);
   }
   for (const [fileName, source] of Object.entries({ ...staticAssets, ...evidenceAssets('production', digests) })) this.emitFile({ type: 'asset', fileName, source });
  },
  // Vite's late output hooks may rewrite chunks after generateBundle. Hash the
  // final written bytes rather than certifying intermediate Rollup chunk text.
  writeBundle: {order:'post',sequential:true,handler(options,bundle){
   if(!options.dir)throw new Error('NumisPath release requires a directory output.');
   const directory=resolve(root,options.dir);
   const names=[...Object.keys(staticAssets),...Object.keys(bundle).filter(name=>/\.(js|css)$/.test(name)||name==='index.html'||name==='seller.html')];
   const digests=hashWrittenReleaseAssets(directory,names);
   for(const [name,source] of Object.entries(evidenceAssets('production',digests)))writeFileSync(resolve(directory,name),source);
  }},
 };
}
