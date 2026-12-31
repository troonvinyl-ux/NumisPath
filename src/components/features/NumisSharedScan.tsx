import { useEffect, useRef, useState } from 'react';
import SharedCaptureCamera from '@/components/features/SharedCaptureCamera';
import { prepareOriginal, type PhotoEvidence } from '@/lib/photography';
import { measurePrecisionStill } from '@/lib/precisionScan';
import { coinCaptureStep } from '@/services/coinCaptureWorkflowService';
type Face='Obverse'|'Reverse';
interface Props {
 front?:PhotoEvidence; back?:PhotoEvidence; prepared:(string|undefined)[];
 processing:boolean; initialFace:Face|'Precision'; singleRetake?:boolean; diameter?:string;
 onCapture:(face:Face,photo:PhotoEvidence)=>void; onClose:()=>void; onDone:()=>void;
 onDiameter:(mm:number)=>void;onClearDiameter:()=>void;
}
/** Existing SWISH two-face capture adapter. The optional NPPS-1 still has no
 * PhotoEvidence, preview, storage, AI identification or processing path. */
export default function NumisSharedScan(p:Props){
 const initial=coinCaptureStep([...(p.front?[{slotId:'obverse'}]:[]),...(p.back?[{slotId:'reverse'}]:[])],p.diameter?{_precision_diameter_complete:'1'}:{});
 const [face,setFace]=useState<Face|'Precision'>(p.singleRetake?p.initialFace:p.initialFace==='Precision'||initial==='precision'||initial===''?'Precision':p.initialFace),[busy,setBusy]=useState(false),[error,setError]=useState(''),[verified,setVerified]=useState(false),[auto,setAuto]=useState(true),[pendingPrecision,setPendingPrecision]=useState<File>();
 const active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const capture=async(file:File)=>{await importPhotos([file]);};
 const importPhotos=async(files:File[])=>{
  if(lock.current||!files.length)return;
  lock.current=true;setBusy(true);setError('');
  const selected=face, originals:PhotoEvidence[]=[];
  try{
   if(selected==='Precision'){
    if(files.length!==1)throw new Error('Choose one temporary Precision Label photograph.');
    p.onClearDiameter();
    const measured=await measurePrecisionStill(files[0],verified);
    if(active.current){setPendingPrecision(undefined);p.onDiameter(measured.diameterMm);}
    return;
   }
   if(p.singleRetake&&files.length!==1)throw new Error('Choose one replacement photograph for '+face.toLowerCase()+'.');
   if(files.length>3)throw new Error('Choose one coin’s obverse, reverse and optional Precision Label photo in that order. Use Upload multiple coins for larger batches.');
   for(const file of files){
    if(!file.size||file.size>20*1024*1024)throw new Error('Choose a photograph up to 20 MB.');
    if(!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)&&file.type)throw new Error('Choose a supported photograph.');
   }
   // The optional third image is temporary; only the first two become retained originals.
   for(const file of files.slice(0,2))originals.push(await prepareOriginal(file));
   if(!active.current)return;
   setPendingPrecision(files.length===3?files[2]:undefined);p.onClearDiameter();
   if(originals.length===2){
    p.onCapture('Obverse',originals[0]);p.onCapture('Reverse',originals[1]);originals.length=0;setFace('Precision');return;
   }
   p.onCapture(selected,originals[0]);originals.length=0;
   if(p.singleRetake){p.onDone();return;}
   setFace(selected==='Obverse'&&!p.back?'Reverse':selected==='Reverse'&&!p.front?'Obverse':'Precision');
  }catch(e){if(active.current)setError(e instanceof Error?e.message:'Could not open photo. Try again.');}
  finally{for(const photo of originals)URL.revokeObjectURL(photo.original);lock.current=false;if(active.current)setBusy(false);}
 };
 const photos=([{side:'Obverse',photo:p.front,prepared:p.prepared[0]},{side:'Reverse',photo:p.back,prepared:p.prepared[1]}] as const)
  .flatMap(({side,photo,prepared})=>photo?[{slotId:side,label:side,file:photo.file,preview:prepared||photo.original}]:[]);
 const precision=face==='Precision';
 return <SharedCaptureCamera
  autoStart coin precision={precision} autoCapture={auto&&!precision&&!p.singleRetake} captureLocked={busy||(precision&&!verified)} disabled={false} label={face}
  detail={precision?'Keep the full 45 mm square, both rulers and all four corner boxes visible. The third photo is not retained.':'Keep the whole coin inside the circle. Gallery: select front, back, optional precision photo in order.'}
  guidance={error||(p.singleRetake?'Retake '+face.toLowerCase():precision?(p.diameter?'Diameter: '+p.diameter+' mm · optical estimate':pendingPrecision?'Third photo ready. Check printed rulers, then measure.':verified?'Fill the frame with the entire label and photograph it.':'Check the printed rulers to enable the measurement shutter; Done skips it.'):face==='Obverse'?'Photograph obverse':'Turn coin over and photograph reverse')}
  photos={photos} processing={busy||p.processing} canReview={!p.singleRetake&&!!p.front&&!!p.back&&!busy}
  doneLabel="Done" onPhoto={file=>void capture(file)} onImport={files=>void importPhotos(files)}
  extraControls={precision?<div className="numis-precision-controls"><label><input type="checkbox" checked={verified} disabled={busy} onChange={e=>setVerified(e.target.checked)}/> Both printed 0–40 mm rulers measure exactly 40 mm</label><a href="/precision-label" target="_blank" rel="noreferrer">Print label</a>{pendingPrecision&&<button type="button" disabled={!verified||busy} onClick={()=>void importPhotos([pendingPrecision])}>Measure selected third photo</button>}{p.diameter&&<span>{p.diameter} mm</span>}</div>:<label className="numis-precision-controls"><input type="checkbox" checked={auto} disabled={busy} onChange={e=>setAuto(e.target.checked)}/> Auto capture</label>}
  onSelectPhoto={id=>{if(!p.singleRetake&&!busy&&(id==='Obverse'||id==='Reverse')){setError('');setFace(id);}}}
  onClose={p.onClose} onDone={()=>{if(!p.singleRetake&&!busy&&p.front&&p.back){setPendingPrecision(undefined);p.onDone();}}}
 />;
}
