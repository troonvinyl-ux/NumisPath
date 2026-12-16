import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { loadEngine } from './support/numisedge-loader.mjs';
const {engine,fixtures,dispose}=await loadEngine();after(dispose);
const ids=Object.keys(engine.ALGORITHMS);
for(const id of ids)test(id+' independently returns the versioned contract without changing input',()=>{
 const {image,truth}=fixtures.syntheticFixture('square',160),before=image.data.slice();
 const result=engine.processImage(id,image,engine.defaults(id));
 assert.deepEqual(image.data,before);assert.equal(result.algorithmId,id);assert.equal(typeof result.algorithmVersion,'string');assert.equal(result.foregroundMask.length,160*160);assert.equal(result.rawForegroundMask.length,160*160);
 for(const key of ['processingTimeMs','foregroundPixelCount','foregroundCoverage','confidence'])assert.ok(Number.isFinite(result[key]),key);
 assert.ok(result.processingTimeMs>=0);assert.ok(result.confidence>=0&&result.confidence<=1);assert.ok(Array.isArray(result.boundaryCoordinates));assert.ok(Array.isArray(result.warnings));assert.ok(Array.isArray(result.diagnosticImages));assert.equal(typeof result.success,'boolean');
 assert.ok([...result.foregroundMask].every(v=>v===0||v===1));const measured=engine.accuracy(result.foregroundMask,truth,160,160);assert.ok(measured.iou>=0&&measured.iou<=1);
 const again=engine.processImage(id,image,engine.defaults(id));assert.deepEqual(again.foregroundMask,result.foregroundMask,'deterministic mask');
});
for(const id of ['colour','region'])for(const shape of ['circle','square','hexagon','octagon','hammered'])test(id+' preserves exact independently generated '+shape+' pixels',()=>{
 const {image,truth}=fixtures.syntheticFixture(shape,160),result=engine.processImage(id,image),score=engine.accuracy(result.foregroundMask,truth,160,160);
 assert.equal(score.iou,1);assert.equal(score.falsePositive,0);assert.equal(score.falseNegative,0);assert.deepEqual(result.foregroundMask,truth);
});
test('colour threshold changes classification; not geometric recognition',()=>{const {image}=fixtures.syntheticFixture('similar',160);assert.equal(engine.processImage('colour',image).foregroundPixelCount,0);assert.ok(engine.processImage('colour',image,{colourThreshold:1}).foregroundPixelCount>0);});
test('region fails honestly when no background seed is accepted',()=>{const {image}=fixtures.syntheticFixture('circle',160);const result=engine.processImage('region',image,{seeds:'custom',seedX:.5,seedY:.5});assert.equal(result.success,false);assert.ok(result.warnings.some(w=>w.includes('No seeds')));});
test('gradient returns enclosing evidence for a plain square without forcing a circle',()=>{const {image}=fixtures.syntheticFixture('square',160);const result=engine.processImage('gradient',image,{noiseRadius:0,edgeLow:6,edgeHigh:12});assert.ok(result.foregroundPixelCount>0);assert.ok(result.diagnosticImages.some(d=>d.id==='candidates'));});
test('texture fails on indistinguishable flat foreground and background texture',()=>{const {image}=fixtures.syntheticFixture('circle',160);const result=engine.processImage('texture',image);assert.equal(result.success,false);assert.ok(result.warnings.some(w=>w.includes('indistinguishable')));});
test('texture executes descriptors on engraved synthetic metal',()=>{const {image}=fixtures.syntheticFixture('textured',160);const result=engine.processImage('texture',image);assert.ok(result.foregroundPixelCount>0);assert.ok(result.diagnosticImages.some(d=>d.id==='entropy'));});
test('radial samples 360 directions and allows noncircular boundary distances',()=>{const {image}=fixtures.syntheticFixture('square',160);const result=engine.processImage('radial',image);assert.equal(result.profiles.length,360);const radii=result.profiles.map(p=>p.selectedRadius).filter(r=>r!==null);assert.ok(radii.length);assert.ok(Math.max(...radii)-Math.min(...radii)>10);});
test('gradient and radial do not invent evidence on a uniform raster',()=>{const image={width:64,height:64,data:new Uint8ClampedArray(64*64*4).fill(128)};for(let i=3;i<image.data.length;i+=4)image.data[i]=255;for(const id of ['gradient','radial']){const r=engine.processImage(id,image);assert.equal(r.success,false);assert.equal(r.foregroundPixelCount,0);}});

