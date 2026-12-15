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
