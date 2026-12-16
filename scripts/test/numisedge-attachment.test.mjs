import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const attachment=await import(sdk.url('attachmentRim'));
const w=320,h=320;
function fixture(irregular=false){
 const data=new Uint8ClampedArray(w*h*4),coin=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const dx=x-160,dy=y-160,angle=Math.atan2(dy,dx),limit=100+(irregular?8*Math.sin(5*angle)+7*Math.cos(3*angle):0),r=Math.hypot(dx,dy);
  const notch=irregular&&x>220&&y>128&&y<153,projection=irregular&&x>=246&&x<269&&y>=161&&y<171;
  const inside=(r<=limit&&!notch)||projection;coin[y*w+x]=inside?1:0;
  const scratch=x>=70&&x<=177&&Math.abs(y-(30+(x-70)*.35))<4;
  const fringe=!inside&&r<104&&r>95;
  const bg=scratch||fringe?[112,46,43]:[197,82,77];
  const metal=[135+(x+y)%15,132+(x+y)%15,124+(x+y)%15];
  data.set([...(inside?metal:bg),255],(y*w+x)*4);
 }
 return {width:w,height:h,data,coin};
}
test('red attached scratch and red fringe are rejected, not mistaken for coin metal',()=>{
 const image=fixture(),before=image.data.slice(),result=sdk.detect.detectHooverCoin(image,true,true,true);
 let lost=0,kept=0;for(let p=0;p<image.coin.length;p++){if(image.coin[p]&&result.removal[p])lost++;if(!image.coin[p]&&!result.removal[p])kept++;}
 assert.ok(lost<320,`metal loss: ${lost}`);assert.ok(kept<400,`background retained: ${kept}`);
 assert.equal(result.removal[44*w+110],1);assert.equal(result.removal[160*w+160],0);
 assert.deepEqual(image.data,before);
});
test('irregular mask cleanup preserves a narrow genuine metal projection and exterior notch',()=>{
 const image=fixture(true),evidence=attachment.attachmentEvidence(image,w,h);assert.ok(evidence);
 const provisional=image.coin.slice();for(let x=70;x<177;x++)for(let y=0;y<h;y++)if(Math.abs(y-(30+(x-70)*.35))<4)provisional[y*w+x]=1;
 const modified=attachment.severThinBridges(provisional,w,h,evidence);
 assert.equal(modified[165*w+265],1);assert.equal(modified[44*w+110],0);
 assert.equal(evidence[165*w+265],0);
 const result=sdk.detect.detectHooverCoin(image,true,true,true);
 let lost=0;for(let p=0;p<image.coin.length;p++)if(image.coin[p]&&result.removal[p])lost++;
 assert.ok(lost<550,`irregular metal loss: ${lost}`);assert.equal(result.removal[165*w+265],0);
});