for(const shape of ['circle','square','hexagon','octagon','hammered','multicolour','offcentre'])test('outline & fill finds exact exterior for '+shape,()=>{
 const {image,truth}=fixtures.syntheticFixture(shape,320),result=engine.processImage('outline',image),score=engine.accuracy(result.foregroundMask,truth,320,320);
 assert.equal(result.success,true);assert.equal(score.iou,1);assert.equal(result.statistics.holes,0);
});
test('outline & fill preserves internal details that have exactly the background colour',()=>{
 const {image,truth}=fixtures.syntheticFixture('square',160);
 // Red inscriptions and enclosed islands in a black square match its red background exactly.
 for(let y=45;y<65;y++)for(let x=45;x<100;x++)image.data.set([255,0,0,255],(y*160+x)*4);
 const before=image.data.slice(),result=engine.processImage('outline',image);
 assert.equal(result.success,true);assert.deepEqual(result.foregroundMask,truth);assert.equal(result.statistics.holes,0);assert.deepEqual(image.data,before);
 const white=result.diagnosticImages.find(d=>d.id==='white-composite');
 assert.ok(white);for(let i=0;i<truth.length;i++)assert.deepEqual([...white.data.subarray(i*4,i*4+4)],truth[i]?[...before.subarray(i*4,i*4+4)]:[255,255,255,255]);
});
test('outline & fill rejects a featureless raster rather than fabricating a fence',()=>{
 const image={width:64,height:64,data:new Uint8ClampedArray(64*64*4).fill(140)};for(let i=3;i<image.data.length;i+=4)image.data[i]=255;
 const r=engine.processImage('outline',image);assert.equal(r.success,false);assert.equal(r.foregroundPixelCount,0);
});
test('outline & fill does not certify a subject cut off by the photograph edge',()=>{
 const image={width:100,height:100,data:new Uint8ClampedArray(100*100*4)};
 for(let y=0;y<100;y++)for(let x=0;x<100;x++)image.data.set(x<65&&y>=20&&y<80?[0,0,0,255]:[255,0,0,255],(y*100+x)*4);
 const r=engine.processImage('outline',image);assert.equal(r.success,false);assert.ok(r.warnings.some(w=>w.includes('photograph edge')));
});
test('outline & fill is resilient to a separate coin-coloured object contaminating a minor perimeter segment',()=>{
 const {image,truth}=fixtures.syntheticFixture('circle',160);
 for(let y=0;y<17;y++)for(let x=0;x<35;x++)image.data.set([0,0,0,255],(y*160+x)*4);
 const r=engine.processImage('outline',image);assert.deepEqual(r.foregroundMask,truth);assert.equal(r.success,true);
});

for(const shape of ['circle','square','hexagon','octagon','hammered','similar','offcentre'])test('adaptive threshold detects exact exterior of '+shape,()=>{
 const {image,truth}=fixtures.syntheticFixture(shape,320),result=engine.processImage('threshold',image),score=engine.accuracy(result.foregroundMask,truth,320,320);
 assert.equal(result.success,true);assert.equal(score.iou,1);assert.equal(result.statistics.holes,0);
});
test('adaptive threshold tests both bright and dark polarity without choosing frame-connected background',()=>{
 for(const invert of [false,true]){
  const {image,truth}=fixtures.syntheticFixture('square',160);
  for(let i=0;i<truth.length;i++)image.data.set((truth[i]!==Number(invert))?[240,240,240,255]:[25,25,25,255],i*4);
  const r=engine.processImage('threshold',image);
  assert.equal(r.success,true);assert.deepEqual(r.foregroundMask,truth);
  assert.ok(r.warnings.some(w=>w.includes('Selected '+(invert?'dark':'bright')+' polarity')));
 }
});
test('threshold contour fills internal details matching background; RGB is unchanged',()=>{
 const {image,truth}=fixtures.syntheticFixture('square',160);
 for(let y=45;y<65;y++)for(let x=45;x<100;x++)image.data.set([255,0,0,255],(y*160+x)*4);
 const before=image.data.slice(),result=engine.processImage('threshold',image);
 assert.equal(result.success,true);assert.deepEqual(result.foregroundMask,truth);assert.deepEqual(image.data,before);
 const white=result.diagnosticImages.find(d=>d.id==='white-composite');
 for(let i=0;i<truth.length;i++)assert.deepEqual([...white.data.subarray(i*4,i*4+4)],truth[i]?[...before.subarray(i*4,i*4+4)]:[255,255,255,255]);
});
test('threshold does not invent a fence on a featureless or frame-connected source',()=>{
 const image={width:100,height:100,data:new Uint8ClampedArray(100*100*4)};
 for(let i=0;i<10000;i++)image.data.set([120,120,120,255],i*4);
 assert.equal(engine.processImage('threshold',image).success,false);
 for(let y=0;y<100;y++)for(let x=0;x<100;x++)image.data.set(x<65&&y>=20&&y<80?[0,0,0,255]:[255,0,0,255],(y*100+x)*4);
 assert.equal(engine.processImage('threshold',image).success,false);
});
test('threshold exposes explicit kernel, manual cutoff and polarity parameters',()=>{
 const {image}=fixtures.syntheticFixture('circle',160),a=engine.processImage('threshold',image,{thresholdMode:'fixed',fixedThreshold:100,blurKernel:'11',polarity:'bright'});
 assert.equal(a.success,false);assert.ok(a.warnings.some(w=>w.includes('11 × 11')&&w.includes('100')));
 assert.throws(()=>engine.processImage('threshold',image,{blurKernel:'9'}));
});
test('focus contains the outside-in experiment and two existing comparators; all earlier methods still callable',()=>{
 assert.deepEqual(engine.FOCUSED_ALGORITHMS,['outside','outline','threshold']);
 assert.equal(Object.keys(engine.ALGORITHMS).length,8);
});

