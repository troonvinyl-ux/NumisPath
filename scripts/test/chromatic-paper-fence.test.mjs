import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const {chromaticPaperFence}=await import(sdk.url('chromaticPaperFence'));
const {cutoutFromFence}=await import(sdk.url('removeCoinBackground'));
function fixture({clipped=false,cool=true}={}){
 const width=320,height=400,data=new Uint8ClampedArray(width*height*4);
 const metal=(x,y)=>x>=67&&x<255&&y>=104&&y<296&&!(x>=218&&y<142);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const v=(x*19+y*11)%9-4;
  const mx=clipped?x+67:x;
  const shade=metal(mx+9,y-10);
  const isMetal=metal(mx,y);
  const paper=[198+v-Math.floor(y/20),183+v-Math.floor(y/20),145+v];
  const shadow=[82+v,76+v,60+v];
  const coin=cool?[55+v,72+v,101+v]:[146+v,119+v,78+v];
  // Interior warm feature must stay opaque, even though it resembles the paper.
  const feature=isMetal&&x>120&&x<150&&y>170&&y<200;
  data.set([...(feature?paper:isMetal?coin:shade?shadow:paper),255],(y*width+x)*4);
 }
 return {width,height,data,metal};
}
test('paper recovery removes warm paper and its dark cast shadow, retaining a cool irregular flan and interior',()=>{
 const input=fixture(),original=input.data.slice(),fence=chromaticPaperFence(input);
 assert.ok(fence,'expected a colour-supported outline');
 const result=cutoutFromFence(input,fence);
 const b=result.originalBounds;assert.ok(Math.abs(b.left-67)<=2);assert.ok(Math.abs(b.right-255)<=2);
 assert.ok(Math.abs(b.top-104)<=2);assert.ok(Math.abs(b.bottom-296)<=2);
 const {image}=result;const rawSize=Math.max(b.right-b.left,b.bottom-b.top)+32,scale=image.width/rawSize;
 const offsetX=rawSize/2-(b.left+b.right)/2,offsetY=rawSize/2-(b.top+b.bottom)/2;
 let retained=0,removed=0,incorrect=0,eligible=0;
 for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
  const sx=Math.round(x/scale-offsetX),sy=Math.round(y/scale-offsetY);
  const i=(y*image.width+x)*4,j=(sy*input.width+sx)*4;
  if(sx<0||sx>=input.width||sy<0||sy>=input.height)continue;
  const expected=input.metal(sx,sy);
  if(expected)eligible++;
  if(image.data[i+3]){
   assert.equal(image.data[i+3],255);
   assert.deepEqual(image.data.slice(i,i+3),original.slice(j,j+3));
   if(expected)retained++;else incorrect++;
  }else if(!expected)removed++;
 }
 assert.ok(retained/eligible>.985,'coin and enclosed feature should remain opaque');
 assert.ok(incorrect/eligible<.01,'paper/shadow must not remain attached');
 assert.ok(removed>0);assert.deepEqual(input.data,original);
 const actual=sdk.studio.prepareHooverRaster(input.data,input.width,input.height);
 assert.ok(actual.ok,actual.reason);assert.deepEqual(actual.pixels,image.data);
});
test('warm coin on warm paper and clipped cool coin decline the new recovery path',()=>{
 assert.equal(chromaticPaperFence(fixture({cool:false})),undefined);
 assert.equal(chromaticPaperFence(fixture({clipped:true})),undefined);
});
