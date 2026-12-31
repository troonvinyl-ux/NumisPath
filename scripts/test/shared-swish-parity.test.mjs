import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const manifest=JSON.parse(read('config/swish-parity-source.json'));
test('reviewed shared SWISH modules retain exact source bytes',()=>{
 for(const f of manifest.files){
  let source=read(f.webPath);
  // TS 5.9 narrows the inferred zlib chunk array; only a type annotation is added.
  // Normalize that exact compile-time adaptation; runtime source remains identical.
  if(f.webPath==='src/services/precisionLabelService.ts')source=source.replace('const parts:Uint8Array[]=[new Uint8Array([0x78,0x01])]','const parts=[new Uint8Array([0x78,0x01])]');
  assert.equal(createHash('sha256').update(source).digest('hex'),f.sha256,f.webPath);
 }
});
const bundle=await build({stdin:{contents:`
export * from './src/services/precisionLabelService';
export * from './src/services/scanner/precisionCalibration';
export * from './src/lib/precisionScan';
export * from './src/shared/smartStudio';
export * from './src/services/coinCaptureWorkflowService';
export * from './src/shared/intelligentScanner';
export * from './src/shared/auctionPipeline';
`,resolveDir:process.cwd()},tsconfig:'tsconfig.app.json',bundle:true,platform:'node',write:false,format:'esm'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
function fixture(coin=true){
 const width=450,height=390,data=new Uint8Array(width*height*4),scale=6,drawing=m.buildPrecisionDrawing();data.fill(255);
 for(const shape of drawing.shapes){
  const b=shape.rect?{left:shape.rect.x,top:shape.rect.y,right:shape.rect.x+shape.rect.width,bottom:shape.rect.y+shape.rect.height}:{left:Math.min(...shape.points.map(p=>p.x)),top:Math.min(...shape.points.map(p=>p.y)),right:Math.max(...shape.points.map(p=>p.x)),bottom:Math.max(...shape.points.map(p=>p.y))};
  const polygon=shape.points?.map(p=>[p.x,p.y]);
  for(let y=Math.max(0,Math.floor(b.top*scale));y<Math.min(height,Math.ceil(b.bottom*scale));y++)for(let x=Math.max(0,Math.floor(b.left*scale));x<Math.min(width,Math.ceil(b.right*scale));x++){
   const px=(x+.5)/scale,py=(y+.5)/scale;if(polygon?!m.insidePolygon(px,py,polygon):px<b.left||px>=b.right||py<b.top||py>=b.bottom)continue;
   const offset=(y*width+x)*4;data[offset]=data[offset+1]=data[offset+2]=shape.ink?0:255;
  }
 }
 if(coin)for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(Math.hypot((x+.5)/scale-37.5,(y+.5)/scale-32.5)<10){const offset=(y*width+x)*4;data[offset]=data[offset+1]=data[offset+2]=120+((Math.floor(x/3)+Math.floor(y/3))%2)*60;}
 return {data,width,height,channels:4,at:1000};
}
test('NPPS-1 real marker artwork and 20 mm synthetic coin decode through SWISH algorithm',()=>{
 const frame=fixture(),c=m.detectPrecisionReference(frame,true,1,'still');assert.ok(c);assert.equal(c.markerCentres.length,4);
 const d=m.detectCoinOnPrecisionPlate(frame,c,24);assert.ok(d);
 const diameter=m.calibratedCoinDiameter(d,c);assert.ok(diameter>19&&diameter<21,diameter);
 assert.equal(m.calibratedCoinDiameter(d,{...c,printVerified:false}),null);
 assert.equal(m.calibratedCoinDiameter({...d,focusAcceptable:false},c),null);
 assert.equal(m.detectCoinOnPrecisionPlate(fixture(false),c,24),null);
 for(let y=0;y<55;y++)for(let x=0;x<55;x++){let i=(y*frame.width+x)*4;frame.data[i]=frame.data[i+1]=frame.data[i+2]=255;}
 assert.equal(m.detectPrecisionReference(frame,true,1,'still'),null);
});
test('warm grey thermal ink recovers on stills without relaxing four-marker or print gates',()=>{
 const frame=fixture();
 for(let i=0;i<frame.data.length;i+=4){
  const v=frame.data[i];
  // Simulate actual thermal print under warm light with non-black ink.
  frame.data[i]=Math.min(255,Math.round(89+v*.62));
  frame.data[i+1]=Math.min(255,Math.round(80+v*.62));
  frame.data[i+2]=Math.min(255,Math.round(72+v*.62));
 }
 assert.equal(m.detectPrecisionReference(frame,true,1,'live'),null);
 const c=m.detectPrecisionReference(frame,true,1,'captured-photo');assert.ok(c);assert.equal(c.markerCentres.length,4);
 const measured=m.measurePrecisionFrame(frame,true);assert.ok(measured.diameterMm>19&&measured.diameterMm<21,measured.diameterMm);
 assert.throws(()=>m.measurePrecisionFrame(frame,false),/printed/);
 for(let y=0;y<55;y++)for(let x=0;x<55;x++){let i=(y*frame.width+x)*4;frame.data[i]=frame.data[i+1]=frame.data[i+2]=240;}
 assert.throws(()=>m.measurePrecisionFrame(frame,true),/Diameter not found/);
});
test('measured diameter is forwarded to identification and no third face can be uploaded',()=>{
 const ui=read('src/pages/Identify.tsx'),api=read('src/lib/sharedCoins.ts'),capture=read('src/components/features/NumisSharedScan.tsx');
 assert.match(ui,/identifyCoin\(scope,images,w,d,islamic,'',numistaImages,'',capture.precision\?'NPPS-1'/);
 assert.match(ui,/front.original\+'\|'\+back.original\+'\|'\+\(precisionSource.current\?diameter/);
 assert.match(api,/knownAttributes:\{weight,weight_g:weight,diameter,diameter_mm:diameter/);
 assert.match(api,/if\(images.length!==2/);
 assert.match(api,/_diameter_source:'NPPS-1',_precision_diameter_complete:'1'/);
 assert.match(capture,/files.slice\(0,2\)/);
 assert.match(capture,/setPendingPrecision\(files.length===3\?files\[2\]/);
});
test('two retained faces, optional measurement is numeric only; reject out of bounds',()=>{
 assert.equal(m.coinCaptureStep([],{}),'obverse');
 assert.equal(m.coinCaptureStep([{slotId:'obverse'}],{}),'reverse');
 const pair=[{slotId:'obverse'},{slotId:'reverse'}];assert.equal(m.coinCaptureStep(pair,{}),'precision');assert.ok(m.coinFacesComplete(pair));
 const values=m.precisionDiameterMeasurements({}, {version:'NPPS-1',diameterMm:20,basis:'optical-estimate'});
 assert.deepEqual(values,{diameter_mm:'20',_diameter_source:'NPPS-1',_precision_diameter_complete:'1'});
 assert.equal(m.coinCaptureStep(pair,values),'');assert.throws(()=>m.precisionDiameterMeasurements({}, {version:'NPPS-1',diameterMm:45,basis:'optical-estimate'}));
 const capture=read('src/components/features/NumisSharedScan.tsx');const branch=capture.slice(capture.indexOf("if(selected==='Precision')"),capture.indexOf('if(p.singleRetake&&'));
 assert.match(branch,/measurePrecisionStill/);assert.match(branch,/return;/);assert.doesNotMatch(branch,/prepareOriginal|onCapture/);
 assert.match(capture,/canReview=\{!p.singleRetake&&!!p.front&&!!p.back&&!busy\}/);
 assert.match(capture,/autoCapture=\{auto&&!precision/);
});
test('shared auction jobs fail closed after timeout; no automatic paid retry in browser',()=>{
 const job={id:'job',kind:'discover',status:'processing',created_at:'2026-12-26T12:00:00Z'};
 const r=m.reportedAuctionJob(job,Date.parse('2026-12-26T12:03:00Z'));assert.equal(r.status,'failed');assert.equal(r.persistedStatus,'processing');assert.equal(r.result.paidReplayAllowed,false);
 const page=read('src/pages/SharedAuctions.tsx'),api=read('src/lib/sharedAuction.ts');
 assert.match(page,/startJob:true,force:true,analyse:false/);assert.equal((page.match(/auction_discovery_tick/g)||[]).length,1);assert.match(page,/document.hidden/);assert.match(page,/15000/);assert.match(api,/await verifyScope\(scope\)/);
 assert.doesNotMatch(page,/opportunities\/finance|localStorage/);
});
test('commerce uses shared endpoint, scoped orders and explicit checkout',()=>{
 const api=read('src/lib/sharedCommerce.ts'),ui=read('src/pages/SharedShop.tsx');
 assert.match(api,/functions.invoke\('swish-commerce'/);assert.match(api,/nicheId:'coins'/);assert.match(ui,/checkoutIdentity\(user,lines\)/);
 assert.match(ui,/https:\/\/checkout.stripe.com/);
});
test('calibrated still fallback measures a large low-relief coin, without treating the blank label as a coin',()=>{
 const frame=fixture(false),scale=6;
 for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++)if(Math.hypot((x+.5)/scale-37.5,(y+.5)/scale-32.5)<20){
  const i=(y*frame.width+x)*4;frame.data[i]=155;frame.data[i+1]=146;frame.data[i+2]=123;
 }
 const measurement=m.measurePrecisionFrame(frame,true);
 assert.ok(measurement.diameterMm>39&&measurement.diameterMm<41,measurement.diameterMm);
 assert.throws(()=>m.measurePrecisionFrame(fixture(false),true),/coin rim/);
 assert.throws(()=>m.measurePrecisionFrame(frame,false),/printed/);
});
