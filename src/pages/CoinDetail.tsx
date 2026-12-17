import ExistingCoinPhoto from '@/components/features/ExistingCoinPhoto';
import { Link,useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAccount } from '@/contexts/AccountContext';
import { readCoins,record } from '@/lib/sharedCoins';
import { cabinetCoin } from '@/lib/collectionModel';
import { coinAmount } from '@/lib/collectionPresentation';
export default function CoinDetail(){
 const {id}=useParams(),a=useAccount(),q=useQuery({queryKey:['shared-coins',a.session?.user.id,a.scope?.tenantId],queryFn:readCoins,retry:false,staleTime:15000}),entry=q.data?.find(r=>r.id===id);
 if(q.isPending)return <p role="status">Loading coin…</p>;
 if(q.isError)return <section role="alert" className="panel p-4"><p>Could not load coin.</p><button className="secondary-button mt-3" onClick={()=>void q.refetch()}>Retry</button></section>;
 if(!entry)return <section className="panel p-4"><h1 className="text-xl font-semibold">Coin not found</h1><Link className="secondary-button mt-3" to="/app/collection">Collection</Link></section>;
 const c=cabinetCoin(entry),i=entry.item,attrs=record(i.attributes),images=Array.isArray(i.media)?i.media.filter((v):v is string=>typeof v==='string'&&v.startsWith('https://')):[],transfer=record(record(attrs._numispath_transfer).fields);
 const estimate=c.estimate===undefined?undefined:coinAmount(c.estimate,c.estimateCurrency),notes=String(transfer.privateNotes||attrs.notes||i.description||'');
 const facts=[['Country / issuer',c.country],['Period / year',c.period],['Metal',c.metal],['Numista',c.numista],['Reference',c.catalogue],['Grade',c.grade],['Quantity',String(c.quantity)],['Weight',typeof i.weight_grams==='number'?i.weight_grams+' g':''],['Dimensions',Object.entries(record(i.dimensions_mm)).map(([key,value])=>key+': '+value+' mm').join(' · ')],['Imported value',c.historicalEstimate||'']].filter(([,value])=>value);
 return <div className="space-y-3"><Link className="inline-flex min-h-10 items-center gap-2 text-sm text-primary" to="/app/collection"><ArrowLeft size={18}/>Collection</Link><h1 className="text-2xl font-semibold leading-tight">{c.title}</h1>
  {images.length?<div className="grid grid-cols-2 gap-2">{images.map((src,index)=><ExistingCoinPhoto key={src} id={entry.id} original={src} attributes={attrs} label={'Photo '+(index+1)} onSaved={()=>q.refetch()}/>)}</div>:<p className="rounded-md border border-border p-4 text-sm text-muted-foreground">No photographs</p>}
  {estimate&&<div className="rounded-lg border border-border bg-secondary p-3"><p className="text-xs text-muted-foreground">Estimated value</p><p className="text-3xl font-semibold text-primary">{estimate.amount}</p>{estimate.qualifier&&<p className="text-xs text-muted-foreground">{estimate.qualifier}</p>}</div>}
  {facts.length>0&&<dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{facts.map(([label,value])=><div key={label} className="rounded-md border border-border p-2.5"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 break-words text-sm font-medium">{value}</dd></div>)}</dl>}
  {/^N#[1-9]\d*$/.test(c.numista)&&<a className="secondary-button w-full sm:w-auto" href={'https://en.numista.com/catalogue/pieces'+c.numista.slice(2)+'.html'} target="_blank" rel="noopener noreferrer">Numista reference</a>}
  {notes&&<details className="rounded-md border border-border p-3"><summary className="min-h-8 cursor-pointer text-sm font-medium">Notes &amp; description</summary><p className="whitespace-pre-wrap text-sm leading-relaxed">{notes}</p></details>}
 </div>;
}
