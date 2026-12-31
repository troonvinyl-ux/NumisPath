import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/lib/legacyPrecisionStill';export * from './src/lib/precisionScan';export * from './src/services/scanner/precisionCalibration';export * from './src/shared/smartStudio';",resolveDir:process.cwd()},tsconfig:'tsconfig.app.json',bundle:true,write:false,platform:'node',format:'esm'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
/** Procedural older printed label, not the owner's private photo. 45 mm
 * square, earlier marker motifs, 1 mm rulers, and known textured coin. */
function fixture({diameter=8.5,missingMarker=false,missingRuler=false,empty=false,rot=0,wrongScale=false}={}){
 const width=700,height=620,data=new Uint8Array(width*height*3);
 const base=[[.12,.11],[.9,.13],[.92,.92],[.11,.94]],target=[...base.slice(rot),...base.slice(0,rot)];
 const map=m.homography(target,[[0,0],[75,0],[75,65],[0,65]]);
 const markers=[[5,5,0x620],[70,5,0xc60],[70,59,0x6c0],[5,59,0x6c2]];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const [u,v]=m.project(map,(x+.5)/width,(y+.5)/height);let grey=238;
  if(u<0||u>75||v<0||v>65)grey=180;
  if(u>=15&&u<=60&&v>=10&&v<=55)grey=62+(u-15)*.2;
  if(!empty&&Math.hypot(u-35,v-33)<diameter/2)grey=125+((Math.floor(u*5)+Math.floor(v*5))%2)*85;
  for(let i=0;i<markers.length;i++){
   if(missingMarker&&i===0)continue;
   const [mx,my,code]=markers[i],a=(u-(mx-2.75))/5.5*6,b=(v-(my-2.75))/5.5*6;
   if(a>=0&&a<6&&b>=0&&b<6){
    const ix=Math.floor(a),iy=Math.floor(b);
    grey=ix>0&&ix<5&&iy>0&&iy<5&&(code&(1<<((iy-1)*4+ix-1)))?240:60;
   }
  }
  const pitch=wrongScale?1.2:1;
  const near=(n)=>Math.abs(n/pitch-Math.round(n/pitch))*pitch<.14;
  if(!missingRuler&&u>=14.9&&u<=60.1&&v>=56.2&&v<=56.45)grey=40;
  if(!missingRuler&&u>=14.9&&u<=60.1&&v>=56.2&&v<=56.2+(Math.round((u-15)/pitch)%5===0?2:1)&&near(u-15))grey=40;
  if(v>=9.9&&v<=55.1&&u>=12.3&&u<=12.55)grey=40;
  if(v>=9.9&&v<=55.1&&u>=12.5-(Math.round((v-10)/pitch)%5===0?2:1)&&u<=12.55&&near(v-10))grey=40;
  const i=(y*width+x)*3;data[i]=grey;data[i+1]=grey;data[i+2]=grey;
 }
 return {width,height,channels:3,data,at:0};
}
test('old thermal label recovers a tiny coin after strict dictionary rejection',()=>{
 const frame=fixture();
 assert.equal(m.detectPrecisionReference(frame,true,1,'captured-photo'),null);
 const c=m.detectPrintedPrecisionSquare(frame,true);assert.ok(c);assert.equal(c.markerCentres.length,4);
 assert.ok(c.rulerTicks.every(n=>n>=35));const result=m.measurePrecisionFrame(frame,true);assert.ok(Math.abs(result.diameterMm-8.5)<.4,result.diameterMm);
});
test('earlier label recovers a larger coin and right-angle rotation',()=>{
 for(const [diameter,rot] of [[26,0],[8.5,1],[8.5,2],[8.5,3]]){
  const frame=fixture({diameter,rot}),result=m.measurePrecisionFrame(frame,true);
  assert.ok(Math.abs(result.diameterMm-diameter)<.6,JSON.stringify({diameter,rot,result}));
 }
});
test('printed compatibility refuses omitted ruler/marker, incorrect spacing, and unverified print',()=>{
 for(const options of [{missingMarker:true},{missingRuler:true},{wrongScale:true}])assert.throws(()=>m.measurePrecisionFrame(fixture(options),true),/reference boxes/);
 assert.throws(()=>m.measurePrecisionFrame(fixture(),false),/printed/);
 assert.throws(()=>m.measurePrecisionFrame(fixture({empty:true}),true),/coin rim/);
});
