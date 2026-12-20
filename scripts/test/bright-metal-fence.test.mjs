import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {brightMetalFence}=await import(sdk.url('brightMetalFence'));
const {cutoutFromFence,removeCoinBackground}=await import(sdk.url('removeCoinBackground'));
function fixture({warm=false,lowContrast=false}={}){
 const width=420,height=540,data=new Uint8ClampedArray(width*height*4);
 function metal(x,y){
  const dx=x-210,dy=y-284,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
  const radius=142+5*Math.sin(3*a)+3*Math.sin(5*a)-11*Math.exp(-((a-.75)**2)/.009);
  return r<radius;
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const jitter=(x*19+y*11)%21-10;
  const isMetal=metal(x,y),shadow=metal(x+3,y-12);
  const bg=lowContrast?170:87;
  const paper=[bg+jitter,bg+jitter,bg+jitter+2];
  const shade=[29+jitter,31+jitter,34+jitter];
  const feature=isMetal&&x>150&&x<175&&y>260&&y<285;
  const coin=warm?[230+jitter,190+jitter,99+jitter]:[211+jitter,209+jitter,196+jitter];
  data.set([...(feature?[93,95,96]:isMetal?coin:shadow?shade:paper),255],(y*width+x)*4);
 }
 return {width,height,data,metal};
}
function score(input,result){
 const b=result.originalBounds,{image}=result,rawSize=Math.max(b.right-b.left,b.bottom-b.top)+32;
 const scale=Math.min(1,512/rawSize),ox=rawSize/2-(b.left+b.right)/2,oy=rawSize/2-(b.top+b.bottom)/2;
 let truePos=0,falsePos=0,total=0;
 for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
  const sx=Math.round(x/scale-ox),sy=Math.round(y/scale-oy),i=(y*image.width+x)*4,j=(sy*input.width+sx)*4;
  if(sx<0||sx>=input.width||sy<0||sy>=input.height)continue;
  const expected=input.metal(sx,sy);if(expected)total++;
  if(image.data[i+3]){
   assert.equal(image.data[i+3],255);assert.deepEqual(image.data.slice(i,i+3),input.data.slice(j,j+3));
   if(expected)truePos++;else falsePos++;
  }
 }
 return {recall:truePos/total,extra:falsePos/total};
}
test('signed bright-to-dark rim transition rejects the cast shadow without erasing a silver coin or its notch',()=>{
 const input=fixture(),original=input.data.slice(),baseline=removeCoinBackground(input),fence=brightMetalFence(input);
 assert.ok(fence);
 const result=cutoutFromFence(input,fence),before=score(input,baseline),after=score(input,result);
 assert.ok(after.recall>.97,JSON.stringify(after));assert.ok(after.extra<.022,JSON.stringify(after));
 assert.ok(after.extra<before.extra,'signed edge should reduce attached background');
 const studio=sdk.studio.prepareHooverRaster(input.data,input.width,input.height);
 assert.ok(studio.ok,studio.reason);assert.deepEqual(studio.pixels,result.image.data);assert.deepEqual(input.data,original);
});
test('bright-metal recovery declines warm metal and low-contrast backgrounds',()=>{
 assert.equal(brightMetalFence(fixture({warm:true})),undefined);
 assert.equal(brightMetalFence(fixture({lowContrast:true})),undefined);
});