for(const shape of ['circle','square','hexagon','octagon','hammered','contrasting','offcentre'])test('outside-in detects exact '+shape+' without fitting a circle',()=>{
 const {image,truth}=fixtures.syntheticFixture(shape,320),before=image.data.slice(),r=engine.processImage('outside',image);
 assert.equal(r.success,true);assert.deepEqual(r.foregroundMask,truth);assert.deepEqual(image.data,before);
 assert.equal(r.statistics.holes,0);assert.ok(r.diagnosticImages.some(d=>d.id==='first-stops'));assert.ok(r.diagnosticImages.some(d=>d.id==='scan-agreement'));
 const out=engine.render(image,r.foregroundMask),box=out.sourceBounds,bw=box.right-box.left+1,bh=box.bottom-box.top+1,ox=Math.floor((out.width-bw)/2),oy=Math.floor((out.height-bh)/2);
 for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){const i=(y*out.width+x)*4;if(out.data[i+3]){const j=((y-oy+box.top)*image.width+x-ox+box.left)*4;assert.deepEqual(out.data.subarray(i,i+4),before.subarray(j,j+4));}}
});
test('outside-in stops before inner lettering; either polarity accepts dark or bright silhouettes',()=>{
 for(const invert of [false,true]){
  const {image,truth}=fixtures.syntheticFixture('square',160),bg=invert?20:235,fg=invert?235:20;
  for(let i=0;i<truth.length;i++){const v=truth[i]?fg:bg;image.data.set([v,v,v,255],i*4);}
  for(let y=50;y<60;y++)for(let x=50;x<100;x++)image.data.set([bg,bg,bg,255],(y*160+x)*4);
  const r=engine.processImage('outside',image,{polarity:'either'});
  assert.equal(r.success,true);assert.deepEqual(r.foregroundMask,truth);
 }
});
test('outside-in does not hallucinate a fence on uniform or low-differential source',()=>{
 const image={width:64,height:64,data:new Uint8ClampedArray(64*64*4).fill(160)};for(let i=3;i<image.data.length;i+=4)image.data[i]=255;
 assert.equal(engine.processImage('outside',image).success,false);
 const f=fixtures.syntheticFixture('similar',160);
 assert.equal(engine.processImage('outside',f.image).success,false);
 assert.deepEqual(engine.processImage('outside',f.image,{minimumDifferential:8}).foregroundMask,f.truth);
 assert.throws(()=>engine.processImage('outside',f.image,{lineSupport:2}));
});
test('outside-in warns rather than accepting conflicting multi-colour scanline evidence',()=>{
 const {image}=fixtures.syntheticFixture('multicolour',320),r=engine.processImage('outside',image);
 assert.equal(r.success,false);assert.ok(r.warnings.some(w=>w.includes('disagree too strongly')));
});
test('outside-in tolerates interior engraved texture on a plain surface',()=>{
 const {image,truth}=fixtures.syntheticFixture('textured',320),r=engine.processImage('outside',image);
 assert.equal(r.success,true);assert.ok(engine.accuracy(r.foregroundMask,truth,320,320).iou>.96);
});

test('outside-in negative reverses the analysis image but keeps exact automatic-polarity two-colour mask',()=>{
 const {image,truth}=fixtures.syntheticFixture('circle',160),before=image.data.slice();
 const baseline=engine.processImage('outside',image),negative=engine.processImage('outside',image,{analysisInvert:'on'});
 assert.deepEqual(negative.foregroundMask,truth);assert.deepEqual(negative.foregroundMask,baseline.foregroundMask);assert.deepEqual(image.data,before);
 const a=baseline.diagnosticImages.find(d=>d.id==='analysis-input'),b=negative.diagnosticImages.find(d=>d.id==='analysis-input');
 for(let i=0;i<a.data.length;i+=4){assert.equal(a.data[i]+b.data[i],255);assert.equal(b.data[i+3],255);}
});
test('analysis settings expose genuine channel and tone changes without recolouring the source',()=>{
 const {image}=fixtures.syntheticFixture('circle',160),before=image.data.slice();
 const red=engine.processImage('outside',image,{analysisMode:'red channel',analysisTone:'posterize',posterizeLevels:4});
 const blue=engine.processImage('outside',image,{analysisMode:'blue channel'});
 assert.equal(red.success,true);assert.equal(blue.success,false);assert.deepEqual(image.data,before);
 const saturation=engine.processImage('threshold',image,{analysisMode:'saturation map',analysisInvert:'on'});
 assert.equal(saturation.success,true);assert.deepEqual(image.data,before);
 assert.throws(()=>engine.processImage('outside',image,{analysisMode:'unknown'}));
 assert.throws(()=>engine.processImage('threshold',image,{posterizeLevels:2.5}));
});
