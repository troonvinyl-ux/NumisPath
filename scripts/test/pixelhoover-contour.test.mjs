import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPixelHoover } from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
// Historical zero-loss/bridge fixtures certify the pre-adaptive comparison,
// not the new intentional inward erosion. adaptive-rim.test.mjs tests the default.
const currentDetect=sdk.detect.detectHooverCoin;
const legacyDetect=(image,protect=false,cleanup=true)=>currentDetect(image,protect,cleanup,false);
const outline=[{x:24,y:23},{x:87,y:20},{x:95,y:38},{x:76,y:44},{x:95,y:55},{x:86,y:88},{x:58,y:96},{x:23,y:84},{x:17,y:54}];
const fixture=(background=[39,63,65])=>{const width=120,height=120,mask=sdk.polygon.polygonMask(outline,width,height),data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=y*width+x;data.set([...(mask[p]?[164+(x+y)%8,158,146]:background),255],p*4);if(mask[p]&&x>45&&x<60&&y>45&&y<60)data.set([249,247,242,255],p*4);if(mask[p]&&x>40&&x<51&&y>65&&y<76)data.set([...background,255],p*4);}return {width,height,data};};
const finish=engine=>{let rounds=0;while(!engine.done&&rounds<200000){engine.advance(100);rounds+=100;}assert.equal(engine.done,true);return engine.stats();};
test('LAB conversion has canonical neutral values and preserves data',()=>{const c=sdk.lab.rgbLab(255,255,255);assert.ok(Math.abs(c.l-100)<.001);assert.ok(Math.abs(c.a)<.001);assert.ok(Math.abs(c.b)<.001);const image=fixture(),before=image.data.slice();sdk.lab.labDifference(image,sdk.lab.borderLab(image));assert.deepEqual(image.data,before);});
test('trim neutral screenshot bars with sparse status icons, but keep white photo margins',()=>{const image=fixture(),height=image.height+24,data=new Uint8ClampedArray(image.width*height*4);for(let p=0;p<image.width*height;p++)data.set([255,255,255,255],p*4);for(let y=0;y<14;y++)for(let x=0;x<image.width;x++)data.set([0,0,0,255],(y*image.width+x)*4);data.set([255,255,255,255],4*4);data.set(image.data,14*image.width*4);const trim=sdk.screenshot.trimScreenshot({width:image.width,height,data});assert.equal(trim.top,14);assert.equal(trim.bottom,10);assert.deepEqual(trim.image.data,image.data);const white=fixture([255,255,255]);const retained=sdk.screenshot.trimScreenshot(white);assert.equal(retained.top,0);assert.equal(retained.bottom,0);});
for(const colour of [[248,211,35],[255,255,255],[0,0,0],[39,63,65]])test('irregular external contour on '+colour.join(',')+' keeps holes and an exterior chip',()=>{const image=fixture(colour),before=image.data.slice(),prepared=legacyDetect(image),output=sdk.render.isolateHoover(image,prepared.removal);assert.equal(prepared.removal[50*120+92],1,'Exterior-connected chip stays transparent');assert.equal(prepared.removal[70*120+45],0,'Deep enclosed shadow stays inside external contour');assert.equal(prepared.removal[50*120+50],0,'Shiny highlight stays inside');assert.equal(prepared.removal[60*120+55],0);assert.ok(prepared.detection.fullPolygon.length>4);assert.ok(sdk.polygon.simplePolygon(prepared.detection.fullPolygon));assert.deepEqual(image.data,before);for(let p=0;p<120*120;p++){assert.deepEqual(output.data.subarray(p*4,p*4+3),before.subarray(p*4,p*4+3));assert.equal(output.data[p*4+3],prepared.removal[p]?0:before[p*4+3]);}});
test('crop has 20-pixel padding where available and coordinates map to original screenshot',()=>{const image=fixture(),h=image.height+20,data=new Uint8ClampedArray(image.width*h*4);for(let p=0;p<image.width*h;p++)data.set([0,0,0,255],p*4);data.set(image.data,10*image.width*4);const prepared=legacyDetect({width:image.width,height:h,data}),d=prepared.detection;assert.equal(d.trimTop,10);assert.equal(d.trimBottom,10);assert.equal(d.centroid.x+d.crop.left,d.originalCentroid.x);assert.equal(d.centroid.y+d.crop.top,d.originalCentroid.y);assert.deepEqual(d.polygon.map(p=>({x:p.x+d.crop.left,y:p.y+d.crop.top})),d.fullPolygon);assert.equal(d.crop.left,Math.max(0,d.bounds.left-20));});
test('four foreground hoovers finish dust independently without changing any photograph or alpha',()=>{const image=fixture(),before=image.data.slice(),engine=new sdk.contour.ContourHooverQuad(image,sdk.types.DEFAULT_HOOVER_OPTIONS),rasterBefore=engine.world.image.data.slice(),removal=engine.mask.slice(),stats=finish(engine);assert.equal(stats.remaining,0);assert.equal(stats.robots.reduce((sum,b)=>sum+b.consumed,0),stats.eligible);assert.ok(stats.robots.every(b=>b.consumed>0));assert.deepEqual(engine.mask,removal);assert.deepEqual(image.data,before);assert.deepEqual(engine.world.image.data,rasterBefore);assert.ok(engine.snapshot(0).dust.every(v=>v===0));});
test('continuous robot motion stays in the opaque polygon and centroid quadrants',()=>{const engine=new sdk.contour.ContourHooverQuad(fixture(),sdk.types.DEFAULT_HOOVER_OPTIONS),{x:cx,y:cy}=engine.detection.centroid;let rounds=0;while(!engine.done&&rounds++<100000){engine.advance(1);for(const b of engine.robots)if(b.mode!=='idle'){assert.equal(sdk.robots.isCoinEdge(engine.world,b.x,b.y),false);assert.equal(b.id%2===0?b.x<cx:b.x>=cx,true);assert.equal(b.id<2?b.y<cy:b.y>=cy,true);}}assert.equal(engine.done,true);});
test('nearest polygon-edge reflection reverses normal velocity and retains tangential velocity',()=>{const polygon=[{x:10,y:10},{x:80,y:10},{x:80,y:80},{x:10,y:80}],normal=sdk.polygon.nearestNormal({x:81,y:40},polygon),vx=3,vy=2,dot=vx*normal.x+vy*normal.y;assert.equal(vx-2*dot*normal.x,-3);assert.equal(vy-2*dot*normal.y,2);});
test('fast and incremental contour sweeps produce identical export masks',()=>{const a=new sdk.contour.ContourHooverQuad(fixture(),sdk.types.DEFAULT_HOOVER_OPTIONS),b=new sdk.contour.ContourHooverQuad(fixture(),sdk.types.DEFAULT_HOOVER_OPTIONS);finish(a);while(!b.done)b.advance(1);assert.deepEqual(a.mask,b.mask);assert.deepEqual(a.world.mask,b.world.mask);});
test('blank image is not replaced with an invented circular mask',()=>{const image=fixture();for(let i=0;i<image.data.length;i+=4)image.data.set([100,100,100,255],i);assert.throws(()=>legacyDetect(image),/contrast|contour/);});
test('source-in PNG compositing and independent alpha-enabled dust canvas are wired',()=>{const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');assert.match(read('src/lib/pixelhoover/browser.ts'),/source-in/);assert.match(read('src/components/features/pixelhoover/HooverCanvas.tsx'),/alpha:true/);assert.match(read('src/components/features/pixelhoover/HooverCanvas.tsx'),/ph-dust/);assert.match(read('src/lib/pixelhoover.worker.ts'),/ContourHooverQuad/);assert.doesNotMatch(read('src/lib/pixelhoover/detect.ts'),/Hough|fitCircle|convexHull/);});

test('protected perimeter bridges a narrow background-coloured tear but leaves a wide genuine notch',()=>{
 const width=160,height=160,data=new Uint8ClampedArray(width*height*4),bg=[35,40,45,255],coin=[170,165,155,255];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const inside=x>=30&&x<130&&y>=30&&y<130;
  const tear=x>=75&&x<81&&y<55,notch=x>=110&&y>=75&&y<100;
  data.set(inside&&!tear&&!notch?coin:bg,(y*width+x)*4);
 }
 const image={width,height,data},before=data.slice(),plain=legacyDetect(image),protectedCoin=legacyDetect(image,true);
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

function metallicRimFixture(){
 const width=240,height=240,profile=[{x:65,y:44},{x:142,y:35},{x:182,y:55},{x:199,y:86},{x:194,y:117},{x:177,y:135},{x:196,y:153},{x:177,y:189},{x:133,y:205},{x:70,y:195},{x:42,y:148},{x:47,y:94}],truth=sdk.polygon.polygonMask(profile,width,height),data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x,shadow=Math.max(0,1-Math.hypot((x-54)/38,(y-187)/34));
  let rgb=Array(3).fill(Math.round(224-65*shadow));
  if(truth[p]){rgb=[135,134,132];if(x>=181&&y>=68&&y<=111)rgb=[247,247,247];if(x>85&&x<119&&y>90&&y<125)rgb=[224,224,224];}
  data.set([...rgb,255],p*4);
 }
 return {image:{width,height,data},truth};
}
test('legacy protected comparison recovers blown-out metallic rim and removes shallow neutral cast-shadow bleed',()=>{
 const {image,truth}=metallicRimFixture(),{width:w,height:h}=image,before=image.data.slice();
 assert.equal(sdk.types.DEFAULT_HOOVER_OPTIONS.mode,'protected');
 const base=legacyDetect(image),result=legacyDetect(image,true),d=result.detection;
 const highlight=85*w+194,shadow=190*w+45,interior=105*w+105,notch=136*w+185;
 assert.equal(truth[highlight],1);assert.equal(base.removal[highlight],1);assert.equal(result.removal[highlight],0);
 assert.equal(truth[shadow],0);assert.equal(base.removal[shadow],0);assert.equal(result.removal[shadow],1);
 assert.equal(result.removal[interior],0,'Paper-coloured internal detail survives');
 assert.equal(truth[notch],0);assert.equal(result.removal[notch],1,'Broad irregular flan notch stays open');
 assert.ok(d.edgeSupportedAnalysisPixels>0&&d.shadowSuppressedAnalysisPixels>0&&d.bridgeRadius>=7&&d.bridgeRadius<=12);
 let beforeLost=0,afterLost=0,beforeExtra=0,afterExtra=0;
 for(let p=0;p<truth.length;p++){if(truth[p]){beforeLost+=base.removal[p];afterLost+=result.removal[p];}else{beforeExtra+=1-base.removal[p];afterExtra+=1-result.removal[p];}}
 assert.ok(beforeLost>0);assert.equal(afterLost,0,'All known coin pixels retained in this synthetic fixture');assert.equal(d.textureRimSupport,undefined,'Smooth substrate cannot trigger texture trimming');assert.ok(afterExtra<beforeExtra,'Attached background reduced');
 const mask=sdk.polygon.polygonMask(d.fullPolygon,w,h),output=sdk.render.isolateHoover(image,result.removal);
 for(let p=0;p<mask.length;p++){assert.equal(result.removal[p],1-mask[p]);assert.equal(output.data[p*4+3],mask[p]?255:0);if(mask[p])assert.deepEqual(output.data.subarray(p*4,p*4+4),before.subarray(p*4,p*4+4));}
 assert.deepEqual(image.data,before);
});
test('protected masking rejects missing alpha inside the perimeter rather than manufacturing coin pixels',()=>{
 const {image}=metallicRimFixture();image.data[(105*image.width+105)*4+3]=0;
 assert.throws(()=>legacyDetect(image,true),/pre-existing transparency/);
});
test('actual bounce reflects off a sloping perimeter and fractional centroid divider',()=>{
 const width=100,height=100,polygon=[{x:20,y:45},{x:45,y:20},{x:80,y:20},{x:80,y:80},{x:20,y:80}],divider={x:50.25,y:50.25};
 const gate=Uint8Array.from(sdk.polygon.polygonMask(polygon,width,height),v=>v?2:0),data=new Uint8ClampedArray(width*height*4).fill(255),remaining=new Uint32Array(4);
 for(let p=0;p<gate.length;p++)if(gate[p])remaining[sdk.robots.quadrant(p%width+.5,Math.floor(p/width)+.5,width,height,divider.x,divider.y)]++;
 const world={image:{width,height,data},options:sdk.types.DEFAULT_HOOVER_OPTIONS,gate,mask:new Uint8Array(width*height),visited:new Uint8Array(width*height),directions:new Uint8Array(width*height),brushed:new Uint8Array(width*height),remaining,consumed:0,random:()=>.5,polygon,divider};
 const bot=sdk.robots.createRobots(width,height,divider.x,divider.y)[0],memory={stack:new Int32Array(2500),depth:0,scan:0,bounceVisits:new Map()};
 Object.assign(bot,{x:33.5,y:33.5,vx:-4,vy:-2,radius:1,steps:1});
 sdk.robots.bounce(world,bot,memory);
 assert.ok(Math.abs(bot.vx-2)<1e-8&&Math.abs(bot.vy-4)<1e-8,'Sloping-edge normal reflection, not axis reversal');
 assert.equal(bot.boundaryBounces,1);assert.equal(sdk.robots.isCoinEdge(world,bot.x,bot.y),false);
 Object.assign(bot,{x:48.5,y:42.5,vx:3,vy:.5});
 sdk.robots.bounce(world,bot,memory);
 assert.equal(bot.dividerBounces,1);assert.equal(bot.vx,-3);assert.equal(bot.vy,.5);assert.ok(bot.x<divider.x&&bot.y<divider.y);
});
test('protected perimeter sweep finishes without changing the immutable binary export mask',()=>{
 const {image}=metallicRimFixture(),original=image.data.slice(),engine=new sdk.contour.ContourHooverQuad(image,sdk.types.DEFAULT_HOOVER_OPTIONS),initial=engine.mask.slice(),photograph=engine.world.image.data.slice();
 let rounds=0;
 while(!engine.done&&rounds++<200000){engine.advance(1);for(const bot of engine.robots)if(bot.mode!=='idle'){
  assert.equal(sdk.robots.isCoinEdge(engine.world,bot.x,bot.y),false);
  const d=engine.detection.centroid;assert.equal(sdk.robots.quadrant(bot.x,bot.y,engine.world.image.width,engine.world.image.height,d.x,d.y),bot.id);
 }}
 assert.equal(engine.done,true);assert.equal(engine.stats().remaining,0);assert.deepEqual(engine.mask,initial);assert.deepEqual(engine.world.image.data,photograph);assert.deepEqual(image.data,original);
 assert.ok(engine.robots.some(b=>b.boundaryBounces>0));
});

test('large perimeter repair completes with a warning rather than rejecting recovered interior',()=>{
 const width=240,height=240,data=new Uint8ClampedArray(width*height*4);
 const outline=[{x:45,y:45},{x:130,y:34},{x:195,y:63},{x:205,y:122},{x:186,y:178},{x:135,y:204},{x:59,y:193},{x:34,y:123}];
 const truth=sdk.polygon.polygonMask(outline,width,height);
 // A large paper-coloured highlight is connected to the exterior by a narrow
 // opening. Sealing only the opening restores a large enclosed region.
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x,burnout=(x>=65&&x<=170&&y>=70&&y<=170)||(x>=170&&y>=112&&y<=125);
  data.set(truth[p]&&!burnout?[100,105,110,255]:[232,232,232,255],p*4);
 }
 const before=data.slice(),image={width,height,data},result=legacyDetect(image,true),d=result.detection;
 assert.ok(d.bridgedAreaFraction>.15,'This would have triggered the previous hard limit');
 assert.match(d.warnings.join(' '),/Large perimeter repair/);
 assert.equal(result.removal[120*width+120],0,'Restore the enclosed bright interior');
 assert.equal(result.removal[118*width+194],0,'Restore the broken rim opening');
 assert.equal(result.removal[10*width+10],1,'Outside background remains transparent');
 assert.ok(d.bridgeRadius<=12&&sdk.polygon.simplePolygon(d.fullPolygon));
 const mask=sdk.polygon.polygonMask(d.fullPolygon,width,height),exported=sdk.render.isolateHoover(image,result.removal);
 for(let p=0;p<mask.length;p++){assert.equal(result.removal[p],1-mask[p]);assert.equal(exported.data[p*4+3],mask[p]?255:0);if(mask[p])assert.deepEqual(exported.data.subarray(p*4,p*4+4),before.subarray(p*4,p*4+4));}
 const engine=new sdk.contour.ContourHooverQuad(image,sdk.types.DEFAULT_HOOVER_OPTIONS),saved=engine.mask.slice();finish(engine);
 assert.deepEqual(engine.mask,saved);assert.equal(engine.stats().remaining,0);assert.deepEqual(data,before);
});

test('legacy evidence-guarded cleanup removes noisy grey rim spikes without losing the known coin',()=>{
 const width=240,height=240,profile=[{x:65,y:44},{x:142,y:35},{x:182,y:55},{x:199,y:86},{x:194,y:117},{x:177,y:135},{x:196,y:153},{x:177,y:189},{x:133,y:205},{x:70,y:195},{x:42,y:148},{x:47,y:94}],truth=sdk.polygon.polygonMask(profile,width,height),data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const p=y*width+x,grain=((x*53+y*97+x*y*17)%17)-8,grey=224+grain;data.set(truth[p]?[135,134,132,255]:[grey,grey,grey,255],p*4);}
 const spikes=[];
 for(const y of [62,77,95,114,157,171,184]){
  let right=0;for(let x=0;x<width;x++)if(truth[y*width+x])right=x;
  for(let x=right+1;x<=right+7;x++){const p=y*width+x;spikes.push(p);data.set([164,164,164,255],p*4);}
 }
 const image={width,height,data},original=data.slice(),oldMask=legacyDetect(image,true,false),newMask=legacyDetect(image,true,true);
 assert.equal(sdk.types.DEFAULT_HOOVER_OPTIONS.rimCleanup,true);
 assert.equal(spikes.filter(p=>!oldMask.removal[p]).length,49);
 assert.equal(spikes.filter(p=>!newMask.removal[p]).length,0,'All seven attached grey streaks are transparent');
 let extraOld=0,extraNew=0,lost=0;
 for(let p=0;p<truth.length;p++){if(truth[p])lost+=newMask.removal[p];else{extraOld+=1-oldMask.removal[p];extraNew+=1-newMask.removal[p];}}
 assert.equal(lost,0,'No known coin pixels lost');assert.equal(newMask.detection.textureRimSupport,undefined,'Fine paper grain alone is insufficient evidence for texture trimming');assert.ok(extraNew<extraOld*.03,'Background fringe reduced by more than 97%');
 assert.ok(newMask.detection.smoothedFringePixels>0&&newMask.detection.shavedHaloPixels>0&&newMask.detection.guardedRimPixels>0);
 const binary=sdk.polygon.polygonMask(newMask.detection.fullPolygon,width,height),isolated=sdk.render.isolateHoover(image,newMask.removal);
 for(let p=0;p<binary.length;p++){assert.equal(isolated.data[p*4+3],binary[p]?255:0);if(binary[p])assert.deepEqual(isolated.data.subarray(p*4,p*4+4),original.subarray(p*4,p*4+4));}
 const engine=new sdk.contour.ContourHooverQuad(image,sdk.types.DEFAULT_HOOVER_OPTIONS),adaptiveMask=currentDetect(image,true,true).removal;assert.deepEqual(engine.mask,adaptiveMask);finish(engine);assert.deepEqual(engine.mask,adaptiveMask);assert.deepEqual(image.data,original);
 const comparison=new sdk.contour.ContourHooverQuad(image,{...sdk.types.DEFAULT_HOOVER_OPTIONS,rimCleanup:false});assert.deepEqual(comparison.mask,oldMask.removal);
});

