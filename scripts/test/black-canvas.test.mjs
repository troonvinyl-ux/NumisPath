import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const urls=new Map();
const moduleURL=p=>{
 if(urls.has(p))return urls.get(p);
 let code=ts.transpileModule(read(p),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 code=code.replace(/(from\s+['"])@\/lib\/([^'"]+)(['"])/g,(_m,a,name,b)=>a+moduleURL('src/lib/'+name+'.ts')+b);
 code=code.replace(/(from\s+['"])@swish\/lib\/([^'"]+)(['"])/g,(_m,a,name,b)=>a+moduleURL('src/swish/lib/'+name+'.ts')+b);
 const url='data:text/javascript;base64,'+Buffer.from(code).toString('base64');urls.set(p,url);return url;
};
const load=async p=>import(moduleURL(p));
const {localHooverPresentation}=await load('src/lib/localHooverPersistence.ts');
const {preferredCoinPhoto}=await load('src/lib/coinPhotoStudio.ts');
const base='https://example.test/storage/v1/object/public/item-images/item-a/';
const original=base+'100_obverse.jpg',transparent=base+'hoover_'+'a'.repeat(20)+'_pixel-hoover-quad-1.8.0.png',white=transparent.replace(/\.png$/,'_white.png');
const entry={status:'ready',originalUri:original,enhancedUri:transparent,sourceHash:'a'.repeat(64),version:'pixel-hoover-quad-1.8.0',method:'pixel-hoover',background:'transparent',whiteCanvasVersion:'white-square-v1',whiteUri:white};
test('saved collection always selects the transparent cutout, even when a white export exists',()=>{
 assert.equal(localHooverPresentation(original,entry),transparent);
 assert.equal(preferredCoinPhoto({media:[original],attributes:{_numispath_pixel_hoover:{first:entry}}}),transparent);
});
test('white export is separately selectable and must have verified same-source provenance',()=>{
 assert.equal(localHooverPresentation(original,entry,'white'),white);
 assert.equal(localHooverPresentation(original,{...entry,whiteUri:'https://other.test/stolen.png'},'white'),transparent);
 assert.equal(localHooverPresentation(original,{...entry,whiteUri:base+'another_white.png'},'white'),transparent);
 assert.equal(localHooverPresentation(original,{...entry,originalUri:base+'101_reverse.jpg'},'white'),undefined);
});
test('black canvas is display-only and camera guide remains gold',()=>{
 assert.match(read('src/index.css'),/\.coin-photo-surface\{background:#000\}/);
 assert.match(read('src/components/features/coin-result.css'),/\.np-photo\{[^}]*background:hsl\(var\(--np-black\)\)/);
 assert.doesNotMatch(read('src/components/features/coin-result.css'),/\.np-photo img\{[^}]*background:/);
 assert.match(read('src/components/features/captureCamera.css'),/\.capture-frame\.is-coin[^\n]+border:2px solid #dfb96e/);
 assert.match(read('src/components/features/listingStudio.css'),/\.studio-photo-rail img[^\n]+background:#000/);
 assert.match(read('src/pages/Identify.tsx'),/useCoinStudio\(front\?\.file\)/);
});
test('archived seller-profile builder preserves white eBay defaults and both photo choices',()=>{
 const s=read('scripts/build-legacy-numispath.mjs');
 assert.match(s,/canvas: 'transparent'\|'white'='transparent'/);
 assert.match(s,/\[\.\.\.itemPhotos\(item\),\.\.\.itemPhotos\(item,'white'\)\]/);
 assert.match(s,/itemPhotos\(item,'white'\).map\(photo => photo.presentation\)/);
 assert.match(s,/White-background export/);
});
