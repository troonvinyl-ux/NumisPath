import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPixelHoover } from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
const outline=[{x:24,y:23},{x:87,y:20},{x:95,y:38},{x:76,y:44},{x:95,y:55},{x:86,y:88},{x:58,y:96},{x:23,y:84},{x:17,y:54}];
const fixture=(background=[39,63,65])=>{const width=120,height=120,mask=sdk.polygon.polygonMask(outline,width,height),data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=y*width+x;data.set([...(mask[p]?[164+(x+y)%8,158,146]:background),255],p*4);if(mask[p]&&x>45&&x<60&&y>45&&y<60)data.set([249,247,242,255],p*4);if(mask[p]&&x>40&&x<51&&y>65&&y<76)data.set([...background,255],p*4);}return {width,height,data};};
const finish=engine=>{let rounds=0;while(!engine.done&&rounds<200000){engine.advance(100);rounds+=100;}assert.equal(engine.done,true);return engine.stats();};
test('LAB conversion has canonical neutral values and preserves data',()=>{const c=sdk.lab.rgbLab(255,255,255);assert.ok(Math.abs(c.l-100)<.001);assert.ok(Math.abs(c.a)<.001);assert.ok(Math.abs(c.b)<.001);const image=fixture(),before=image.data.slice();sdk.lab.labDifference(image,sdk.lab.borderLab(image));assert.deepEqual(image.data,before);});
test('trim neutral screenshot bars with sparse status icons, but keep white photo margins',()=>{const image=fixture(),height=image.height+24,data=new Uint8ClampedArray(image.width*height*4);for(let p=0;p<image.width*height;p++)data.set([255,255,255,255],p*4);for(let y=0;y<14;y++)for(let x=0;x<image.width;x++)data.set([0,0,0,255],(y*image.width+x)*4);data.set([255,255,255,255],4*4);data.set(image.data,14*image.width*4);const trim=sdk.screenshot.trimScreenshot({width:image.width,height,data});assert.equal(trim.top,14);assert.equal(trim.bottom,10);assert.deepEqual(trim.image.data,image.data);const white=fixture([255,255,255]);const retained=sdk.screenshot.trimScreenshot(white);assert.equal(retained.top,0);assert.equal(retained.bottom,0);});
for(const colour of [[248,211,35],[255,255,255],[0,0,0],[39,63,65]])test('irregular external contour on '+colour.join(',')+' keeps holes and an exterior chip',()=>{const image=fixture(colour),before=image.data.slice(),prepared=sdk.detect.detectHooverCoin(image),output=sdk.render.isolateHoover(image,prepared.removal);assert.equal(prepared.removal[50*120+92],1,'Exterior-connected chip stays transparent');assert.equal(prepared.removal[70*120+45],0,'Deep enclosed shadow stays inside external contour');assert.equal(prepared.removal[50*120+50],0,'Shiny highlight stays inside');assert.equal(prepared.removal[60*120+55],0);assert.ok(prepared.detection.fullPolygon.length>4);assert.ok(sdk.polygon.simplePolygon(prepared.detection.fullPolygon));assert.deepEqual(image.data,before);for(let p=0;p<120*120;p++){assert.deepEqual(output.data.subarray(p*4,p*4+3),before.subarray(p*4,p*4+3));assert.equal(output.data[p*4+3],prepared.removal[p]?0:before[p*4+3]);}});
test('crop has 20-pixel padding where available and coordinates map to original screenshot',()=>{const image=fixture(),h=image.height+20,data=new Uint8ClampedArray(image.width*h*4);for(let p=0;p<image.width*h;p++)data.set([0,0,0,255],p*4);data.set(image.data,10*image.width*4);const prepared=sdk.detect.detectHooverCoin({width:image.width,height:h,data}),d=prepared.detection;assert.equal(d.trimTop,10);assert.equal(d.trimBottom,10);assert.equal(d.centroid.x+d.crop.left,d.originalCentroid.x);assert.equal(d.centroid.y+d.crop.top,d.originalCentroid.y);assert.deepEqual(d.polygon.map(p=>({x:p.x+d.crop.left,y:p.y+d.crop.top})),d.fullPolygon);assert.equal(d.crop.left,Math.max(0,d.bounds.left-20));});
test('four foreground hoovers finish dust independently without changing any photograph or alpha',()=>{const image=fixture(),before=image.data.slice(),engine=new sdk.contour.ContourHooverQuad(image,sdk.types.DEFAULT_HOOVER_OPTIONS),rasterBefore=engine.world.image.data.slice(),removal=engine.mask.slice(),stats=finish(engine);assert.equal(stats.remaining,0);assert.equal(stats.robots.reduce((sum,b)=>sum+b.consumed,0),stats.eligible);assert.ok(stats.robots.every(b=>b.consumed>0));assert.deepEqual(engine.mask,removal);assert.deepEqual(image.data,before);assert.deepEqual(engine.world.image.data,rasterBefore);assert.ok(engine.snapshot(0).dust.every(v=>v===0));});
test('continuous robot motion stays in the opaque polygon and centroid quadrants',()=>{const engine=new sdk.contour.ContourHooverQuad(fixture(),sdk.types.DEFAULT_HOOVER_OPTIONS),{x:cx,y:cy}=engine.detection.centroid;let rounds=0;while(!engine.done&&rounds++<100000){engine.advance(1);for(const b of engine.robots)if(b.mode!=='idle'){assert.equal(sdk.robots.isCoinEdge(engine.world,b.x,b.y),false);assert.equal(b.id%2===0?b.x<cx:b.x>=cx,true);assert.equal(b.id<2?b.y<cy:b.y>=cy,true);}}assert.equal(engine.done,true);});
test('nearest polygon-edge reflection reverses normal velocity and retains tangential velocity',()=>{const polygon=[{x:10,y:10},{x:80,y:10},{x:80,y:80},{x:10,y:80}],normal=sdk.polygon.nearestNormal({x:81,y:40},polygon),vx=3,vy=2,dot=vx*normal.x+vy*normal.y;assert.equal(vx-2*dot*normal.x,-3);assert.equal(vy-2*dot*normal.y,2);});
test('fast and incremental contour sweeps produce identical export masks',()=>{const a=new sdk.contour.ContourHooverQuad(fixture(),sdk.types.DEFAULT_HOOVER_OPTIONS),b=new sdk.contour.ContourHooverQuad(fixture(),sdk.types.DEFAULT_HOOVER_OPTIONS);finish(a);while(!b.done)b.advance(1);assert.deepEqual(a.mask,b.mask);assert.deepEqual(a.world.mask,b.world.mask);});
test('blank image is not replaced with an invented circular mask',()=>{const image=fixture();for(let i=0;i<image.data.length;i+=4)image.data.set([100,100,100,255],i);assert.throws(()=>sdk.detect.detectHooverCoin(image),/contrast|contour/);});
test('source-in PNG compositing and independent alpha-enabled dust canvas are wired',()=>{const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');assert.match(read('src/lib/pixelhoover/browser.ts'),/source-in/);assert.match(read('src/components/features/pixelhoover/HooverCanvas.tsx'),/alpha:true/);assert.match(read('src/components/features/pixelhoover/HooverCanvas.tsx'),/ph-dust/);assert.match(read('src/lib/pixelhoover.worker.ts'),/ContourHooverQuad/);assert.doesNotMatch(read('src/lib/pixelhoover/detect.ts'),/Hough|fitCircle|convexHull/);});

test('protected perimeter bridges a narrow background-coloured tear but leaves a wide genuine notch',()=>{
 const width=160,height=160,data=new Uint8ClampedArray(width*height*4),bg=[35,40,45,255],coin=[170,165,155,255];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const inside=x>=30&&x<130&&y>=30&&y<130;
  const tear=x>=75&&x<81&&y<55,notch=x>=110&&y>=75&&y<100;
  data.set(inside&&!tear&&!notch?coin:bg,(y*width+x)*4);
 }
 const image={width,height,data},before=data.slice(),plain=sdk.detect.detectHooverCoin(image),protectedCoin=sdk.detect.detectHooverCoin(image,true);
 assert.equal(plain.removal[40*width+77],1,'Baseline removes dark rim detail');
 assert.equal(protectedCoin.removal[40*width+77],0,'Bridged perimeter preserves the original dark pixels');
 assert.equal(protectedCoin.removal[85*width+120],1,'Wide exterior notch is not filled');
 assert.equal(protectedCoin.removal[10*width+10],1,'Exterior stays transparent');
 assert.ok(protectedCoin.detection.bridgedAnalysisPixels>0);
 const engine=new sdk.contour.ContourHooverQuad(image,{...sdk.types.DEFAULT_HOOVER_OPTIONS,mode:'protected'});
 const initial=engine.mask.slice();finish(engine);assert.deepEqual(engine.mask,initial);
 const result=sdk.render.isolateHoover(image,engine.mask);
 for(let p=0;p<width*height;p++){
  assert.deepEqual(result.data.subarray(p*4,p*4+3),before.subarray(p*4,p*4+3));
  assert.equal(result.data[p*4+3],engine.mask[p]?0:before[p*4+3]);
 }
 assert.deepEqual(data,before);
});
