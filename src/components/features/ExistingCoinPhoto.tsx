import CoinPrecisionTools from './CoinPrecisionTools';
import {usableManualPrecision,usableNumisEdge} from '@swish/lib/numisEdgeContract';
import {useEffect,useRef,useState} from 'react';
import {getBackend} from '@/lib/backend';
import {attachCoinCorrection,coinScope,verifyScope} from '@/lib/sharedCoins';
import {localHooverPresentation,persistLocalHoover} from '@/lib/localHooverPersistence';
import {prepareSharedCoin as prepareLocalCoin} from '@/lib/sharedEdgeCoin';
interface Props {id:string;original:string;attributes:Record<string,unknown>;label:string;onSaved:()=>Promise<unknown>}
export default function ExistingCoinPhoto({id,original,attributes,label,onSaved}:Props){
 const options=Object.values((attributes._smart_studio_images??{}) as Record<string,Record<string,unknown>>).filter(v=>v?.originalUri===original);
 const shared=options.find(v=>usableManualPrecision(v)&&v.manualPreferred!==false)??options.find(usableNumisEdge);
 const entries=attributes._numispath_pixel_hoover,stored=shared?String(shared.transparentUri):entries&&typeof entries==='object'?Object.values(entries).map(v=>localHooverPresentation(original,v)).find(Boolean):undefined;
 const [enlarged,setEnlarged]=useState(false),[preview,setPreview]=useState<string>(),[showOriginal,setShowOriginal]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const active=useRef<AbortController>(),url=useRef<string>();
 useEffect(()=>()=>{active.current?.abort();if(url.current)URL.revokeObjectURL(url.current);},[]);
 const apply=async()=>{
  if(active.current)return;const controller=new AbortController();active.current=controller;setBusy(true);setMessage('');
  try{const scope=await coinScope(),sb=getBackend();await verifyScope(scope);
   const read=await sb.from('items').select('media').eq('id',id).eq('tenant_id',scope.tenantId).maybeSingle();
   if(read.error||!Array.isArray(read.data?.media)||!read.data.media.includes(original))throw new Error('Original photograph association could not be verified.');
   const path=decodeURIComponent(new URL(original).pathname).split('/storage/v1/object/public/item-images/')[1];
   if(!path?.startsWith(id+'/')||sb.storage.from('item-images').getPublicUrl(path).data.publicUrl!==original)throw new Error('This photo is not a verified original in the shared item image bucket.');
   const response=await fetch(original,{signal:controller.signal});if(!response.ok)throw new Error('Original photograph unavailable.');
   const file=await response.blob(),photo=await prepareLocalCoin(file,controller.signal);if(photo.status!=='ready')throw new Error(photo.message);
   if(controller.signal.aborted){URL.revokeObjectURL(photo.url);return;}
   if(url.current)URL.revokeObjectURL(url.current);url.current=photo.url;setPreview(shared&&usableManualPrecision(shared)?String(shared.transparentUri):photo.url);setShowOriginal(false);
   await persistLocalHoover(sb,scope.tenantId,id,[{originalUri:original,original:file,photo}],async()=>{controller.signal.throwIfAborted();await verifyScope(scope);},!!scope.collector);
   await onSaved();if(!controller.signal.aborted)setMessage('Photo saved.');
  }catch(error){if(!controller.signal.aborted)setMessage('Could not improve photo. Original kept.');}
  finally{active.current=undefined;if(!controller.signal.aborted)setBusy(false);}
 };
 return <figure className="min-w-0"><button type="button" className="block w-full" aria-label={'Enlarge '+label} onClick={()=>setEnlarged(true)}><img className="aspect-square w-full rounded border border-border coin-photo-surface object-contain" src={showOriginal?original:preview??stored??original} alt={label}/></button>{enlarged&&<div className="np-image-overlay" role="dialog" aria-modal="true" aria-label={label} onClick={()=>setEnlarged(false)} onKeyDown={e=>{if(e.key==='Escape')setEnlarged(false)}}><button autoFocus type="button" onClick={()=>setEnlarged(false)}>Close</button><img src={showOriginal?original:preview??stored??original} alt={label} onClick={e=>e.stopPropagation()}/></div>}<details className="mt-1"><summary className="min-h-10 cursor-pointer py-2 text-xs text-muted-foreground">{label} · Options</summary><div className="flex flex-wrap gap-2"><button className="secondary-button py-1.5" disabled={busy} onClick={()=>void apply()}>{busy?'Preparing…':'Improve photo'}</button>{(preview||stored)&&<button className="secondary-button py-1.5" onClick={()=>setShowOriginal(v=>!v)}>{showOriginal?'Prepared':'Original'}</button>}</div><CoinPrecisionTools faces={[{label,originalUri:original}]} onUse={async(_face,result)=>{const scope=await coinScope();const meta=await attachCoinCorrection(scope,id,original,result.correctionId);setPreview(meta.transparentUri);setShowOriginal(false);await onSaved();setMessage('Corrected image selected. Original retained.');}}/>{message&&<p role="status" className="mt-1 text-xs">{message}</p>}</details></figure>;
}
