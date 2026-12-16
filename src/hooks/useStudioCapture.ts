import { useEffect,useRef,useState } from 'react';
import { toast } from 'sonner';
import { prepareOriginal,type PhotoEvidence } from '@/lib/photography';
export type StudioFace='Obverse'|'Reverse';
interface StudioCaptureOptions {initialFace:StudioFace;obverse?:PhotoEvidence;onCapture:(face:StudioFace,photo:PhotoEvidence)=>void;onClose:()=>void;capture:()=>Promise<File>}
export function useStudioCapture(options:StudioCaptureOptions){
 const [face,setFace]=useState(options.initialFace),[busy,setBusy]=useState(false),[error,setError]=useState(''),[obverse,setObverse]=useState(options.obverse);
 const alive=useRef(true),lock=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const execute=async(getFile:()=>Promise<File|undefined>)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError('');const selected=face;
  const file=await getFile().catch((cause:unknown)=>{if(alive.current){const message=cause instanceof Error?cause.message:'Camera capture failed. Use Device camera.';setError(message);toast.error(message);}return undefined;});
  const photo=file&&alive.current?await prepareOriginal(file).catch((cause:unknown)=>{if(alive.current){const message=cause instanceof Error?cause.message:'Could not open this photograph.';setError(message);toast.error(message);}return undefined;}):undefined;
  if(!alive.current){if(photo)URL.revokeObjectURL(photo.original);lock.current=false;return;}
  if(photo){options.onCapture(selected,photo);if(selected==='Obverse'){setObverse(photo);setFace('Reverse');}else options.onClose();}
  lock.current=false;setBusy(false);
 };
 return {face,busy,error,obverse,setFace,load:(file?:File)=>execute(()=>Promise.resolve(file)),shoot:()=>execute(options.capture)};
}
