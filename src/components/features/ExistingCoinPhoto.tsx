import CoinPrecisionTools from './CoinPrecisionTools';
import {usableManualPrecision,usableNumisEdge} from '@swish/lib/numisEdgeContract';
import {useEffect,useRef,useState} from 'react';
import {getBackend} from '@/lib/backend';
import {attachCoinCorrection,coinScope,verifyScope,setCoinPhotoPreference} from '@/lib/sharedCoins';
import {localHooverPresentation,persistLocalHoover} from '@/lib/localHooverPersistence';
import {prepareSharedCoin as prepareLocalCoin} from '@/lib/sharedEdgeCoin';
interface Props {id:string;original:string;attributes:Record<string,unknown>;label:string;onSaved:()=>Promise<unknown>;editing?:boolean}
export default function ExistingCoinPhoto({id,original,attributes,label,onSaved,editing=false}:Props){
 const options=Object.values((attributes._smart_studio_images??{}) as Record<string,Record<string,unknown>>).filter(v=>v?.originalUri===original);
 const shared=options.find(v=>usableManualPrecision(v)&&v.manualPreferred!==false)??options.find(usableNumisEdge);
 const entries=attributes._numispath_pixel_hoover,stored=shared?String(shared.transparentUri):entries&&typeof entries==='object'?Object.values(entries).map(v=>localHooverPresentation(original,v)).find(Boolean):undefined;
 const preference=(attributes._numispath_photo_choices as Record<string,string>|undefined)?.[original];
 const initialChoice=preference==='original'?'original':preference==='white'?'white':'prepared';
 const [enlarged,setEnlarged]=useState(false),[preview,setPreview]=useState<string>(),[choice,setChoice]=useState<'original'|'prepared'|'white'>(initialChoice),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const active=useRef<AbortController>(),url=useRef<string>();
 useEffect(()=>()=>{active.current?.abort();if(url.current)URL.revokeObjectURL(url.current);},[]);
 const shown=choice==='original'?original:choice==='white'&&shared?String(shared.enhancedUri):preview??stored??original;
 const select=async(value:'original'|'prepared'|'white')=>{
  if(busy)return;setBusy(true);setMessage('');
  try{await setCoinPhotoPreference(await coinScope(),id,original,value);setChoice(value);await onSaved();setMessage('Image selection saved.');}catch{setMessage('Image selection not saved. Retry.');}finally{setBusy(false);}
 };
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
   if(url.current)URL.revokeObjectURL(url.current);url.current=photo.url;setPreview(shared&&usableManualPrecision(shared)?String(shared.transparentUri):photo.url);setChoice('prepared');
   await persistLocalHoover(sb,scope.tenantId,id,[{originalUri:original,original:file,photo}],async()=>{controller.signal.throwIfAborted();await verifyScope(scope);},!!scope.collector);
   await setCoinPhotoPreference(scope,id,original,'prepared');await onSaved();if(!controller.signal.aborted)setMessage('Photo saved.');
  }catch(error){if(!controller.signal.aborted)setMessage('Could not improve photo. Original kept.');}
  finally{active.current=undefined;if(!controller.signal.aborted)setBusy(false);}
 };
 return <figure className="min-w-0"><button type="button" className="block w-full" aria-label={'Enlarge '+label} onClick={()=>setEnlarged(true)}><img className="aspect-square w-full object-contain" src={shown} alt={label} onError={e=>{if(e.currentTarget.src!==original)e.currentTarget.src=original;}}/></button>{enlarged&&<div className="np-image-overlay" role="dialog" aria-modal="true" aria-label={label} onClick={()=>setEnlarged(false)} onKeyDown={e=>{if(e.key==='Escape')setEnlarged(false)}}><button autoFocus type="button" onClick={()=>setEnlarged(false)}>Close</button><img src={shown} alt={label} onClick={e=>e.stopPropagation()}/></div>}<figcaption className="text-center text-xs text-muted-foreground">{label}</figcaption>{editing&&<div className="mt-2 space-y-2"><div className="flex flex-wrap gap-2"><button className="secondary-button py-1.5" disabled={busy} onClick={()=>void apply()}>{busy?'Preparing…':'Improve photo'}</button>{(preview||stored)&&<><button className="secondary-button py-1.5" disabled={busy} aria-pressed={choice==='original'} onClick={()=>void select('original')}>Use original</button><button className="secondary-button py-1.5" disabled={busy} aria-pressed={choice==='prepared'} onClick={()=>void select('prepared')}>Use prepared</button>{shared&&<button className="secondary-button py-1.5" disabled={busy} aria-pressed={choice==='white'} onClick={()=>void select('white')}>Use white background</button>}</>}</div><CoinPrecisionTools faces={[{label,originalUri:original,itemId:id}]} onUse={async(_face,result)=>{const scope=await coinScope();const meta=await attachCoinCorrection(scope,id,original,result.correctionId);await setCoinPhotoPreference(scope,id,original,'prepared');setPreview(meta.transparentUri);setChoice('prepared');await onSaved();setMessage('Corrected image selected. Original retained.');}}/>{message&&<p role="status" className="mt-1 text-xs">{message}</p>}</div>}</figure>;
}
