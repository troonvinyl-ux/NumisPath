import { useEffect, useRef, useState } from 'react';
import SharedCaptureCamera from '@/components/features/SharedCaptureCamera';
import { prepareOriginal, type PhotoEvidence } from '@/lib/photography';

type Face='Obverse'|'Reverse';
interface Props {
 front?:PhotoEvidence; back?:PhotoEvidence; prepared:(string|undefined)[];
 processing:boolean; initialFace:Face; autoIdentify?:boolean; singleRetake?:boolean;
 onCapture:(face:Face,photo:PhotoEvidence)=>void; onClose:()=>void; onDone:()=>void;
}
/** Adapter only: the camera, live preview, controls and capture geometry are
 * the pinned SWISH Studio modules. Original file ownership stays with Identify. */
export default function NumisSharedScan(p:Props){
 const [face,setFace]=useState<Face>(p.initialFace),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const capture=async(file:File)=>{await importPhotos([file]);};
 const importPhotos=async(files:File[])=>{
  if(lock.current||!files.length)return;
  if(p.singleRetake&&files.length!==1){setError('Choose one replacement photograph for '+face.toLowerCase()+'.');return;}
  if(files.length>2){setError('Choose one coin’s obverse and reverse (two images). Use Upload multiple coins for larger batches.');return;}
  lock.current=true;setBusy(true);setError('');
  const selected=face, originals:PhotoEvidence[]=[];
  try{
   // Validate the entire selection before changing either face.
   for(const file of files){
    if(file.size>5*1024*1024)throw new Error('This original exceeds the 5 MB collection limit. Choose a standard JPEG photo.');
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Choose JPEG, PNG or WebP originals.');
   }
   for(const file of files)originals.push(await prepareOriginal(file));
   if(!active.current)return;
   if(originals.length===2){
    p.onCapture('Obverse',originals[0]);p.onCapture('Reverse',originals[1]);
    originals.length=0;setFace('Reverse');
    // Keep the pair visible so the collector can check order before identifying.
    return;
   }
   p.onCapture(selected,originals[0]);originals.length=0;
   if(p.singleRetake){p.onDone();return;}
   if(selected==='Obverse')setFace('Reverse');
   else if(p.autoIdentify&&p.front)p.onDone();
  }catch(e){if(active.current)setError(e instanceof Error?e.message:'Could not open photo. Try again.');}
  finally{for(const photo of originals)URL.revokeObjectURL(photo.original);lock.current=false;if(active.current)setBusy(false);}
 };
 const photos=([{side:'Obverse',photo:p.front,prepared:p.prepared[0]},{side:'Reverse',photo:p.back,prepared:p.prepared[1]}] as const)
  .flatMap(({side,photo,prepared})=>photo?[{slotId:side,label:side,file:photo.file,preview:prepared||photo.original}]:[]);
 return <SharedCaptureCamera
  autoStart coin disabled={false} captureLocked={busy} label={face} detail={p.singleRetake?'Keep the whole coin inside the circle. Choose one replacement photo.':'Keep the whole coin inside the circle. Gallery: choose obverse then reverse.'}
  guidance={error||(p.singleRetake?'Retake '+face.toLowerCase():p.front&&p.back?'Check both sides, then Identify':face==='Obverse'?'Photograph obverse':'Photograph reverse')}
  photos={photos} processing={busy||p.processing} canReview={!p.singleRetake&&!!p.front&&!!p.back&&!busy}
  doneLabel="Identify" onPhoto={file=>void capture(file)} onImport={files=>void importPhotos(files)}
  onSelectPhoto={id=>{if(!p.singleRetake&&!busy&&(id==='Obverse'||id==='Reverse'))setFace(id);}}
  onClose={p.onClose} onDone={()=>{if(!p.singleRetake&&!busy&&p.front&&p.back)p.onDone();}}
 />;
}

