import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const base=fileURLToPath(new URL('../../src/',import.meta.url));
const root='https://example.invalid/storage/v1/object/public/item-images/',original=root+'item/one.png',reverse=root+'item/two.png',key='a'.repeat(64),cut=root+'tenant/studio/user/coins/precision/'+key+'/',white=cut+'presentation.png',transparent=cut+'transparent.png';
const entry={status:'ready',approved:true,manualVerified:true,manualPreferred:true,engineEndpoint:'swish-edge-remove-background',originalUri:original,sourceHash:'b'.repeat(64),cacheKey:key,correctionId:'rim',enhancedUri:white,transparentUri:transparent,variants:{transparentPng:transparent,whitePng:white},quality:{method:'manual-outline',sourcePixelsOnly:true,presentationVersion:'precision-presentation-v1',checks:{sourceUnchanged:true,foregroundPresent:true,transparencyPresent:true,closeCrop:true}}};
const item={specialist_id:'coins',media:[original,reverse],attributes:{_smart_studio_images:{manual:entry}}};
async function load(path){const r=await build({entryPoints:[base+path],bundle:true,write:false,platform:'node',format:'esm',alias:{'@':base,'@swish':base+'swish'}});return import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'));}
test('human correction is preferred, not confused with production and originals stay selectable',async()=>{
 const v=await load('swish/lib/itemPhotos.ts');
 assert.equal(v.preferredItemPhoto(item),transparent);
 assert.deepEqual(v.itemPhotos(item).map(p=>p.original),[original,reverse]);
 assert.deepEqual(new Set(v.availableItemPhotos(item)),new Set([original,reverse,transparent,white]));
 assert.equal(v.preferredItemPhoto({...item,attributes:{_smart_studio_images:{manual:{...entry,manualVerified:false}}}}),original);
 const contract=await load('swish/lib/numisEdgeContract.ts');assert.equal(contract.usableNumisEdge(entry),false);assert.equal(contract.usableManualPrecision(entry),true);
 const cabinet=await load('lib/coinPhotoStudio.ts');assert.equal(cabinet.preferredCoinThumbnail(item),transparent);
});
test('browser ellipse is a single valid contour and its original drawing is retained',async()=>{
 const {fitPrecisionEllipse}=await load('lib/precisionEllipse.ts');const points=Array.from({length:100},(_,i)=>{const t=i*Math.PI*2/100;return {x:.5+.3*Math.cos(t),y:.5+.25*Math.sin(t)};});
 const fit=fitPrecisionEllipse(points,800,600);assert.equal(fit.points.length,360);assert.equal(fit.drawnPoints.length,100);assert.ok(fit.rmsDeviation<.005);assert.equal(fit.warning,false);
});
test('shared collection display exports accept empty records and preserve unprocessed faces',async()=>{
 const v=await load('shared/smartStudio.ts'),attrs={_photo_niche:'coins',_smart_studio_images:{manual:{...entry,version:v.SMART_STUDIO_VERSION}}};
 assert.equal(typeof v.displayItemPhotos,'function');
 assert.deepEqual(v.displayItemPhotos(item.media,attrs),[transparent,reverse]);
 assert.deepEqual(v.displayItemPhotos(item.media,{...attrs,_photo_niche:'stamps'}),item.media);
 assert.deepEqual(v.displayItemPhotos(item.media,{_smart_studio_images:{manual:{...attrs._smart_studio_images.manual,manualVerified:false}}}),item.media);
 assert.deepEqual(v.displayItemPhotos(undefined,undefined),[]);
});