test('visible clipped coin can be exported at each photograph edge with diagnostics and no manufactured pixels',()=>{
 const width=160,height=160,profile=[{x:-20,y:38},{x:70,y:20},{x:125,y:48},{x:137,y:90},{x:112,y:130},{x:48,y:140},{x:-10,y:113}];
 const expected=['left','top','right','bottom'];
 for(let turn=0;turn<4;turn++){
  let rotated=profile.map(p=>({...p}));for(let r=0;r<turn;r++)rotated=rotated.map(p=>({x:width-p.y,y:p.x}));
  const truth=sdk.polygon.polygonMask(rotated,width,height),data=new Uint8ClampedArray(width*height*4);
  for(let p=0;p<truth.length;p++)data.set(truth[p]?[125,115,105,255]:[230,230,230,255],p*4);
  const original=data.slice(),image={width,height,data},result=legacyDetect(image,true,true),d=result.detection;
  assert.deepEqual(d.edgeContacts,[expected[turn]]);assert.equal(d.textureRimSupport,undefined,'An intensity step alone is not textured substrate');
  assert.match(d.warnings.join(' '),/visible portion can be exported/);
  assert.ok(d.fullPolygon.every(p=>p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height));
  const binary=sdk.polygon.polygonMask(d.fullPolygon,width,height),exported=sdk.render.isolateHoover(image,result.removal);
  for(let p=0;p<truth.length;p++){
   if(truth[p])assert.equal(result.removal[p],0,'Visible known coin material is retained, including the frame edge');
   assert.equal(exported.data[p*4+3],binary[p]?255:0);
   if(binary[p])assert.deepEqual(exported.data.subarray(p*4,p*4+4),original.subarray(p*4,p*4+4));
  }
  assert.equal(exported.width,width);assert.equal(exported.height,height);assert.deepEqual(data,original);
  if(turn===0){const engine=new sdk.contour.ContourHooverQuad(image,sdk.types.DEFAULT_HOOVER_OPTIONS);const saved=engine.mask.slice();finish(engine);assert.deepEqual(engine.mask,saved);assert.equal(engine.stats().remaining,0);}
 }
 assert.deepEqual(legacyDetect(fixture(),true).detection.edgeContacts,[],'A fully visible coin does not receive an edge-contact warning');
});

