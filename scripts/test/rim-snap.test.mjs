import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {shrinkWrapToRim,refineRadialRim}=await import(sdk.url('rimSnap'));
const w=240,h=240,centre={x:120,y:120};
function fixture(){
 const truth=Array.from({length:240},(_,i)=>{
  const a=i*Math.PI/120,r=75+2*Math.cos(a*5);
  return {x:120+r*Math.cos(a),y:120+r*Math.sin(a)};
 });
 const outline=truth.map((p,i)=>{
  const a=i*Math.PI/120,delta=10*Math.max(0,1-Math.abs(i-30)/30);
  return {x:p.x+delta*Math.cos(a),y:p.y+delta*Math.sin(a)};
 });
 const mask=sdk.polygon.polygonMask(truth,w,h),coarse=sdk.polygon.polygonMask(outline,w,h);
 const lab=new Float32Array(w*h*3);
 for(let p=0;p<mask.length;p++)lab.set(mask[p]?[43,18,23]:coarse[p]?[80,6,13]:[86,5,12],p*3);
 return {truth,outline,mask,coarse,lab};
}
test('asymmetric beige halo shrinks without rounding or shaving the flush edge',()=>{
 const {outline,mask,coarse,lab}=fixture(),before=lab.slice();
 const snapped=shrinkWrapToRim(outline,centre,lab,w,h,[86,5,12]);
 assert.notEqual(snapped,outline);
 assert.ok(sdk.polygon.simplePolygon(snapped));
 const result=sdk.polygon.polygonMask(snapped,w,h);
 let lost=0,removed=0,halo=0;
 for(let p=0;p<mask.length;p++){
  if(mask[p]&&!result[p])lost++;
  if(coarse[p]&&!mask[p]){halo++;if(!result[p])removed++;}
 }
 assert.equal(lost,0);assert.ok(removed/halo>.45,`removed ${removed}/${halo}`);
 for(let i=100;i<220;i++)assert.deepEqual(snapped[i],outline[i]);
 assert.deepEqual(lab,before);
});
test('clean irregular outline, weak contrast and photograph edges are not modified',()=>{
 const {truth,lab}=fixture();
 assert.equal(shrinkWrapToRim(truth,centre,lab,w,h,[86,5,12]),truth);
 const flat=new Float32Array(w*h*3);
 assert.equal(shrinkWrapToRim(truth,centre,flat,w,h,[0,0,0]),truth);
 const clipped=[{x:0,y:20},{x:100,y:30},{x:100,y:100},{x:0,y:100}];
 assert.equal(refineRadialRim({width:w,height:h,data:new Uint8ClampedArray(w*h*4)},w,h,clipped,{l:86,a:5,b:12}),clipped);
});
