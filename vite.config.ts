import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const icon='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="96" fill="#0D1823"/><circle cx="256" cy="256" r="173" stroke="#DFBE77" stroke-width="9" fill="none"/><path d="M200 321V191l112 130V191" fill="none" stroke="#DFBE77" stroke-width="20"/></svg>';
const manifest=JSON.stringify({name:'NumisPath',short_name:'NumisPath',description:'Discover. Collect. Understand. Sell.',start_url:'/',scope:'/',display:'standalone',theme_color:'#0D1823',background_color:'#0D1823',icons:[{src:'/numispath-icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]});
// Publish a non-sensitive version manifest from the actual compiled source.
function photoEngineAssets():Plugin{
 const mask=readFileSync(path.resolve(__dirname,'src/lib/localCoinMask.mjs'),'utf8');
 const browser=readFileSync(path.resolve(__dirname,'src/lib/localCoinPhoto.ts'),'utf8');
 const engine=mask.match(/LOCAL_COIN_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1];
 const adapter=browser.match(/PHOTO_PIPELINE_VERSION\s*=\s*LOCAL_COIN_VERSION\s*\+\s*['"]([^'"]+)['"]/)?.[1];
 if(!engine||!adapter)throw new Error('Local photo engine version missing.');
 let revision=process.env.GITHUB_SHA||'unavailable';
 try{revision=execFileSync('git',['rev-parse','HEAD'],{cwd:__dirname,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{}
 const payload=JSON.stringify({photoEngine:engine+adapter,revision,profile:'numispath-direct',processing:'on-device'},null,2);
 return {name:'numispath-photo-version',configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url?.split('?')[0]==='/photo-engine.json'){res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(payload);}else next();});},generateBundle(){this.emitFile({type:'asset',fileName:'photo-engine.json',source:payload});}};
}
function numispathAssets():Plugin{return {name:'numispath-assets',transformIndexHtml(html){return html.replace('</head>','<link rel="manifest" href="/manifest.webmanifest"/><link rel="icon" href="/numispath-icon.svg" type="image/svg+xml"/></head>');},configureServer(server){server.middlewares.use((req,res,next)=>{if(req.url==='/manifest.webmanifest'){res.setHeader('Content-Type','application/manifest+json');res.end(manifest);}else if(req.url==='/numispath-icon.svg'){res.setHeader('Content-Type','image/svg+xml');res.end(icon);}else next();});},generateBundle(){this.emitFile({type:'asset',fileName:'manifest.webmanifest',source:manifest});this.emitFile({type:'asset',fileName:'numispath-icon.svg',source:icon});this.emitFile({type:'asset',fileName:'robots.txt',source:'User-agent: *\nDisallow: /app\nDisallow: /login\nDisallow: /register\n'});this.emitFile({type:'asset',fileName:'_redirects',source:'/* /index.html 200\n'});}};}
export default defineConfig({server:{host:'::',port:8080},plugins:[react(),numispathAssets(),photoEngineAssets()],resolve:{alias:{'@':path.resolve(__dirname,'./src')}}});
