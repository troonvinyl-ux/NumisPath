// Run with a local 640 px (longest edge) RGB P6 PPM decoded from an owner-approved
// NPPS-1 original. No benchmark image is published or sent to a service.
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
const file=process.argv[2];
if(!file)throw new Error('Usage: node scripts/benchmark-precision-photo.mjs /path/to/decoded-640.ppm');
const bytes=readFileSync(file),header=bytes.toString('ascii',0,80).match(/^P6\n(\d+) (\d+)\n255\n/);
if(!header)throw new Error('Use a P6 RGB PPM.');
const width=Number(header[1]),height=Number(header[2]),data=new Uint8Array(bytes.subarray(header[0].length));
if(Math.max(width,height)!==640||data.length!==width*height*3)throw new Error('Expected a 640 px longest-edge RGB analysis copy.');
const bundle=await build({stdin:{contents:"export * from './src/lib/precisionScan';export * from './src/services/scanner/precisionCalibration';",resolveDir:process.cwd()},tsconfig:'tsconfig.app.json',bundle:true,platform:'node',write:false,format:'esm'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const frame={data,width,height,channels:3,at:Date.now()},start=performance.now();
const calibration=m.detectPrecisionReference(frame,true,1,'captured-photo');
const measurement=m.measurePrecisionFrame(frame,true);
console.log(JSON.stringify({markerCount:calibration.markerCentres.length,reprojectionPx:calibration.reprojectionPx,...measurement,elapsedMs:Math.round(performance.now()-start)},null,2));
