import { useState, useCallback, useRef, useEffect } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import PhotoUpload from '@/components/features/PhotoUpload';
import { combinePhotos, type PhotoEvidence } from '@/lib/photography';
import { coinScope, verifyScope, identifyCoin, valueCoin, saveCoin, type RecordData, type Scope } from '@/lib/sharedCoins';
import { getBackend } from '@/lib/backend';
import { prepareStudioPhoto, linkCoinStudio, type StudioAttempt } from '@/lib/coinPhotoStudio';
import CoinResult from '@/components/features/CoinResult';
import { canAutoValue } from '@/lib/coinResultPresentation';
type Result=Awaited<ReturnType<typeof identifyCoin>>;
async function compressed(photo:PhotoEvidence){const bitmap=await createImageBitmap(await (await fetch(photo.original)).blob());try{const canvas=document.createElement('canvas');const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image canvas unavailable');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',0.87);}finally{bitmap.close();}}
export default function Identify(){
 const [front,setFront]=useState<PhotoEvidence>(),[back,setBack]=useState<PhotoEvidence>(),[weight,setWeight]=useState(''),[diameter,setDiameter]=useState(''),[islamic,setIslamic]=useState(false);
 const [result,setResult]=useState<Result>(),[selected,setSelected]=useState(0),[valuation,setValuation]=useState<RecordData>(),[busy,setBusy]=useState(''),[error,setError]=useState(''),[saved,setSaved]=useState(''),[startedSave,setStartedSave]=useState(false),[captureKey,setCaptureKey]=useState(0);
 const [valuing,setValuing]=useState(false),[valuationError,setValuationError]=useState('');
 const valuationGeneration=useRef(0);
 const [studio,setStudio]=useState<StudioAttempt[]>([]),[studioBusy,setStudioBusy]=useState(false),[studioLink,setStudioLink]=useState('');
 const studioController=useRef<AbortController>();
 const linked=useRef('');
 useEffect(()=>()=>studioController.current?.abort(),[]);
 const operation=useRef(false),attempt=useRef<{id:string;scope:Scope;files:Blob[];transport:string[];originals:string[];weight?:number;diameter?:number}|null>(null),query=useQueryClient();
 const reset=useCallback(()=>{studioController.current?.abort();studioController.current=undefined;setStudio([]);setStudioBusy(false);setStudioLink('');linked.current='';valuationGeneration.current++;setValuing(false);setValuationError('');setResult(undefined);setValuation(undefined);setSaved('');setError('');setStartedSave(false);attempt.current=null;},[]);
 const onFront=useCallback((p:PhotoEvidence)=>{setFront(p);reset();},[reset]),onBack=useCallback((p:PhotoEvidence)=>{setBack(p);reset();},[reset]);
 const run=async(label:string,fn:()=>Promise<void>)=>{if(operation.current)return;operation.current=true;setBusy(label);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{operation.current=false;setBusy('');}};
 const positive=(v:string)=>{if(!v.trim())return undefined;const n=Number(v);if(!Number.isFinite(n)||n<=0)throw new Error('Measurements must be positive numbers.');return n;};
 // Valuation is independent of saving and never blocks the collection action.
 const requestValue=async(a:Scope,c:RecordData,specialistId:string)=>{
  const generation=++valuationGeneration.current;
  setValuation(undefined);setValuationError('');setValuing(true);
  try{const data=await valueCoin(a,c,specialistId);if(generation===valuationGeneration.current)setValuation(data);}
  catch(e){if(generation===valuationGeneration.current)setValuationError(e instanceof Error?e.message:String(e));}
  finally{if(generation===valuationGeneration.current)setValuing(false);}
 };
 const preparePair=async(a:NonNullable<typeof attempt.current>,retry=false)=>{
  studioController.current?.abort();const controller=new AbortController();studioController.current=controller;setStudioBusy(true);setStudioLink('');
  const results:StudioAttempt[]=[];
  // Native SWISH processes serially. Identification and valuation remain independent.
  for(let i=0;i<2;i++){
   if(controller.signal.aborted)return;
   results.push(await prepareStudioPhoto(getBackend(),a.scope,a.originals[i],a.transport[i],()=>verifyScope(a.scope),controller.signal,retry));
   if(controller.signal.aborted||attempt.current?.id!==a.id)return;
   setStudio([...results]);
  }
  if(!controller.signal.aborted&&attempt.current?.id===a.id)setStudioBusy(false);
 };
 useEffect(()=>{
  const a=attempt.current;if(!saved||!a||a.id!==saved||studioBusy||studio.length!==2)return;
  const slots=studio.flatMap((x,index)=>x.status==='ready'?[{index,photo:x.photo}]:[]);
  if(!slots.length)return;
  const key=saved+':'+slots.map(x=>x.photo.cacheKey).join(':');if(linked.current===key)return;linked.current=key;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  setStudioLink('Linking prepared photographs…');
  void linkCoinStudio(getBackend(),a.scope,saved,slots,()=>verifyScope(a.scope),controller.signal).then(()=>{
   if(!controller.signal.aborted&&attempt.current?.id===a.id){setStudioLink('Prepared photographs linked. Originals retained.');void query.invalidateQueries({queryKey:['shared-coins']});}
  },()=>{if(attempt.current?.id===a.id)setStudioLink('Originals saved; prepared photo links could not be confirmed.');}).finally(()=>clearTimeout(timer));
  return()=>{clearTimeout(timer);controller.abort();};
 },[saved,studioBusy,studio,query]);
 const identify=()=>run('Identifying both faces…',async()=>{if(!front||!back)return;reset();const w=positive(weight),d=positive(diameter);const files=await Promise.all([front,back].map(async p=>{const r=await fetch(p.original);if(!r.ok)throw new Error('Photo unavailable');return r.blob();}));const images=await Promise.all([front,back].map(compressed));const scope=await coinScope();const a={id:crypto.randomUUID(),scope,files,transport:images,originals:[front.original,back.original],weight:w,diameter:d};attempt.current=a;void preparePair(a);const identified=await identifyCoin(scope,images,w,d,islamic);setSelected(0);setResult(identified);
  if(canAutoValue(identified.candidates[0]))void requestValue(scope,identified.candidates[0],identified.specialistId);
 });
 const candidate=result?.candidates[selected];
 const value=()=>{if(candidate&&result&&attempt.current)void requestValue(attempt.current.scope,candidate,result.specialistId);};
 const choose=(i:number)=>{if(!result||!attempt.current||startedSave||i===selected)return;valuationGeneration.current++;setValuation(undefined);setValuing(false);setValuationError('');setSelected(i);const next=result.candidates[i];if(canAutoValue(next))void requestValue(attempt.current.scope,next,result.specialistId);};
 const another=()=>{reset();setFront(undefined);setBack(undefined);setWeight('');setDiameter('');setCaptureKey(k=>k+1);};
 const save=()=>run('Saving the original coin record…',async()=>{if(!candidate||!result||!attempt.current)return;const a=attempt.current;setStartedSave(true);const id=await saveCoin(a.scope,a.id,candidate,result.raw,result.specialistId,a.files,a.weight,a.diameter);setSaved(id);await query.invalidateQueries({queryKey:['shared-coins']});toast.success('Coin saved to your existing SWISH inventory.');});
 const download=()=>run('Preparing download…',async()=>{if(!front||!back)return;const a=document.createElement('a');a.href=await combinePhotos(front,back);a.download='numispath-obverse-reverse-2400x1200.png';a.click();});
 return <><div hidden={Boolean(result)}><p className="eyebrow">Let your coin tell its story</p><h1 className="page-title mt-3">Identify a coin</h1><p className="mt-3 text-muted-foreground">Photograph both faces. Preserve every detail.</p>
 <fieldset disabled={Boolean(busy)||startedSave} className="my-7" style={{pointerEvents:busy||startedSave?'none':undefined}}><div key={captureKey} className="grid gap-8 md:grid-cols-2"><PhotoUpload face="Obverse" onReady={onFront}/><PhotoUpload face="Reverse" onReady={onBack}/></div><div className="mt-6 flex flex-wrap gap-4"><label>Weight (g)<input type="number" min="0.001" step="any" value={weight} onChange={e=>{setWeight(e.target.value);reset();}} className="block rounded border bg-background p-3"/></label><label>Diameter (mm)<input type="number" min="0.001" step="any" value={diameter} onChange={e=>{setDiameter(e.target.value);reset();}} className="block rounded border bg-background p-3"/></label><label className="flex items-center gap-2"><input type="checkbox" checked={islamic} onChange={e=>{setIslamic(e.target.checked);reset();}}/>Islamic specialist</label></div></fieldset>
 <div className="mt-6 flex flex-wrap items-center justify-between gap-5 border-y border-border py-6"><p className="flex max-w-lg gap-2 text-xs leading-6 text-muted-foreground"><ShieldCheck size={18}/>Original photographs are preserved. The result uses SWISH background removal when available. Identification always uses the original evidence.</p><button className="secondary-button" disabled={!front||!back||!!busy} onClick={()=>void download()}><Download size={17}/>Download pair</button><button className="primary-button" disabled={!front||!back||!!busy||startedSave} onClick={()=>void identify()}>Identify with SWISH</button></div>
 {busy&&!result&&<p role="status" className="my-4">{busy}</p>}{error&&!result&&<p role="alert" className="my-4 rounded border p-4">{error}</p>}
 </div>
 {result&&<CoinResult photos={[{label:'Obverse',src:front?.original,prepared:studio[0]?.status==='ready'?studio[0].photo.enhancedUri:undefined},{label:'Reverse',src:back?.original,prepared:studio[1]?.status==='ready'?studio[1].photo.enhancedUri:undefined}]} studioBusy={studioBusy} studioMessage={studioLink||(studio.some(x=>x.status==='fallback')?'One or more backgrounds could not be removed. Original photographs retained.':'')} onPrepare={!saved&&!startedSave&&studio.some(x=>x.status==='fallback')?()=>{if(attempt.current)void preparePair(attempt.current,true);}:undefined} candidates={result.candidates} selected={selected} onSelect={choose} raw={result.raw} valuation={valuation} valuing={valuing} valuationError={valuationError} onValue={value} weight={weight} diameter={diameter} onBack={reset} onSave={()=>void save()} saving={Boolean(busy)} locked={startedSave&&!saved} saved={Boolean(saved)} onAnother={another} collectionHref="/app/collection" saveLabel={startedSave?'Retry same record':undefined} error={error+(error&&startedSave&&!saved?' A record may already exist. Retry saving this same capture.':'')}/>}

 </>;
}
