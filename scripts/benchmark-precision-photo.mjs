// Run with a local 640, 960 or 1280 px (longest edge) RGB P6 PPM decoded from an owner-approved
// NPPS-1 original. No benchmark image is published or sent to a service.
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
const file=process.argv[2];
if(!file)throw new Error('Usage: node scripts/benchmark-precision-photo.mjs /path/to/decoded-photo.ppm');
const bytes=readFileSync(file),header=bytes.toString('ascii',0,80).match(/^P6\n(\d+) (\d+)\n255\n/);
if(!header)throw new Error('Use a P6 RGB PPM.');
const width=Number(header[1]),height=Number(header[2]),data=new Uint8Array(bytes.subarray(header[0].length));
if(![640,960,1280].includes(Math.max(width,height))||data.length!==width*height*3)throw new Error('Expected a 640, 960 or 1280 px longest-edge RGB analysis copy.');
const bundle=await build({stdin:{contents:"export * from './src/lib/precisionScan';export * from './src/services/scanner/precisionCalibration';export * from './src/lib/legacyPrecisionStill';",resolveDir:process.cwd()},tsconfig:'tsconfig.app.json',bundle:true,platform:'node',write:false,format:'esm'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const frame={data,width,height,channels:3,at:Date.now()},start=performance.now();
const calibration=m.detectPrecisionReference(frame,true,1,'captured-photo');
const printed=calibration?null:m.detectPrintedPrecisionSquare(frame,true);
try{
 const measurement=m.measurePrecisionFrame(frame,true);
 console.log(JSON.stringify({calibration:calibration?'dictionary-markers':'printed-square-and-rulers',markerCount:calibration?.markerCentres.length??printed?.markerCentres.length,rulerTicks:printed?.rulerTicks,reprojectionPx:calibration?.reprojectionPx,edgeErrorPx:printed?.edgeErrorPx,...measurement,elapsedMs:Math.round(performance.now()-start)},null,2));
}catch(error){console.error(JSON.stringify({markerCount:calibration?.markerCentres.length??printed?.markerCentres.length??0,error:error.message},null,2));process.exitCode=1;}
