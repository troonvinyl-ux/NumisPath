import { decodePhotoImage } from '@/lib/decodePhotoImage';
import { scannerDefaults, faceDifference, type CoinDetection, type ScanFrame } from '@/shared/intelligentScanner';
import { detectCoinFrame } from '@/services/scanner/coinDetection';
import { detectPrecisionReference, detectCoinOnPrecisionPlate, calibratedCoinDiameter } from '@/services/scanner/precisionCalibration';
import { detectPrintedPrecisionSquare,measurePrintedPrecisionCoin } from '@/lib/legacyPrecisionStill';
import { measurePlateSilhouette } from '@/lib/precisionStillFallback';
import { precisionDiameterMeasurements, type PrecisionDiameterResult } from '@/services/coinCaptureWorkflowService';
/** Browser sensor adapter only: the SWISH detector, calibration and acceptance
 * rules are unchanged. The optional still is never made into PhotoEvidence. */
export async function readStill(file:Blob,limit:number):Promise<ScanFrame>{
 if(!file.size||file.size>20*1024*1024)throw new Error('Choose a photograph up to 20 MB.');
 const decoded=await decodePhotoImage(file);
 const canvas=document.createElement('canvas');
 try{
  if(Math.min(decoded.width,decoded.height)<640)throw new Error('Use a full-resolution photo, or skip the optional measurement.');
  const ratio=Math.min(1,limit/Math.max(decoded.width,decoded.height));
  canvas.width=Math.round(decoded.width*ratio);canvas.height=Math.round(decoded.height*ratio);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Photo analysis unavailable.');
  ctx.drawImage(decoded.image,0,0,canvas.width,canvas.height);
  return {data:ctx.getImageData(0,0,canvas.width,canvas.height).data,width:canvas.width,height:canvas.height,channels:4,at:Date.now()};
 }finally{decoded.release();canvas.width=canvas.height=1;}
}
export async function measurePrecisionStill(file:Blob,printVerified:boolean):Promise<PrecisionDiameterResult>{
 if(!printVerified)throw new Error('Check both printed 0–40 mm rulers before measuring.');
 // Preserve tiny marker payloads on the full-scale photo. The live detector
 // stays at its original resolution; only the one temporary still gets retries.
 if(!file.size||file.size>20*1024*1024)throw new Error('Choose a photograph up to 20 MB.');
 const decoded=await decodePhotoImage(file),canvas=document.createElement('canvas');
 try{
  if(Math.min(decoded.width,decoded.height)<360)throw new Error('Diameter not found. Use the full-resolution device camera.');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Photo analysis unavailable.');
  let last:unknown;
  for(const limit of [640,1280,960]){
   const ratio=Math.min(1,limit/Math.max(decoded.width,decoded.height));
   const width=Math.round(decoded.width*ratio),height=Math.round(decoded.height*ratio);
   if(canvas.width===width&&canvas.height===height&&last)continue;
   canvas.width=width;canvas.height=height;ctx.drawImage(decoded.image,0,0,width,height);
   try{return measurePrecisionFrame({data:ctx.getImageData(0,0,width,height).data,width,height,channels:4,at:Date.now()},true);}
   catch(error){last=error;}
  }
  throw last instanceof Error?last:new Error('Diameter not found. Retake with the full label visible.');
 }finally{decoded.release();canvas.width=canvas.height=1;}
}
export function measurePrecisionFrame(frame:ScanFrame,printVerified:boolean):PrecisionDiameterResult{
 if(!printVerified)throw new Error('Check both printed 0–40 mm rulers before measuring.');
 const calibration=detectPrecisionReference(frame,true,1,'captured-photo');
 let diameter:number|null=null;
 if(calibration&&calibration.markerCentres.length===4){
  const detection=detectCoinOnPrecisionPlate(frame,calibration,scannerDefaults.minSharpness);
  diameter=(detection?calibratedCoinDiameter(detection,calibration):null)??measurePlateSilhouette(frame,calibration);
 }else{
  // The first printed label used different marker artwork and dimensions.
  // Only the optional still accepts this independent, ruler-validated path.
  const printed=detectPrintedPrecisionSquare(frame,true);
  if(!printed)throw new Error('Diameter not found: the four reference boxes and both 45 mm rulers could not be read. Fill the frame with the whole label, keep all corners visible, and avoid glare.');
  diameter=measurePrintedPrecisionCoin(frame,printed);
 }
 if(diameter===null)throw new Error('Diameter not found: label calibrated, but the coin rim was not clear. Centre the coin fully inside the black square, improve lighting, or enter diameter manually.');
 const result:PrecisionDiameterResult={version:'NPPS-1',diameterMm:diameter,basis:'optical-estimate'};
 precisionDiameterMeasurements({},result);
 return result;
}
export async function validateAutomaticStill(file:File,live:CoinDetection):Promise<CoinDetection>{
 const frame=await readStill(file,384),d=detectCoinFrame(frame,scannerDefaults.minSharpness),t=scannerDefaults;
 if(!d||d.confidence<t.confidence||d.completeness<t.completeness||!d.focusAcceptable||d.meanLuma<45||d.exposureQuality<.65||d.reflection>t.maxReflection)throw new Error('Captured coin needs a retake. Use manual capture or steady the phone.');
 if(faceDifference(live.fingerprint,d.fingerprint)>.24)throw new Error('The photographed subject changed. Review the coin or use manual capture.');
 return d;
}
