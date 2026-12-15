import test from 'node:test';
import assert from 'node:assert/strict';
import { isolateCoin } from '../../src/lib/localCoinMask.mjs';
const w=160,h=160;
const hept=(x,y)=>Array.from({length:7},(_,i)=>i*Math.PI*2/7).every(a=>(x-80)*Math.cos(a)+(y-80)*Math.sin(a)<43);
function photo(bg,fg,shape=hept){const p=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++)p.set([...(shape(x,y)?fg:bg),255],(y*w+x)*4);return p;}
test('silver, bronze and gold use adaptive background tone, not metal thresholds',()=>{
 for(const [bg,fg] of [[[190,150,100],[130,130,130]],[[35,65,130],[190,147,45]],[[239,239,239],[95,62,40]]]){
  const r=isolateCoin(photo(bg,fg),w,h);assert.equal(r.ok,true);assert.equal(r.width,r.height);assert.equal(r.pixels[3],0);
 }
});
test('preserves irregular silhouette, every retained source pixel, and interior background-coloured patina',()=>{
 const p=photo([190,150,100],[130,130,130]);p.set([190,150,100,255],(80*w+80)*4);const original=p.slice();
 const r=isolateCoin(p,w,h);assert.ok(r.ok);assert.deepEqual(p,original);
 for(let y=r.bounds.top;y<=r.bounds.bottom;y++)for(let x=r.bounds.left;x<=r.bounds.right;x++){
  const d=((r.offset.y+y-r.bounds.top)*r.width+r.offset.x+x-r.bounds.left)*4,s=(y*w+x)*4;
  assert.equal(r.pixels[d+3],hept(x,y)?255:0);
  if(r.pixels[d+3])assert.deepEqual(r.pixels.slice(d,d+4),p.slice(s,s+4));
 }
});
test('rejects ambiguous contrast, clipped coins and multiple objects',()=>{
 assert.equal(isolateCoin(photo([110,110,110],[116,116,116]),w,h).ok,false);
 assert.equal(isolateCoin(photo([220,220,220],[100,100,100],(x,y)=>(x-10)**2+(y-80)**2<45**2),w,h).ok,false);
 assert.equal(isolateCoin(photo([220,220,220],[100,100,100],(x,y)=>(x-60)**2+(y-80)**2<34**2||(x-132)**2+(y-80)**2<9**2),w,h).ok,false);
});
