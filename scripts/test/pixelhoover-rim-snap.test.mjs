import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {loadPixelHoover} from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);

function silverFixture(size=400,dark=13,metal=110,scale=1){
 const width=size,height=size,cx=size/2,cy=size/2,count=size===400?160:120;
 const truth=Array.from({length:count},(_,i)=>{const a=i*Math.PI*2/count,r=size*.3+(size===400?3:2)*Math.sin(a*3)+2*Math.cos(a*7);return {x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}});
 const coarse=truth.map((p,i)=>{const a=i*Math.PI*2/count,d=Math.max(0,Math.cos(a-.75))*(16+3*Math.sin(a*31));return {x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)}});
 const scaled=poly=>poly.map(p=>({x:p.x*scale,y:p.y*scale}));
 const W=width*scale,H=height*scale,coin=sdk.polygon.polygonMask(scaled(truth),W,H),outer=sdk.polygon.polygonMask(scaled(coarse),W,H),data=new Uint8ClampedArray(W*H*4);
 for(let p=0;p<coin.length;p++){const x=p%W,y=Math.floor(p/W),shade=(x*7+y*11)%7;data.set(coin[p]?[metal+shade,metal+shade+3,metal+shade+6,255]:outer[p]?[224-dark,205-dark,179-dark,255]:[224,205,179,255],p*4);}
 return {image:{width:W,height:H,data},width,height,truth,coarse,coin,outer};
}
function compare(f,outline,scale=1){
 const cut=sdk.polygon.polygonMask(outline.map(p=>({x:p.x*scale,y:p.y*scale})),f.image.width,f.image.height);
 let lost=0,added=0,halo=0,removed=0,cleanChange=0;
 for(let p=0;p<cut.length;p++){if(f.coin[p]&&!cut[p])lost++;if(!f.outer[p]&&cut[p])added++;if(f.outer[p]&&!f.coin[p]){halo++;if(!cut[p])removed++;}
 if(p%f.image.width<f.image.width*.5&&Math.floor(p/f.image.width)<f.image.height*.5&&cut[p]!==f.outer[p])cleanChange++;}
 return {lost,added,halo,removed,cleanChange};
}
test('asymmetric scalloped beige fringe is removed without altering the flush upper-left or any known coin pixels',()=>{
 const f=silverFixture(),before=f.image.data.slice(),bg=sdk.lab.borderLab(f.image),out=sdk.rimSnap.snapRimToEdge(f.image,f.width,f.height,f.coarse,sdk.polygon.polygonCentroid(f.coarse),bg);
 assert.ok(out);const check=compare(f,out.outline);
 assert.equal(check.lost,0);assert.equal(check.added,0);assert.equal(check.cleanChange,0);
 assert.ok(check.removed/check.halo>.8);assert.equal(out.snappedPixels,check.removed);
 assert.ok(sdk.polygon.simplePolygon(out.outline));assert.deepEqual(f.image.data,before);
 assert.equal(sdk.rimSnap.snapRimToEdge(f.image,f.width,f.height,f.truth,sdk.polygon.polygonCentroid(f.truth),bg),undefined,'already flush rim is untouched');
});
test('higher resolution source is checked separately from analysis coordinates',()=>{
 const f=silverFixture(400,13,110,2),before=f.image.data.slice(),out=sdk.rimSnap.snapRimToEdge(f.image,f.width,f.height,f.coarse,sdk.polygon.polygonCentroid(f.coarse),sdk.lab.borderLab(f.image));
 assert.ok(out);const check=compare(f,out.outline,2);
 assert.equal(check.lost,0);assert.equal(check.added,0);assert.equal(check.cleanChange,0);assert.ok(check.removed/check.halo>.75);assert.deepEqual(f.image.data,before);
});
test('production default makes additional beige halo pixels transparent without losing any newly removed known metal',()=>{
 const f=silverFixture(320,24,130),before=f.image.data.slice(),previous=sdk.detect.detectHooverCoin(f.image,true,true,false,false),next=sdk.detect.detectHooverCoin(f.image,true,true);
 assert.ok(next.detection.rimSnappedPixels>0);
 let removed=0,newlyLost=0,added=0,cleanChange=0;
 for(let p=0;p<f.coin.length;p++){
  if(!previous.removal[p]&&next.removal[p]){removed++;if(f.coin[p])newlyLost++;}
  if(previous.removal[p]&&!next.removal[p])added++;
  if(p%f.image.width<f.width*.5&&Math.floor(p/f.image.width)<f.height*.5&&previous.removal[p]!==next.removal[p])cleanChange++;
 }
 assert.equal(newlyLost,0);assert.equal(added,0);assert.equal(cleanChange,0);assert.equal(removed,next.detection.rimSnappedPixels);
 assert.deepEqual(f.image.data,before);
 assert.equal(sdk.detect.detectHooverCoin(f.image,true,false).detection.rimSnappedPixels,0);
});
test('ambiguous warm metal or neutral substrate never triggers this targeted silver-on-paper pass',()=>{
 const f=silverFixture(),bg=sdk.lab.borderLab(f.image);
 for(let p=0;p<f.coin.length;p++)if(f.coin[p])f.image.data.set([125,90,55,255],p*4);
 assert.equal(sdk.rimSnap.snapRimToEdge(f.image,f.width,f.height,f.coarse,sdk.polygon.polygonCentroid(f.coarse),bg),undefined);
 assert.equal(sdk.rimSnap.snapRimToEdge(f.image,f.width,f.height,f.coarse,sdk.polygon.polygonCentroid(f.coarse),{l:85,a:0,b:0}),undefined);
});
