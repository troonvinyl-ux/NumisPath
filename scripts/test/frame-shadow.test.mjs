import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {recoverFrameShadow}=await import(sdk.url('frameShadow'));
const {externalContour,approximateContour}=await import(sdk.url('contours'));
const w=340,h=350;
function fixture({clipped=false,neutral=false}={}){
 const cx=clipped?125:165,cy=165;
 const corners=Array.from({length:7},(_,i)=>{const a=(i*2*Math.PI/7)-Math.PI/2;return {x:cx+145*Math.cos(a),y:cy+145*Math.sin(a)};});
 const truth=sdk.polygon.polygonMask(corners,w,h);
 const shifted=sdk.polygon.polygonMask(corners.map(p=>({x:p.x-42,y:p.y+24})),w,h);
 const initial=truth.map((v,i)=>v||shifted[i]?1:0);
 const data=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<truth.length;i++){
  const grain=(i*17%5)-2;
  const rgb=truth[i]?[83+grain,91+grain,107+grain]:shifted[i]?(neutral?[68,68,68]:[77+grain,66+grain,39+grain]):(neutral?[200,200,200]:[215+grain,193+grain,143+grain]);
  data.set([...rgb,255],i*4);
 }
 return {image:{width:w,height:h,data},truth,initial,outline:approximateContour(externalContour(initial,w,h))};
}
test('recover shadow reaching frame without removing the seven-sided metal coin',()=>{
 const {image,truth,initial,outline}=fixture(),original=image.data.slice();
 assert.ok(outline.some(p=>p.x===0));
 const result=recoverFrameShadow(image,w,h,outline);
 const mask=sdk.polygon.polygonMask(result,w,h);
 let lost=0,halo=0,removed=0;
 for(let i=0;i<mask.length;i++){if(truth[i]&&!mask[i])lost++;if(initial[i]&&!truth[i]){halo++;if(!mask[i])removed++;}}
 assert.ok(removed/halo>.85);
 assert.equal(lost,0);
 assert.ok(!result.some(p=>p.x===0));
 assert.deepEqual(image.data,original);
});
test('genuinely clipped metal still touches frame and is not silently accepted',()=>{
 const {image,outline}=fixture({clipped:true});
 const result=recoverFrameShadow(image,w,h,outline);
 assert.ok(result.some(p=>p.x===0));
 const prepared=sdk.studio.prepareHooverRaster(image.data,w,h);
 assert.equal(prepared.ok,false);
});
test('ambiguous neutral surface retains the original contour',()=>{
 const {image,outline}=fixture({neutral:true});
 assert.equal(recoverFrameShadow(image,w,h,outline),outline);
});
test('automatic studio accepts complete coin with cast shadow reaching frame',()=>{
 const {image,truth}=fixture();
 const result=sdk.detect.detectHooverCoin(image,true,true);
 assert.deepEqual(result.detection.edgeContacts,[]);
 let lost=0;for(let i=0;i<truth.length;i++)if(truth[i]&&result.removal[i])lost++;
 assert.equal(lost,0);
 assert.ok(result.detection.warnings.some(w=>w.includes("Frame-connected cast shadow")));
 assert.equal(sdk.studio.prepareHooverRaster(image.data,w,h).ok,true);
});
