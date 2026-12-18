import ExistingCoinPhoto from '@/components/features/ExistingCoinPhoto';
import { Link,useParams,useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { ArrowLeft,Trash2 } from 'lucide-react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useAccount } from '@/contexts/AccountContext';
import { readCoins,record,readCollectorDetail,deleteCollectorCoin } from '@/lib/sharedCoins';
import { cabinetCoin } from '@/lib/collectionModel';
import { coinAmount } from '@/lib/collectionPresentation';
export default function CoinDetail(){
 const {id}=useParams(),a=useAccount(),navigate=useNavigate(),qc=useQueryClient(),[confirm,setConfirm]=useState(false),[deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState(''),q=useQuery({queryKey:['shared-coins',a.session?.user.id,a.scope?.tenantId],queryFn:readCoins,enabled:!a.scope?.collector,retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,refetchOnReconnect:false});
 const detail=useQuery({queryKey:['shared-coins',a.session?.user.id,a.scope?.tenantId,'detail',id],enabled:!!a.scope?.collector&&!!id,queryFn:()=>readCollectorDetail(a.scope!,id!),retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false});
 const source=a.scope?.collector?detail:q,entry=a.scope?.collector?detail.data:q.data?.find(r=>r.id===id);
 const remove=async()=>{if(!a.scope||!id||deleting)return;setDeleting(true);setDeleteError('');try{await deleteCollectorCoin(a.scope,id);qc.setQueryData(['shared-coins',a.session?.user.id,a.scope.tenantId,'detail',id],null);void qc.invalidateQueries({queryKey:['shared-coins']});void qc.invalidateQueries({queryKey:['account-coin-workspace']});navigate('/app/collection',{replace:true});}catch(e){setDeleteError(e instanceof Error?e.message:'Deletion not confirmed.');}finally{setDeleting(false);}};
 if(source.isPending)return <p role="status">Loading coin…</p>;
 if(source.isError)return <section role="alert" className="panel p-4"><p>Could not load coin.</p><button className="secondary-button mt-3" onClick={()=>void source.refetch()}>Retry</button></section>;
 if(!entry)return <section className="panel p-4"><h1 className="text-xl font-semibold">Coin not found</h1><Link className="secondary-button mt-3" to="/app/collection">Collection</Link></section>;
 const c=cabinetCoin(entry),i=entry.item,attrs=record(i.attributes),images=Array.isArray(i.media)?i.media.filter((v):v is string=>typeof v==='string'&&v.startsWith('https://')):[],transfer=record(record(attrs._numispath_transfer).fields);
 const estimate=c.estimate===undefined?undefined:coinAmount(c.estimate,c.estimateCurrency),notes=String(transfer.privateNotes||attrs.notes||i.description||'');
 const facts=[['Country / issuer',c.country],['Period / year',c.period],['Metal',c.metal],['Numista',c.numista],['Reference',c.catalogue],['Grade',c.grade],['Quantity',String(c.quantity)],['Weight',typeof i.weight_grams==='number'?i.weight_grams+' g':''],['Dimensions',Object.entries(record(i.dimensions_mm)).map(([key,value])=>key+': '+value+' mm').join(' · ')],['Imported value',c.historicalEstimate||'']].filter(([,value])=>value);
 return <div className="space-y-3"><Link className="inline-flex min-h-10 items-center gap-2 text-sm text-primary" to="/app/collection"><ArrowLeft size={18}/>Collection</Link><h1 className="text-2xl font-semibold leading-tight">{c.title}</h1>
  {images.length?<div className="grid grid-cols-2 gap-2">{images.map((src,index)=><ExistingCoinPhoto key={src} id={entry.id} original={src} attributes={attrs} label={'Photo '+(index+1)} onSaved={()=>source.refetch()}/>)}</div>:<p className="rounded-md border border-border p-4 text-sm text-muted-foreground">No photographs</p>}
  {estimate&&<div className="rounded-lg border border-border bg-secondary p-3"><p className="text-xs text-muted-foreground">Estimated value</p><p className="text-3xl font-semibold text-primary">{estimate.amount}</p>{estimate.qualifier&&<p className="text-xs text-muted-foreground">{estimate.qualifier}</p>}</div>}
  {facts.length>0&&<dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{facts.map(([label,value])=><div key={label} className="rounded-md border border-border p-2.5"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-sm font-medium">{value}</dd></div>)}</dl>}
  {/^N#[1-9]\d*$/.test(c.numista)&&<a className="secondary-button w-full sm:w-auto" href={'https://en.numista.com/catalogue/pieces'+c.numista.slice(2)+'.html'} target="_blank" rel="noopener noreferrer">Numista reference</a>}
  {notes&&<details className="rounded-md border border-border p-3"><summary className="min-h-8 cursor-pointer text-sm font-medium">Notes &amp; description</summary><p className="whitespace-pre-wrap text-sm leading-relaxed">{notes}</p></details>}
  {a.scope?.collector&&!a.scope.collector.ebaySelling&&['identified','review_required'].includes(String(i.status))&&<section className="panel p-4"><button className="secondary-button text-destructive" type="button" disabled={deleting} onClick={()=>setConfirm(true)}><Trash2 size={18}/>Delete coin</button>{confirm&&<div className="mt-3 space-y-3" role="alert"><p>Remove this coin record from your collection? This cannot be undone. No eBay listing will be ended.</p><div className="flex gap-2"><button type="button" className="primary-button" disabled={deleting} onClick={()=>void remove()}>{deleting?'Deleting…':'Confirm delete'}</button><button type="button" className="secondary-button" disabled={deleting} onClick={()=>setConfirm(false)}>Cancel</button></div></div>}{deleteError&&<p role="alert" className="mt-2 text-sm text-destructive">{deleteError}</p>}</section>}
 </div>;
}
