import type {Correction} from '@/components/features/PrecisionTools';
import CoinPrecisionTools from '@/components/features/CoinPrecisionTools';
import { useState,useCallback,useRef,useEffect } from 'react';
import { toast } from 'sonner';
import { useAccount } from '@/contexts/AccountContext';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { combinePhotos,prepareCoinIdentification,isCollectionPhotoCopy,type PhotoEvidence } from '@/lib/photography';
import NumisSharedScan from '@/components/features/NumisSharedScan';
import IdentificationCapture from '@/components/features/IdentificationCapture';
import { coinScope,identifyCoin,valueCoin,saveCoin,attachCaptureCorrections,saveHooverStudio,updateCoinProfile,type RecordData,type Scope } from '@/lib/sharedCoins';
import { refreshCollectionRecord } from '@/lib/refreshCollectionRecord';
import { useCoinStudio } from '@/hooks/useCoinStudio';
import CoinResult from '@/components/features/CoinResult';
import { canAutoValue } from '@/lib/coinResultPresentation';
import type { CoinMeasurementInput } from '@/lib/coinMeasurements';
import { friendlyCoinError } from '@/lib/coinResultPresentation';
type Result=Awaited<ReturnType<typeof identifyCoin>>;
export default function Identify(){
 const account=useAccount(),[manualTitle,setManualTitle]=useState('');
 const [front,setFront]=useState<PhotoEvidence>(),[back,setBack]=useState<PhotoEvidence>(),[weight,setWeight]=useState(''),[diameter,setDiameter]=useState(''),[islamic,setIslamic]=useState(false);
 const [corrections,setCorrections]=useState<{file:Blob;result:Correction}[]>([]);
 const [result,setResult]=useState<Result>(),[selected,setSelected]=useState(0),[valuation,setValuation]=useState<RecordData>(),[busy,setBusy]=useState(''),[error,setError]=useState(''),[saved,setSaved]=useState(''),[sellingReady,setSellingReady]=useState(false),[startedSave,setStartedSave]=useState(false),[captureKey,setCaptureKey]=useState(0);
 const [valuing,setValuing]=useState(false),[valuationError,setValuationError]=useState(''),[studioLink,setStudioLink]=useState(''),[cameraOpen,setCameraOpen]=useState(true),[cameraFace,setCameraFace]=useState<'Obverse'|'Reverse'|'Precision'>('Obverse');
 const identificationGeneration=useRef(0),precisionSource=useRef(false);
 const pendingValuation=useRef<Promise<RecordData|undefined>>(),valuationGeneration=useRef(0),operation=useRef(false),autoAttempt=useRef(''),alive=useRef(true),attempt=useRef<{id:string;scope:Scope;files:Blob[];originals:string[];weight?:number;diameter?:number;precision?:boolean}|null>(null),query=useQueryClient();
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;valuationGeneration.current++;identificationGeneration.current++;};},[]);
 useEffect(()=>()=>{if(front)URL.revokeObjectURL(front.original);},[front]);useEffect(()=>()=>{if(back)URL.revokeObjectURL(back.original);},[back]);
 const frontStudio=useCoinStudio(front?.file),backStudio=useCoinStudio(back?.file),studio=[frontStudio.result,backStudio.result],studioBusy=frontStudio.busy||backStudio.busy,selectedCorrections=[front?.file,back?.file].map(file=>corrections.find(c=>c.file===file)?.result),prepared=studio.map((value,index)=>selectedCorrections[index]?.transparentUrl??(value?.status==='ready'?value.url:undefined));
 const reset=useCallback(()=>{identificationGeneration.current++;setStudioLink('');pendingValuation.current=undefined;valuationGeneration.current++;setValuing(false);setValuationError('');setResult(undefined);setValuation(undefined);setSaved('');setSellingReady(false);setError('');setStartedSave(false);attempt.current=null;},[]);
 const clearPrecision=useCallback(()=>{if(precisionSource.current){precisionSource.current=false;setDiameter('');}},[]);
 const onFront=useCallback((p:PhotoEvidence)=>{clearPrecision();setFront(p);reset();if(isCollectionPhotoCopy(p.file))toast.info('Large photograph prepared as a high-quality full-frame JPEG copy.');},[reset,clearPrecision]),onBack=useCallback((p:PhotoEvidence)=>{clearPrecision();setBack(p);reset();if(isCollectionPhotoCopy(p.file))toast.info('Large photograph prepared as a high-quality full-frame JPEG copy.');},[reset,clearPrecision]);
 const run=async(label:string,fn:()=>Promise<void>)=>{if(operation.current)return;operation.current=true;setBusy(label);setError('');try{await fn();}catch(e){if(alive.current){const message=e instanceof Error?e.message:String(e);setError(message);if(/workspace changed/i.test(message))account.retryWorkspace();const saving=label.toLowerCase().includes('sav');toast.error(friendlyCoinError(message,saving?'save':'identify',saving&&!!attempt.current));}}finally{operation.current=false;if(alive.current)setBusy('');}};
 const positive=(v:string)=>{if(!v.trim())return undefined;const n=Number(v);if(!Number.isFinite(n)||n<=0)throw new Error('Measurements must be positive numbers.');return n;};
 const requestValue=(scope:Scope,c:RecordData,specialistId:string)=>{
  const generation=++valuationGeneration.current;setValuation(undefined);setValuationError('');setValuing(true);
  const pending=(async()=>{try{const data=await valueCoin(scope,c,specialistId);if(alive.current&&generation===valuationGeneration.current){setValuation(data);return data;}}catch(e){if(alive.current&&generation===valuationGeneration.current)setValuationError(e instanceof Error?e.message:String(e));}finally{if(alive.current&&generation===valuationGeneration.current)setValuing(false);}return undefined;})();
  pendingValuation.current=pending;return pending;
 };
 const identify=()=>{
  if(!account.session){setError('Sign in to run coin identification and save it to your collection.');return;}
  return run('Identifying…',async()=>{
  if(!front||!back)return;reset();const generation=identificationGeneration.current,w=positive(weight),d=positive(diameter);
  const files=[front.file,back.file], [{images,numistaImages},scope]=await Promise.all([prepareCoinIdentification(front,back),account.scope?Promise.resolve(account.scope):coinScope()]);
  const capture={id:crypto.randomUUID(),scope,files,originals:[front.original,back.original],weight:w,diameter:d,precision:precisionSource.current};attempt.current=capture;
  const identified=await identifyCoin(scope,images,w,d,islamic,'',numistaImages,'',capture.precision?'NPPS-1':undefined);if(!alive.current||generation!==identificationGeneration.current||attempt.current!==capture)return;setSelected(0);setResult(identified);if(canAutoValue(identified.candidates[0]))void requestValue(scope,identified.candidates[0],identified.specialistId);
  });
 };
 useEffect(()=>{if(!account.scope||cameraOpen||!front||!back||result||startedSave||operation.current)return;const pair=front.original+'|'+back.original+'|'+(precisionSource.current?diameter:'');if(autoAttempt.current===pair)return;autoAttempt.current=pair;void identify();},[account.scope,front,back,cameraOpen]);
 const refine=({weight:nextWeight,diameter:nextDiameter,notes}:CoinMeasurementInput)=>run('Refining…',async()=>{
  const capture=attempt.current;if(!front||!back||!result||!capture||startedSave)return;
  const generation=++identificationGeneration.current,w=positive(nextWeight),d=positive(nextDiameter);
  const input=await prepareCoinIdentification(front,back);
  const identified=await identifyCoin(capture.scope,input.images,w,d,islamic,'',input.numistaImages,notes,capture.precision&&nextDiameter===diameter?'NPPS-1':undefined);
  if(!alive.current||generation!==identificationGeneration.current||attempt.current!==capture)return;
  capture.weight=w;capture.diameter=d;if(nextDiameter!==diameter){capture.precision=false;precisionSource.current=false;}setWeight(nextWeight);setDiameter(nextDiameter);setSelected(0);setResult(identified);
  pendingValuation.current=undefined;valuationGeneration.current++;setValuation(undefined);setValuing(false);setValuationError('');
  if(canAutoValue(identified.candidates[0]))void requestValue(capture.scope,identified.candidates[0],identified.specialistId);
  toast.success('Identification updated. Review the new match before saving.');
 });
 const candidate=result?.candidates[selected],value=()=>{if(!operation.current&&candidate&&result&&attempt.current)void requestValue(attempt.current.scope,candidate,result.specialistId);};
 const choose=(i:number)=>{if(operation.current||!result||!attempt.current||startedSave||i===selected)return;pendingValuation.current=undefined;valuationGeneration.current++;setValuation(undefined);setValuing(false);setValuationError('');setSelected(i);if(canAutoValue(result.candidates[i]))void requestValue(attempt.current.scope,result.candidates[i],result.specialistId);};
 const manual=()=>run('Preparing…',async()=>{
  if(!front||!back)return;const w=positive(weight),d=positive(diameter),scope=account.scope??await coinScope();if(!scope.collector)throw new Error('A verified collector account is required.');
  const files=[front.file,back.file];
  attempt.current={id:crypto.randomUUID(),scope,files,originals:[front.original,back.original],weight:w,diameter:d,precision:precisionSource.current};setSelected(0);setValuation(undefined);setResult({candidates:[{title:manualTitle.trim()||'Unattributed coin',confidence:0,warnings:['Identification not confirmed; review or identify later.']}],raw:{},specialistId:'coins'});
 });
 const another=()=>{setCorrections([]);reset();setManualTitle('');setFront(undefined);setBack(undefined);setWeight('');setDiameter('');precisionSource.current=false;setCaptureKey(k=>k+1);autoAttempt.current='';setCameraFace('Obverse');setCameraOpen(true);};
 const save=()=>run('Saving…',async()=>{
  if(!candidate||!result||!attempt.current)return;const capture=attempt.current;setStartedSave(true);
  // Optional market research and cutout linking must not delay a durable original-pair save.
  const completedValuation=valuation,lateValuation=pendingValuation.current;
  const id=await saveCoin(capture.scope,capture.id,{...candidate,...(capture.precision?{diameter_mm:capture.diameter,_diameter_source:'NPPS-1',_precision_diameter_complete:'1'}:{})},result.raw,result.specialistId,capture.files,capture.weight,capture.diameter,completedValuation,message=>{toast.warning(message);});
  const selectedIds=capture.files.map(file=>corrections.find(c=>c.file===file)?.result.correctionId);
  await attachCaptureCorrections(capture.scope,id,selectedIds);
  await refreshCollectionRecord(query,capture.scope,id).catch(()=>toast.warning('Coin saved. Refresh your collection if it is not yet visible.'));
  if(alive.current){setSaved(id);toast.success('Added to collection.');}
  void (async()=>{
   const settled=await Promise.all([frontStudio.settle(capture.files[0]),backStudio.settle(capture.files[1])]);
   const slots=settled.flatMap((photo,index)=>!selectedIds[index]&&photo?.status==='ready'?[{index,photo,original:capture.files[index]}]:[]);
   if(slots.length)await saveHooverStudio(capture.scope,id,slots);
   if(alive.current&&attempt.current===capture&&slots.length+selectedIds.filter(Boolean).length<2)setStudioLink('Originals saved. One or both prepared photographs were unavailable.');
   if(capture.scope.collector&&!completedValuation&&lateValuation){const value=await lateValuation;if(value)await updateCoinProfile(capture.scope,id,{valuation:value});}
   await refreshCollectionRecord(query,capture.scope,id);
  })().catch(()=>{if(alive.current&&attempt.current===capture)setStudioLink('Originals saved. Some optional photo or market updates were unavailable; open the saved coin to retry.');}).finally(()=>{if(alive.current&&attempt.current===capture)setSellingReady(true);});
 });
 const download=()=>run('Preparing download…',async()=>{if(!front||!back)return;const faces=await Promise.all([frontStudio.settle(front.file),backStudio.settle(back.file)]),a=document.createElement('a');a.href=await combinePhotos(front,back,faces.map((p,index)=>selectedCorrections[index]?.transparentUrl??(p?.status==='ready'?p.url:undefined)));a.download='numispath-obverse-reverse-2400x1200.png';a.click();});
 const retryStudio=()=>{if(frontStudio.result?.status==='fallback')frontStudio.retry();if(backStudio.result?.status==='fallback')backStudio.retry();};
 return <>{cameraOpen&&<NumisSharedScan diameter={precisionSource.current?diameter:undefined} onDiameter={v=>{precisionSource.current=true;setDiameter(String(v));autoAttempt.current='';reset();}} onClearDiameter={()=>{if(precisionSource.current){precisionSource.current=false;setDiameter('');reset();}}} singleRetake={!!result&&cameraFace!=='Precision'} key={cameraFace} initialFace={cameraFace} front={front} back={back} prepared={prepared} processing={studioBusy} onClose={()=>setCameraOpen(false)} onDone={()=>setCameraOpen(false)} onCapture={(face,p)=>face==='Obverse'?onFront(p):onBack(p)}/>}{!cameraOpen&&!busy&&!startedSave&&<CoinPrecisionTools key={captureKey+':'+(front?.original??'')+':'+(back?.original??'')} faces={[...(front?[{label:'Obverse',file:front.file}]:[]),...(back?[{label:'Reverse',file:back.file}]:[])]} onUse={(face,result)=>{if(!face.file)return;const file=face.file;setCorrections(v=>[...v.filter(c=>c.file!==file),{file,result}]);}} onMeasure={result?undefined:v=>{precisionSource.current=false;setDiameter(v);reset();}}/>}{!result?<><IdentificationCapture front={front} back={back} prepared={prepared} preparing={[frontStudio.busy,backStudio.busy]} failed={studio.map(p=>p?.status==='fallback')} onRetryPreparation={index=>(index===0?frontStudio:backStudio).retry()} onFront={onFront} onBack={onBack} weight={weight} diameter={diameter} islamic={islamic} onWeight={v=>{setWeight(v);reset();}} onDiameter={v=>{precisionSource.current=false;setDiameter(v);reset();}} onIslamic={v=>{setIslamic(v);reset();}} busy={busy} locked={startedSave} captureKey={captureKey} error={error} onCamera={()=>{setCameraFace(front&&back?'Precision':front?'Reverse':'Obverse');setCameraOpen(true);}} onIdentify={()=>void identify()} onDownload={()=>void download()}/>{!account.loading&&!account.session&&front&&back&&!cameraOpen&&!busy&&<section className="panel mt-3 space-y-2 p-4" role="status"><p>Sign in to identify this coin with SWISH and save it to your private collection. Photographs remain on this page until you leave; they are not uploaded until you choose Identify.</p><div className="flex flex-wrap gap-2"><Link className="primary-button" to="/login?next=%2Fapp%2Fidentify">Sign in</Link><Link className="secondary-button" to="/register?next=%2Fapp%2Fidentify">Create a free account</Link></div></section>}{account.scope?.collector&&front&&back&&!cameraOpen&&!busy&&<details className="panel mt-3 p-3"><summary className="min-h-11 cursor-pointer text-sm font-medium">Record without identification</summary><label className="block">Coin name (optional)<input className="field" value={manualTitle} onChange={e=>setManualTitle(e.target.value)} placeholder="Unattributed coin"/></label><button className="secondary-button" onClick={()=>void manual()}>Continue to save</button></details>}</>:<CoinResult photos={[{label:'Obverse',src:front?.original,prepared:prepared[0],engine:selectedCorrections[0]?'Human-corrected rim':studio[0]?.status==='ready'&&studio[0].edge?`SWISH ${studio[0].edge.engineVersion} · ${studio[0].edge.inputMode==='archived-original'?'original bytes':'bounded copy'}`:undefined},{label:'Reverse',src:back?.original,prepared:prepared[1],engine:selectedCorrections[1]?'Human-corrected rim':studio[1]?.status==='ready'&&studio[1].edge?`SWISH ${studio[1].edge.engineVersion} · ${studio[1].edge.inputMode==='archived-original'?'original bytes':'bounded copy'}`:undefined}]} studioBusy={studioBusy} studioMessage={studioLink||(!studioBusy?studio.map((p,i)=>p?.status==='fallback'?(i===0?'Obverse: ':'Reverse: ')+p.message:'').filter(Boolean).join(' '):'')} onPrepare={!saved&&!startedSave&&!studioBusy&&studio.some(p=>p?.status==='fallback')?retryStudio:undefined} candidates={result.candidates} selected={selected} onSelect={choose} raw={result.raw} valuation={valuation} valuing={valuing} valuationError={valuationError} onValue={value} weight={weight} diameter={diameter} onRefine={refine} refining={busy==='Refining…'} onBack={()=>{reset();setCameraFace('Obverse');setCameraOpen(true);}} onRetake={face=>{setCameraFace(face);setCameraOpen(true);}} onPrecision={()=>{setCameraFace('Precision');setCameraOpen(true);}} onSave={()=>void save()} saving={!!busy} locked={startedSave&&!saved} saved={!!saved} sellingReady={sellingReady} onAnother={another} collectionHref={saved?'/app/collection/'+saved:'/app/collection'} saveLabel={startedSave?'Retry same record':undefined} error={error?friendlyCoinError(error,startedSave?'save':'identify',startedSave&&!saved):''}/>}</>;
}

