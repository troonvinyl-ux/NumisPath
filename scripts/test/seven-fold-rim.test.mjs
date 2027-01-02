import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {fitSevenFoldModel,RIM_SAMPLES,SECTOR_SAMPLES}=await import(sdk.url('sevenFoldModel'));
const {recoverSevenFoldRim}=await import(sdk.url('sevenFoldRim'));
const {cutoutFromFence}=await import(sdk.url('removeCoinBackground'));
const angle=i=>i*Math.PI*2/RIM_SAMPLES;
const profile=(i,r=96)=>r*(1+.019*Math.cos(7*angle(i)+.4));
const radii=()=>Float32Array.from({length:RIM_SAMPLES},(_,i)=>profile(i));
test('seven rotational sectors recover two unsupported protrusions without opposite-ray symmetry',()=>{
 const r=radii(),scores=new Float32Array(RIM_SAMPLES).fill(30);
 for(const sector of [1,4])for(let j=0;j<18;j++){const i=sector*SECTOR_SAMPLES+j;r[i]+=18;}
 const model=fitSevenFoldModel(r,scores,96);assert.ok(model);assert.ok(model.support>=.90);
 for(let i=0;i<RIM_SAMPLES;i++)assert.ok(Math.abs(model.guide[i]-profile(i))<.2);
 assert.ok(Math.abs(model.guide[0]-model.guide[RIM_SAMPLES/2])>1,'A 50p does not have 180-degree radial symmetry');
});
test('circles, ellipses, missing sector evidence and irregular outlines cannot trigger seven-fold recovery',()=>{
 const scores=new Float32Array(RIM_SAMPLES).fill(30);
 assert.equal(fitSevenFoldModel(new Float32Array(RIM_SAMPLES).fill(96),scores,96),undefined);
 assert.equal(fitSevenFoldModel(Float32Array.from({length:RIM_SAMPLES},(_,i)=>96*(1+.1*Math.cos(2*angle(i)))),scores,96),undefined);
 const missing=scores.slice();for(let i=0;i<4*SECTOR_SAMPLES;i++)missing[i]=0;
 assert.equal(fitSevenFoldModel(radii(),missing,96),undefined);
 assert.equal(fitSevenFoldModel(Float32Array.from({length:RIM_SAMPLES},(_,i)=>96*(1+.16*Math.cos(7*angle(i)))),scores,96),undefined);
});
function photo(reverse=false){
 const width=320,height=320,data=new Uint8ClampedArray(width*height*4),center={x:160,y:160};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const a=Math.atan2(y-center.y,x-center.x),r=96*(1+.019*Math.cos(7*a+.4)),inside=Math.hypot(x-center.x,y-center.y)<=r;
  const relief=reverse&&(Math.abs(x-156)<3||Math.abs(y-173)<3||Math.hypot(x-145,y-150)<24);
  data.set(inside?(relief?[185,190,205,255]:[65,84,121,255]):[212,195,157,255],(y*width+x)*4);
 }
 const seed=Array.from({length:360},(_,i)=>{const a=i*Math.PI/180,r=96*(1+.019*Math.cos(7*a+.4))+((i>=40&&i<=60)||(i>=195&&i<=215)?17:0);return {x:160+Math.cos(a)*r,y:160+Math.sin(a)*r};});
 return {image:{width,height,data},center,seed};
}
for(const reverse of [false,true])test(`${reverse?'reverse relief':'obverse'} follows exterior material evidence, not lettering or attached lobes`,()=>{
 const {image,center,seed}=photo(reverse),before=image.data.slice(),fence=recoverSevenFoldRim(image,seed,center);
 assert.ok(fence,'Seven-fold image-supported fence should be recovered');
 for(const p of fence.originalPolygon){const a=Math.atan2(p.y-160,p.x-160),expected=96*(1+.019*Math.cos(7*a+.4));assert.ok(Math.abs(Math.hypot(p.x-160,p.y-160)-expected)<3);}
 const cutout=cutoutFromFence(image,fence);assert.equal(cutout.image.width,cutout.image.height);assert.equal(cutout.image.data[3],0);
 assert.deepEqual(image.data,before);
 for(let i=0;i<cutout.image.data.length;i+=4)if(cutout.image.data[i+3])assert.ok([65,185].includes(cutout.image.data[i]));
});
test('the experimental rim recovery stays separate from production cutout and frozen detector',async()=>{
 const {readFileSync}=await import('node:fs'),read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
 const studio=read('src/lib/pixelhoover/studio.ts');
 assert.match(studio,/chromaticPaperFence/);assert.match(studio,/brightMetalFence/);
 assert.match(studio,/removeCoinBackground/);assert.match(studio,/cutoutFromFence/);
 assert.doesNotMatch(studio,/selectPhotoFence/);
 assert.match(read('src/lib/pixelhoover/selectPhotoFence.ts'),/recoverSevenFoldRim/);
 assert.doesNotMatch(read('src/lib/pixelhoover/removeCoinBackground.ts'),/sevenFold|recoverSeven/);
 assert.doesNotMatch(read('src/lib/pixelhoover/frozenCoinEngine.ts'),/sevenFold|recoverSeven/);
});
