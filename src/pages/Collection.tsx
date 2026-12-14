import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams,Link } from 'react-router-dom';
import { Grid2X2, List, Clock, Search, Library, RefreshCw, AlertTriangle } from 'lucide-react';
import { useSharedAuth } from '@/contexts/SharedAuthContext';
import { requireSharedClient, readCoinCollection } from '@/lib/sharedSwish';
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
export default function Collection(){
 const auth=useSharedAuth(),[params,setParams]=useSearchParams(),[view,setView]=useState('grid'),[metal,setMetal]=useState('');
 const query=useQuery({queryKey:['numispath-coins',auth.user?.id],queryFn:()=>readCoinCollection(requireSharedClient()),enabled:Boolean(auth.user?.id&&auth.connected),retry:false,staleTime:30_000});
 const entries=useMemo(()=>{
   const term=(params.get('q')||'').trim().toLowerCase();
   return (query.data?.entries||[]).filter(entry=>{
     const item=entry.item,attrs=obj(item.attributes);
     const haystack=[item.canonical_title,item.catalogue_number,item.country_of_origin,item.sku,attrs.numista_type_id,attrs.denomination,attrs.mint].join(' ').toLowerCase();
     const composition=String(item.material||attrs.composition||attrs.metal||'').toLowerCase();
     return (!term||haystack.includes(term))&&(!metal||composition.includes(metal));
   }).sort((a,b)=>Date.parse(b.sortAt||'')-Date.parse(a.sortAt||''));
 },[query.data,params,metal]);
 if(auth.loading)return <p role="status">Checking existing SWISH authentication…</p>;
 if(!auth.user)return <section><h1 className="page-title">My collection</h1><p className="mt-5 text-muted-foreground">Sign in to view the coin records already held in your SWISH account.</p><Link className="primary-button mt-6" to="/login">Log in to your collection</Link></section>;
 return <><p className="eyebrow">One permanent record for every coin</p><h1 className="page-title mt-3">My collection</h1>
 <p className="mb-8 mt-3 text-muted-foreground">{query.data?`${query.data.entries.length} canonical coin records · ${query.data.counts.live??0} live · ${query.data.counts.sold??0} sold`:'Checking your shared SWISH collection'}</p>
 <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-border py-4"><div className="flex min-w-64 items-center gap-3"><Search size={18}/><input value={params.get('q')||''} onChange={e=>setParams(e.target.value?{q:e.target.value}:{})} className="min-h-12 bg-transparent text-sm" aria-label="Search coins" placeholder="Search coins and references…"/></div><div className="flex gap-2"><select aria-label="Filter metal" className="rounded-md border border-border bg-secondary px-3 text-sm" value={metal} onChange={e=>setMetal(e.target.value)}><option value="">All metals</option><option value="gold">Gold</option><option value="silver">Silver</option><option value="bronze">Bronze</option></select>{[['grid',Grid2X2],['table',List],['timeline',Clock]].map(([name,Icon])=>{const ViewIcon=Icon as typeof Grid2X2;return <button type="button" key={String(name)} aria-label={`${name} view`} aria-pressed={view===name} onClick={()=>setView(String(name))} className={`h-12 w-12 rounded-md border ${view===name?'border-primary text-primary':'border-border text-muted-foreground'}`}><ViewIcon size={18} className="mx-auto"/></button>})}<button type="button" aria-label="Refresh collection" onClick={()=>void query.refetch()} className="h-12 w-12 border border-border rounded-md"><RefreshCw className="mx-auto" size={18}/></button></div></div>
 {query.isLoading?<div role="status" className="py-20 text-center">Verifying your authorised coin collection…</div>:
 query.error?<div role="alert" className="panel mt-8 p-6"><AlertTriangle className="text-primary"/><h2 className="font-serif text-2xl mt-3">The collection could not be verified.</h2><p className="mt-3 text-sm text-muted-foreground">{query.error.message}</p><button type="button" className="secondary-button mt-4" onClick={()=>void query.refetch()}>Retry</button></div>:
 entries.length===0?<div className="flex min-h-80 flex-col items-center justify-center text-center"><Library size={42} strokeWidth={1} className="text-primary"/><h2 className="mt-5 font-serif text-3xl">{params.get('q')||metal?'No matching coins.':'No coin records in this workspace.'}</h2><p className="mt-3 max-w-lg text-sm leading-7 text-muted-foreground">Only authorised canonical SWISH coin records are displayed. No example inventory is invented.</p></div>:
 <div className={view==='grid'?'grid grid-cols-1 gap-5 py-8 sm:grid-cols-2 xl:grid-cols-3':'flex flex-col gap-3 py-8'}>{entries.map(entry=>{const item=entry.item,attrs=obj(item.attributes);const media=Array.isArray(item.media)?item.media:[];const photo=typeof item.image_url==='string'?item.image_url:media.find(x=>typeof x==='string') as string|undefined;
 return <article key={entry.id} className={`panel overflow-hidden ${view!=='grid'?'flex flex-wrap items-center gap-5 p-4':''}`}>{photo&&<img src={photo} alt={String(item.canonical_title||'Coin photograph')} loading="lazy" className={view==='grid'?'aspect-square w-full object-contain bg-white':'h-24 w-24 object-contain bg-white'}/>}<div className="flex-1 p-5"><span className="text-xs uppercase tracking-wide text-primary">{entry.tab}</span><h2 className="mt-2 font-serif text-2xl">{String(item.canonical_title||'Unattributed coin')}</h2><p className="mt-2 text-sm text-muted-foreground">{[item.country_of_origin||attrs.country,item.year_made||attrs.year,item.material||attrs.composition].filter(Boolean).join(' · ')||'Identification pending'}</p><p className="mt-3 text-xs text-muted-foreground">SWISH record: {entry.id}</p></div></article>})}</div>}
 </>;
}