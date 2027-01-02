import {sellCoinHref} from '@/lib/sellerNavigation';
import {sellerAllowed} from '@/lib/sharedSeller';
import ExistingCoinPhoto from '@/components/features/ExistingCoinPhoto';
import { Link,useParams,useNavigate,useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { ArrowLeft,Trash2 } from 'lucide-react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useAccount } from '@/contexts/AccountContext';
import { record,readCollectorDetail,deleteCollectorCoin,recoverCollectorPhotos,updateCoinProfile,identifyCoin,valueCoin,verifyScope } from '@/lib/sharedCoins';
import CoinProfile from '@/components/features/CoinProfile';
import {savedCoinProfile,buildCoinProfile,correctionFields,type Corrections} from '@/lib/coinProfile';
import {prepareOriginal,prepareCoinIdentification} from '@/lib/photography';
import {getBackend} from '@/lib/backend';
import { updateCollectionCache } from '@/lib/collectionCache';
import { refreshCollectionRecord } from '@/lib/refreshCollectionRecord';
import { toast } from 'sonner';
import CoinCurrencyCorrection from '@/components/forms/CoinCurrencyCorrection';
import { recordedCoinEstimate } from '@/lib/collectionValuation';
import CoinMeasurements from '@/components/forms/CoinMeasurements';
import { parseCoinMeasurement,type CoinMeasurementInput } from '@/lib/coinMeasurements';
import { friendlyCoinError } from '@/lib/coinResultPresentation';
export default function CoinDetail(){
 const {id}=useParams(),[params,setParams]=useSearchParams(),a=useAccount(),navigate=useNavigate(),qc=useQueryClient(),[confirm,setConfirm]=useState(false),[deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState('');
 const detail=useQuery({queryKey:['shared-coins',a.session?.user.id,a.scope?.tenantId,'detail',id],enabled:!!a.scope&&!!id,queryFn:()=>readCollectorDetail(a.scope!,id!),retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false});
 const [edit,setEdit]=useState(false),[editImages,setEditImages]=useState(false),[draft,setDraft]=useState<Corrections>({}),[initialDraft,setInitialDraft]=useState<Corrections>({}),[pending,setPending]=useState(''),[profileMessage,setProfileMessage]=useState('');
 const [repairing,setRepairing]=useState(false),[repairMessage,setRepairMessage]=useState(''),[repairFiles,setRepairFiles]=useState<File[]>([]);
 const repair=async()=>{if(!a.scope||!id||repairing)return;setRepairing(true);setRepairMessage('');try{await recoverCollectorPhotos(a.scope,id,repairFiles);await refreshCollectionRecord(qc,a.scope,id,detail.data??null);setRepairMessage('Original photographs recovered.');toast.success('Original photographs recovered.');}catch(e){setRepairMessage(e instanceof Error?e.message:'Photo recovery failed.');}finally{setRepairing(false);}};
 const source=detail,entry=detail.data;
 const remove=async()=>{if(!a.scope||!id||deleting)return;setDeleting(true);setDeleteError('');try{await deleteCollectorCoin(a.scope,id);await updateCollectionCache(qc,a.scope,entry??null,null);toast.success('Coin deleted.');navigate('/app/collection',{replace:true});}catch(e){setDeleteError(e instanceof Error?e.message:'Deletion not confirmed.');}finally{setDeleting(false);}};
 if(source.isPending)return <p role="status">Loading coin…</p>;
 if(source.isError)return <section role="alert" className="panel p-4"><p>Could not load coin.</p><button className="secondary-button mt-3" onClick={()=>void source.refetch()}>Retry</button></section>;
 if(!entry)return <section className="panel p-4"><h1 className="text-xl font-semibold">Coin not found</h1><Link className="secondary-button mt-3" to="/app/collection">Collection</Link></section>;
 const i=entry.item,attrs=record(i.attributes),images=Array.isArray(i.media)?i.media.filter((v):v is string=>typeof v==='string'&&v.startsWith('https://')):[],transfer=record(record(attrs._numispath_transfer).fields);
 const profile=savedCoinProfile(i),p=buildCoinProfile(profile.candidate,profile.raw,profile.valuation,profile.weight,profile.diameter,profile.corrections);
 const notes=String(profile.corrections.notes||transfer.privateNotes||attrs.notes||i.description||'');
 const editable=!!a.scope&&typeof i.updated_at==='string',researchable=!!a.scope?.collector&&['identified','review_required'].includes(String(i.status)),estimate=recordedCoinEstimate(i);
 const refresh=async()=>{if(a.scope&&id)await refreshCollectionRecord(qc,a.scope,id,entry);};
 const run=async(label:string,fn:()=>Promise<void>)=>{if(pending)return;setPending(label);setProfileMessage('');try{await fn();await refresh();const message=label==='Refining…'?'Identification updated. Review the new match and request a fresh estimate.':'Coin profile saved.';setProfileMessage(message);toast.success(message);}catch(e){console.warn('NumisPath profile operation failed',label,e);const message=label==='Refining…'?friendlyCoinError(e instanceof Error?e.message:String(e),'identify'):label==='Researching…'?friendlyCoinError(e instanceof Error?e.message:String(e),'value'):'Could not save your changes. Reload the coin and try again.';setProfileMessage(message);toast.error(message);}finally{setPending('');}};
 const refineCoin=(values:CoinMeasurementInput)=>run('Refining…',async()=>{
  if(!a.scope||!id||images.length!==2)throw new Error('Two original photographs are required.');
  const scope=a.scope,sb=getBackend();await verifyScope(scope);
  const files=await Promise.all(images.map(async (original,index)=>{
   const path=decodeURIComponent(new URL(original).pathname).split('/storage/v1/object/public/item-images/')[1];
   if(!path?.startsWith(id+'/')||sb.storage.from('item-images').getPublicUrl(path).data.publicUrl!==original)throw new Error('A verified original pair is required.');
   const response=await fetch(original);if(!response.ok)throw new Error('Original photograph unavailable.');
   const blob=await response.blob();return new File([blob],index?'reverse':'obverse',{type:blob.type});
  }));
  const front=await prepareOriginal(files[0]);let back:Awaited<ReturnType<typeof prepareOriginal>>|undefined;
  try{back=await prepareOriginal(files[1]);const input=await prepareCoinIdentification(front,back);
   const r=await identifyCoin(scope,input.images,parseCoinMeasurement(values.weight),parseCoinMeasurement(values.diameter),false,'',input.numistaImages,values.notes);
   await updateCoinProfile(scope,id,{corrections:{weight:values.weight,diameter:values.diameter},refinement:{candidate:r.candidates[0],raw:r.raw,notes:values.notes,measurements:{weight:values.weight,diameter:values.diameter}}});
  }finally{URL.revokeObjectURL(front.original);if(back)URL.revokeObjectURL(back.original);}
 });
 const labels:Record<string,string>={title:'Coin title',country:'Country / issuer',ruler:'Ruler or authority',year:'Issue date',denomination:'Denomination',mint:'Mint',obverse:'Obverse description',reverse:'Reverse description',reference:'Catalogue reference',grade:'Grade',metal:'Metal / composition',period:'Historical period',notes:'Private collection notes',weight:'Actual weight (g)',diameter:'Actual diameter (mm)',valuation:'Collector valuation',currency:'Currency (e.g. GBP)'};
 const placeholders:Corrections={title:p.title,country:String(profile.candidate.country||''),ruler:String(profile.candidate.ruler||''),year:String(profile.candidate.year||''),denomination:String(profile.candidate.denomination||''),mint:String(profile.candidate.mint||''),obverse:p.obverse.description,reverse:p.reverse.description,reference:p.referenceLead||p.refs[0],grade:p.condition,metal:String(profile.candidate.metal||i.material||''),period:String(attrs.period||profile.candidate.period||''),notes,valuation:estimate.value===undefined?'':String(estimate.value),currency:estimate.currency,weight:profile.weight,diameter:profile.diameter};
 return <div className="np-result space-y-3"><Link className="inline-flex min-h-10 items-center gap-2 text-sm text-primary" to="/app/collection"><ArrowLeft size={18}/>Collection</Link>
 <div className="flex flex-wrap gap-2"> {editable&&<><button className="primary-button" disabled={!!pending} onClick={()=>{if(edit){setEdit(false);return;}const values={...placeholders,...profile.corrections};setDraft(values);setInitialDraft(values);setEdit(true);}}>{edit?'Cancel edit':'Edit coin details'}</button></>}</div>
 {edit&&<form className="panel p-3 space-y-3" onSubmit={e=>{e.preventDefault();void run('Saving…',async()=>{if(!a.scope||!id)return;const changes=Object.fromEntries(correctionFields.filter(key=>(draft[key]??'')!==(initialDraft[key]??'')).map(key=>[key,draft[key]??'']));if(Object.keys(changes).length)await updateCoinProfile(a.scope,id,{corrections:changes});setEdit(false);});}}><h2 className="font-semibold">Edit coin details</h2><p className="text-xs text-muted-foreground">Edit the recorded fields. Clearing a correction restores the original attribution. Shared item corrections do not revise existing eBay listings.</p>{correctionFields.map(key=><label className="block text-sm" key={key}>{labels[key]}{key==='obverse'||key==='reverse'||key==='notes'?<textarea className="field" rows={3} value={draft[key]??''} placeholder={placeholders[key]||''} onChange={e=>setDraft(old=>({...old,[key]:e.target.value}))}/>:<input className="field" maxLength={4000} value={draft[key]??''} placeholder={placeholders[key]||''} onChange={e=>setDraft(old=>({...old,[key]:e.target.value}))}/>}</label>)}<button className="primary-button" disabled={!!pending} type="submit">{pending||'Save details'}</button></form>}
 <CoinProfile candidate={profile.candidate} raw={profile.raw} valuation={profile.valuation} corrections={profile.corrections} weight={profile.weight} diameter={profile.diameter} refinement={researchable&&<CoinMeasurements key={id} weight={profile.weight} diameter={profile.diameter} onRefine={refineCoin} pending={pending==='Refining…'} disabled={!!pending||deleting||images.length!==2}/>} marketAction={researchable&&<button className="np-text-action" disabled={!!pending} onClick={()=>void run('Researching…',async()=>{if(!a.scope||!id)return;const valuation=await valueCoin(a.scope,profile.candidate,'coins');await updateCoinProfile(a.scope,id,{valuation});})}>{pending==='Researching…'?'Estimating…':'Get estimate'}</button>} photos={<>
  {images.length?<div className="grid grid-cols-2 gap-2">{images.map((src,index)=><ExistingCoinPhoto key={src} id={entry.id} original={src} attributes={attrs} label={index===0?'Obverse':index===1?'Reverse':'Photo '+(index+1)} onSaved={refresh} editing={editImages}/>)}</div>:<section className="rounded-md border border-border p-4 text-sm text-muted-foreground"><p>No photographs</p>{a.scope?.collector&&attrs._capture_session_id===entry.id&&<div className="mt-3 space-y-2"><button className="secondary-button" disabled={repairing} onClick={()=>void repair()}>{repairing?'Recovering…':'Recover original photographs'}</button><label className="block">If you have the original files, select both photographs:<input type="file" className="block max-w-full mt-1" accept="image/jpeg,image/png,image/webp" multiple disabled={repairing} onChange={e=>setRepairFiles(Array.from(e.target.files||[]).slice(0,2))}/></label>{repairMessage&&<p role="status">{repairMessage}</p>}</div>}</section>}
  {images.length>0&&editable&&<button type="button" className="secondary-button mt-2 w-full" aria-expanded={editImages} onClick={()=>setEditImages(v=>!v)}>{editImages?'Done editing images':'Edit / change images'}</button>}
  {editImages&&Array.isArray(record(attrs._numis_collection).collection_copies)&&((record(attrs._numis_collection).collection_copies as boolean[]).some(Boolean))&&<p className="text-xs text-muted-foreground">Oversized capture saved as a high-quality full-frame JPEG copy; not the unmodified sensor file.</p>}
  {editImages&&a.scope?.collector&&images.length===2&&attrs._capture_session_id===entry.id&&!Array.isArray(attrs._original_archives)&&<p role="status" className="text-xs text-muted-foreground">Both originals saved. Private backup pending.</p>}
 </>}/>
 <div className="flex flex-wrap gap-2">

 {a.scope&&sellerAllowed(a.scope)&&<a className="primary-button" href={sellCoinHref(entry.id)}>List coin</a>}<button className="secondary-button" onClick={()=>window.print()}>Print label</button>
 </div>
 {profileMessage&&<p role="status">{profileMessage}</p>}
 {editable&&(params.get('edit')==='currency'||estimate.value!==undefined&&!estimate.currency)&&<CoinCurrencyCorrection currency={estimate.currency} pending={!!pending} onSave={currency=>run('Saving currency…',async()=>{if(!a.scope||!id)return;await updateCoinProfile(a.scope,id,{corrections:{currency}});const next=new URLSearchParams(params);next.delete('edit');setParams(next,{replace:true});})}/>}

 <div className="np-print-label hidden"><h1>{p.title}</h1><p>{p.specs.filter(([name])=>['Country / issuer','Issue date','Actual recorded weight','Actual recorded diameter'].includes(name)).map(([,value])=>value).join(' · ')}</p><p>{p.refs.join(' · ')||p.collectorReference}</p><p>{p.status}</p></div>
  {notes&&<details className="rounded-md border border-border p-3"><summary className="min-h-8 cursor-pointer text-sm font-medium">Notes &amp; description</summary><p className="whitespace-pre-wrap text-sm leading-relaxed">{notes}</p></details>}
  {a.scope?.collector&&!a.scope.collector.ebaySelling&&['identified','review_required'].includes(String(i.status))&&<section className="panel p-4" aria-label="Delete coin"><p className="text-sm text-muted-foreground">Private collection record · deleting does not end an eBay listing.</p><button className="secondary-button text-destructive mt-3" type="button" disabled={deleting} onClick={()=>setConfirm(true)}><Trash2 size={18}/>Delete coin</button>{confirm&&<div className="mt-3 space-y-3" role="alert"><p>Remove this coin record from your collection? This cannot be undone. No eBay listing will be ended.</p><div className="flex gap-2"><button type="button" className="primary-button" disabled={deleting} onClick={()=>void remove()}>{deleting?'Deleting…':'Confirm delete'}</button><button type="button" className="secondary-button" disabled={deleting} onClick={()=>setConfirm(false)}>Cancel</button></div></div>}{deleteError&&<p role="alert" className="mt-2 text-sm text-destructive">{deleteError}</p>}</section>}
 </div>;
}