test('chromatic cast shadow refines only a supported outer band without losing copper or genuine irregularity',()=>{
 const w=320,h=320,cx=160,cy=160,count=360;
 const truth=Array.from({length:count},(_,i)=>{const a=i*Math.PI*2/count,r=100+6*Math.sin(a*3)+3*Math.cos(a*7);return {x:cx+r*Math.cos(a),y:cy+r*Math.sin(a)}});
 const coarse=truth.map((p,i)=>{const a=i*Math.PI*2/count,d=Math.max(0,1-Math.abs(i-135)/58)*30;return {x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)}});
 const m=sdk.polygon.polygonMask(truth,w,h),c=sdk.polygon.polygonMask(coarse,w,h),data=new Uint8ClampedArray(w*h*4);
 for(let p=0;p<m.length;p++)data.set([...(m[p]?[75,38,23]:c[p]?[110,100,78]:[220,200,156]),255],p*4);
 const shadow=sdk.shadow.refineChromaticShadow({width:w,height:h,data},w,h,coarse);
 assert.ok(shadow,'paper-matching shadow is detected');
 const result=sdk.polygon.polygonMask(shadow.outline,w,h);let attached=0,removed=0,lost=0;for(let p=0;p<m.length;p++){if(c[p]&&!m[p]){attached++;if(!result[p])removed++;}if(m[p]&&!result[p])lost++;}
 assert.equal(lost,0,'every copper pixel remains inside closed mask');
 assert.ok(removed/attached>.55,'most of the supported shadow is trimmed');
 assert.equal(sdk.shadow.refineChromaticShadow({width:w,height:h,data},w,h,truth),undefined,'clean rim untouched');
});
