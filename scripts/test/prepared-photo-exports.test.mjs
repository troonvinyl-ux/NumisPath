import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPhotoModule} from './support/photo-modules.mjs';
const {whiteCanvasPng,thumbnailPng}=await loadPhotoModule('src/lib/preparedPhotoExports.ts');
function browser(t,{width=128,height=128,throwEncode=false}={}){
 const old=new Map(['Image','document','createImageBitmap'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{for(const [key,value] of old){if(value)Object.defineProperty(globalThis,key,value);else delete globalThis[key];}});
 delete globalThis.createImageBitmap;
 globalThis.Image=class{naturalWidth=width;naturalHeight=height;set src(value){if(value)queueMicrotask(()=>this.onload?.());}};
 const canvases=[],fills=[],draws=[],revoked=[];
 globalThis.document={createElement(){const ctx={fillRect(...args){fills.push([this.fillStyle,...args]);},drawImage(...args){draws.push(args);},clearRect(){}};
  const canvas={width:0,height:0,getContext:()=>ctx,toBlob(callback,type){if(throwEncode)throw new Error('Canvas encoder failed');callback(new Blob(['PNG'],{type}));}};canvases.push(canvas);return canvas;
 }};
 t.mock.method(URL,'createObjectURL',()=> 'blob:decoded');t.mock.method(URL,'revokeObjectURL',value=>revoked.push(value));
 return {canvases,fills,draws,revoked};
}
const photo={status:'ready',blob:new Blob(['prepared'],{type:'image/png'}),width:128,height:128,warnings:[],version:'pixel-hoover-quad-2.1.0',url:'blob:preview'};
test('white export composites decoded PNG without requiring the bitmap API',async t=>{
 const f=browser(t),result=await whiteCanvasPng(photo);assert.equal(result.type,'image/png');assert.deepEqual(f.fills,[['#ffffff',0,0,128,128]]);assert.equal(f.draws.length,1);
 assert.deepEqual(f.revoked,['blob:decoded']);assert.ok(f.canvases.every(c=>c.width===1&&c.height===1));
});
test('thumbnail stays bounded and also uses DOM decoding',async t=>{
 const f=browser(t,{width:512,height:512});assert.equal((await thumbnailPng({...photo,width:512,height:512})).type,'image/png');assert.deepEqual(f.draws[0].slice(1),[0,0,256,256]);assert.deepEqual(f.revoked,['blob:decoded']);
});
test('dimension mismatch releases decode resources and never exports altered dimensions',async t=>{
 const f=browser(t,{height:127});await assert.rejects(whiteCanvasPng(photo),/dimensions changed/);assert.equal(f.draws.length,0);assert.deepEqual(f.revoked,['blob:decoded']);assert.equal(f.canvases[0].width,1);
});
test('synchronous canvas encoder failure releases resources and clears its timer',async t=>{
 const f=browser(t,{throwEncode:true});await assert.rejects(whiteCanvasPng(photo),/Canvas encoder failed/);assert.deepEqual(f.revoked,['blob:decoded']);assert.equal(f.canvases[0].height,1);
});
