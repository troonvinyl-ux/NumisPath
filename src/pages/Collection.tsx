import { useMemo,useState } from 'react';
import { useSearchParams,Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Grid2X2,List,FileSpreadsheet,RefreshCw,Camera } from 'lucide-react';
import { useAccount } from '@/contexts/AccountContext';
import { readCoins } from '@/lib/sharedCoins';
import { cabinetCoin,filterCabinet,EMPTY_CABINET_FILTERS,type CabinetFilters as Filters } from '@/lib/collectionModel';
import { sortCabinet,type CabinetSort } from '@/lib/collectionPresentation';
import CabinetStatistics from '@/components/features/collection/CabinetStatistics';
import CabinetFilters from '@/components/features/collection/CabinetFilters';
import CabinetCoin from '@/components/features/collection/CabinetCoin';
export default function Collection(){
 const [params,setParams]=useSearchParams(),[view,setView]=useState<'grid'|'list'>('list'),[sort,setSort]=useState<CabinetSort>('recent'),[filters,setFilters]=useState<Filters>(EMPTY_CABINET_FILTERS),a=useAccount();
 const q=useQuery({queryKey:['shared-coins',a.session?.user.id,a.scope?.tenantId],queryFn:readCoins,retry:false,staleTime:15000}),coins=useMemo(()=>(q.data||[]).map(cabinetCoin),[q.data]);
 const rows=useMemo(()=>sortCabinet(filterCabinet(coins,{...filters,query:params.get('q')||'',photo:params.get('photo')||filters.photo}),sort),[coins,filters,params,sort]);
 const update=(key:keyof Filters,value:string)=>{if(key==='photo'){const next=new URLSearchParams(params);if(value)next.set('photo',value);else next.delete('photo');setParams(next);}else setFilters(s=>({...s,[key]:value}));};
 const clear=()=>{setFilters(EMPTY_CABINET_FILTERS);setParams({});};
 return <div className="space-y-3">
  <div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-semibold">My collection</h1><div className="flex gap-1"><Link className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border text-primary" to="/transfer" aria-label="Collection transfer" title="Collection transfer"><FileSpreadsheet size={19}/></Link><button className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border" aria-label="Refresh collection" title="Refresh collection" disabled={q.isFetching} onClick={()=>void q.refetch()}><RefreshCw size={17}/></button></div></div>
  {q.isPending?<p role="status" className="py-5 text-sm text-muted-foreground">Loading collection…</p>:q.isError?<section className="panel p-4" role="alert"><p>Could not load collection.</p><button className="secondary-button mt-2" disabled={q.isFetching} onClick={()=>void q.refetch()}>Retry</button></section>:<CabinetStatistics coins={coins}/>}
  <div className="flex flex-wrap items-center justify-between gap-2"><label className="sr-only" htmlFor="collection-query">Search collection</label><input id="collection-query" className="min-h-11 min-w-[120px] flex-1 rounded-md border border-border bg-background px-3 text-sm" placeholder="Search coins" value={params.get('q')||''} onChange={e=>{const next=new URLSearchParams(params);if(e.target.value)next.set('q',e.target.value);else next.delete('q');setParams(next);}}/><label className="sr-only" htmlFor="collection-sort">Sort</label><select id="collection-sort" aria-label="Sort collection" className="min-h-11 max-w-[142px] rounded-md border border-border bg-background px-2 text-sm" value={sort} onChange={e=>setSort(e.target.value as CabinetSort)}><option value="recent">Newest</option><option value="oldest">Oldest</option><option value="name">Name A–Z</option></select><div className="flex rounded-md border border-border"><button className={`flex h-11 w-10 items-center justify-center rounded-l-md ${view==='list'?'bg-primary/15 text-primary':''}`} aria-label="Compact list" aria-pressed={view==='list'} onClick={()=>setView('list')}><List size={19}/></button><button className={`flex h-11 w-10 items-center justify-center rounded-r-md ${view==='grid'?'bg-primary/15 text-primary':''}`} aria-label="Photographic grid" aria-pressed={view==='grid'} onClick={()=>setView('grid')}><Grid2X2 size={19}/></button></div></div>
  <CabinetFilters filters={{...filters,photo:params.get('photo')||filters.photo}} onChange={update} onReset={clear}/>
  {q.isSuccess&&<>{rows.length!==coins.length&&<p className="text-xs text-muted-foreground">{rows.length} / {coins.length} records</p>}{rows.length?<div className={view==='grid'?'grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4':'space-y-2'}>{rows.map(coin=><CabinetCoin key={coin.entry.id} coin={coin} compact={view==='list'}/>)}</div>:<section className="panel flex flex-col items-center gap-3 p-6 text-center"><p className="font-semibold">{coins.length?'No matching coins':'Add your first coin'}</p>{coins.length?<button className="secondary-button" onClick={clear}>Clear filters</button>:<Link className="primary-button" to="/app/identify"><Camera size={18}/>Identify</Link>}</section>}</>}
 </div>;
}
