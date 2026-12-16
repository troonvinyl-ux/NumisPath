import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { decodeRaster, rasterPng } from '@/lib/numisedgeInput';
import { yellowHooverDemo } from '@/lib/pixelhoover/demo';
import type { HooverSource } from '@/lib/pixelhoover/types';
export default function usePixelHooverSource(){
 const [source,setSource]=useState<HooverSource>(),[loading,setLoading]=useState(false),[error,setError]=useState(''),[selection,setSelection]=useState('demo');
 const request=useRef<AbortController>(),current=useRef<HooverSource>();
 const load=useCallback(async(id:string,file?:File)=>{
  request.current?.abort();const controller=new AbortController();request.current=controller;setLoading(true);setError('');setSource(undefined);setSelection(id);
  if(current.current){URL.revokeObjectURL(current.current.url);current.current=undefined;}
  try{let raster=yellowHooverDemo();if(id!=='demo'){let blob:Blob;if(file)blob=file;else{const response=await fetch('/studio/samples/'+id+'.jpg',{signal:controller.signal});if(!response.ok)throw new Error('Test photograph could not be loaded. Upload a local image instead.');blob=await response.blob();}raster=await decodeRaster(blob,controller.signal);}
   if(raster.width*raster.height>12_000_000)throw new Error('Choose a photograph of 12 megapixels or less. Processing and export use its original resolution.');
   const blob=await rasterPng(raster);if(controller.signal.aborted)return;const result={name:file?.name??(id==='demo'?'Synthetic yellow control — not a real coin photograph':'Real test photograph '+id),raster,url:URL.createObjectURL(blob)};current.current=result;setSource(result);
  }catch(e){if(!controller.signal.aborted){const message=e instanceof Error?e.message:String(e);setError(message);toast.error(message);}}
  finally{if(request.current===controller)setLoading(false);}
 },[]);
 useEffect(()=>{void load('demo');return()=>{request.current?.abort();if(current.current)URL.revokeObjectURL(current.current.url);};},[load]);
 return {source,loading,error,selection,load};
}
