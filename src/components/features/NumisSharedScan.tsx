import { useEffect, useRef, useState } from 'react';
import SharedCaptureCamera from '@/components/features/SharedCaptureCamera';
import { prepareOriginal, type PhotoEvidence } from '@/lib/photography';

type Face='Obverse'|'Reverse';
interface Props {
 front?:PhotoEvidence; back?:PhotoEvidence; prepared:(string|undefined)[];
 processing:boolean; initialFace:Face;
 onCapture:(face:Face,photo:PhotoEvidence)=>void; onClose:()=>void; onDone:()=>void;
}
/** Adapter only: the camera, live preview, controls and capture geometry are
 * the pinned SWISH Studio modules. Original file ownership stays with Identify. */
export default function NumisSharedScan(p:Props){
 const [face,setFace]=useState<Face>(p.initialFace),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const active=useRef(true),lock=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const capture=async(file:File)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  const selected=face;
  try{
   const original=await prepareOriginal(file);
   if(!active.current){URL.revokeObjectURL(original.original);return;}
   p.onCapture(selected,original);
   if(selected==='Obverse')setFace('Reverse');
  }catch(e){if(active.current)setError('Could not open photo. Try again.');}
  finally{lock.current=false;if(active.current)setBusy(false);}
 };
 const photos=([{side:'Obverse',photo:p.front,prepared:p.prepared[0]},{side:'Reverse',photo:p.back,prepared:p.prepared[1]}] as const)
  .flatMap(({side,photo,prepared})=>photo?[{slotId:side,label:side,file:photo.file,preview:prepared||photo.original}]:[]);
 return <SharedCaptureCamera
  autoStart coin disabled={false} captureLocked={busy} label={face} detail="Keep the rim inside the circle."
  guidance={error||(!p.front?'Front of coin':!p.back?'Turn coin over':'Ready to identify')}
  photos={photos} processing={busy||p.processing} canReview={!!p.front&&!!p.back&&!busy}
  doneLabel="Identify" onPhoto={file=>void capture(file)}
  onSelectPhoto={id=>{if(!busy&&(id==='Obverse'||id==='Reverse'))setFace(id);}}
  onClose={p.onClose} onDone={()=>{if(!busy&&p.front&&p.back)p.onDone();}}
 />;
}
