import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {removeCoinBackground}=await import(sdk.url('removeCoinBackground'));
const source=readFileSync(new URL('../../src/lib/pixelhoover/removeCoinBackground.ts',import.meta.url));
test('approved evidence-gated scanner source is frozen',()=>{
 assert.equal(createHash('sha256').update(source).digest('hex'),'5f4e6b5bb9e88f927ecfb67d6428350a678c74375dc4495e207fc9a868259d7f');
});
test('scanner adapter uses frozen engine, returns capped transparent output and retains source',()=>{
 const width=800,height=800,data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const inside=(x-400)**2+(y-400)**2<=265**2;
  data.set(inside?[170+(x+y)%7,142,94,255]:[65,65,65,255],(y*width+x)*4);
 }
 const original=data.slice(),expected=removeCoinBackground({width,height,data}),actual=sdk.studio.prepareHooverRaster(data,width,height);
 assert.ok(actual.ok,actual.reason);assert.equal(actual.version,'pixel-hoover-quad-2.0.0');
 assert.equal(actual.width,512);assert.equal(actual.height,512);assert.equal(actual.pixels[3],0);
 assert.deepEqual(actual.pixels,expected.image.data);assert.deepEqual(actual.geometry.croppedPolygon,expected.boundaryPolygon);assert.deepEqual(actual.geometry.croppedCentroid,expected.centroid);assert.deepEqual(data,original);
});
test('blank and malformed photos are not silently accepted',()=>{
 assert.equal(sdk.studio.prepareHooverRaster(new Uint8ClampedArray(128*128*4).fill(255),128,128).ok,false);
 assert.equal(sdk.studio.prepareHooverRaster(new Uint8ClampedArray(4),128,128).ok,false);
});

test('quality gate rejects a large attached lobe without forcing irregular coins into a circle',()=>{
 const point=(degree,r)=>({x:200+r*Math.cos(degree*Math.PI/180),y:200+r*Math.sin(degree*Math.PI/180)});
 const clean=Array.from({length:360},(_,i)=>point(i,100));
 const lobe=Array.from({length:360},(_,i)=>point(i,i>=35&&i<=115?155:100));
 const irregular=Array.from({length:360},(_,i)=>point(i,100+17*Math.sin(i*Math.PI/60)+9*Math.sin(i*Math.PI/25)));
 assert.equal(sdk.studio.hasAttachedBackground(clean),false);
 assert.equal(sdk.studio.hasAttachedBackground(lobe),true);
 assert.equal(sdk.studio.hasAttachedBackground(irregular),false);
});

