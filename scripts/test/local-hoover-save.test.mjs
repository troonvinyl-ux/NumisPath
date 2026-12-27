import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPhotoModule} from './support/photo-modules.mjs';
const {persistLocalHoover,localHooverPresentation}=await loadPhotoModule('src/lib/localHooverPersistence.ts');
const base='https://example.test/storage/v1/object/public/item-images/coin-a/';
function fixture(t,{failThumbnail=false,conflict=false,failFull=false}={}){
 const previous=new Map(['Image','document','createImageBitmap'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{for(const [key,value] of previous){if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key];}});
 globalThis.Image=class{naturalWidth=128;naturalHeight=128;set src(value){if(value)queueMicrotask(()=>this.onload?.());}};
 const canvases=[],closed=[],uploads=[];
 globalThis.createImageBitmap=async()=>({width:128,height:128,close(){closed.push(true);}});
 globalThis.document={createElement(){const canvas={width:0,height:0,getContext:()=>({fillRect(){},drawImage(){},clearRect(){}}),toBlob(callback,type){callback(new Blob(['encoded PNG'],{type}));}};canvases.push(canvas);return canvas;}};
 const row={id:'coin-a',updated_at:'revision-0',media:[base+'obverse.jpg',base+'reverse.jpg'],attributes:{profile:'untouched',_numispath_pixel_hoover:{}}};
 let revision=0,writes=0;
 const bucket={async upload(path,blob){uploads.push(path);await Promise.resolve();return {error:failFull&&!/_white|_thumb/.test(path)?{message:'Storage denied'}:failThumbnail&&/_thumb/.test(path)?{message:'Thumbnail denied'}:null};},getPublicUrl(path){return {data:{publicUrl:base+path.slice('coin-a/'.length)}};}};
 const client={storage:{from(name){assert.equal(name,'item-images');return bucket;}},from(name){assert.equal(name,'items');let payload,expected;
  const query={select(){return query;},update(value){payload=value;return query;},eq(key,value){if(key==='updated_at')expected=value;return query;},async maybeSingle(){
   if(payload){if(conflict||expected!==row.updated_at)return {data:null,error:null};row.attributes=payload.attributes;row.updated_at='revision-'+(++revision);writes++;return {data:{id:row.id},error:null};}
   return {data:{...row,attributes:{...row.attributes},media:[...row.media]},error:null};
  }};return query;
 }};
 const slot=face=>({originalUri:base+face+'.jpg',original:new Blob(['original '+face]),photo:{status:'ready',blob:new Blob(['transparent '+face],{type:'image/png'}),url:'blob:preview',width:128,height:128,warnings:[],version:'pixel-hoover-quad-2.1.0'}});
 return {client,row,slot,uploads,canvases,closed,writes:()=>writes};
}
test('simultaneous obverse and reverse saves retain both links and unrelated profile attributes',async t=>{
 const f=fixture(t),media=[...f.row.media];
 await Promise.all(['obverse','reverse'].map(face=>persistLocalHoover(f.client,'tenant-a','coin-a',[f.slot(face)],async()=>{})));
 const entries=Object.values(f.row.attributes._numispath_pixel_hoover);
 assert.equal(entries.length,2);assert.equal(f.writes(),2);assert.equal(f.row.attributes.profile,'untouched');assert.deepEqual(f.row.media,media);
 for(const entry of entries){assert.match(entry.sourceHash,/^[a-f0-9]{64}$/);assert.equal(localHooverPresentation(entry.originalUri,entry),entry.enhancedUri);assert.equal(localHooverPresentation(entry.originalUri,entry,'white'),entry.whiteUri);}
 assert.ok(f.canvases.every(canvas=>canvas.width===1&&canvas.height===1));assert.equal(f.closed.length,4);
});
test('optional thumbnail storage failure cannot invalidate the verified full photo',async t=>{
 const f=fixture(t,{failThumbnail:true});await persistLocalHoover(f.client,'tenant-a','coin-a',[f.slot('reverse')],async()=>{});
 const entry=Object.values(f.row.attributes._numispath_pixel_hoover)[0];assert.ok(entry.enhancedUri&&entry.whiteUri);assert.equal(entry.thumbnailUri,undefined);assert.equal(f.writes(),1);
});
test('a competing item update never overwrites attributes or reports a confirmed link',async t=>{
 const f=fixture(t,{conflict:true});await assert.rejects(persistLocalHoover(f.client,'tenant-a','coin-a',[f.slot('reverse')],async()=>{}),/item changed/);
 assert.equal(f.writes(),0);assert.deepEqual(f.row.attributes._numispath_pixel_hoover,{});assert.equal(f.row.attributes.profile,'untouched');
});
test('full-image upload failure preserves original media and leaves association unsaved',async t=>{
 const f=fixture(t,{failFull:true}),media=[...f.row.media];await assert.rejects(persistLocalHoover(f.client,'tenant-a','coin-a',[f.slot('reverse')],async()=>{}),/Storage denied/);
 assert.deepEqual(f.row.media,media);assert.equal(f.writes(),0);
});

test('verified shared cutout links the same saved original and canonical studio metadata without uploads',async t=>{
 const f=fixture(t),slot=f.slot('obverse'),bytes=await slot.original.arrayBuffer(),sourceHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const proof={status:'ready',engineEndpoint:'swish-edge-remove-background',productionVerified:true,engineVersion:'verified',engineBuildHash:'b'.repeat(64),cacheKey:'c'.repeat(64),sourceHash,runId:'run-1',transparentUri:base+'transparent.png',enhancedUri:base+'presentation.png',quality:{method:'pixelhoover',sourcePixelsOnly:true,checks:{sourceUnchanged:true,foregroundPresent:true,transparencyPresent:true,closeCrop:true}}};
 slot.photo.edge={sourceHash,engineBuildHash:proof.engineBuildHash,runId:proof.runId,proof};
 t.mock.method(globalThis,'fetch',async url=>{assert.equal(url,slot.originalUri);return new Response(bytes);});
 await persistLocalHoover(f.client,'tenant-a','coin-a',[slot],async()=>{});
 assert.equal(f.uploads.length,0);assert.equal(f.writes(),1);
 const linked=Object.values(f.row.attributes._smart_studio_images)[0];
 assert.equal(linked.originalUri,slot.originalUri);assert.equal(linked.transparentUri,proof.transparentUri);
 assert.deepEqual(f.row.media,[base+'obverse.jpg',base+'reverse.jpg']);
});
