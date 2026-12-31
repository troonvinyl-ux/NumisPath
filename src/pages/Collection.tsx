import { useEffect,useMemo,useState } from 'react';
import { useSearchParams,Link } from 'react-router-dom';
import { Grid2X2,List,FileSpreadsheet,RefreshCw,Camera } from 'lucide-react';
import { useAccount } from '@/contexts/AccountContext';
import { useCollectionInventory,useCollectionSummary } from '@/hooks/useCollectionQueries';
import { useCollectionPosition } from '@/hooks/useCollectionPosition';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { collectionReadDiagnostic } from '@/lib/collectionReadDiagnostic';
import { cabinetCoin,filterCabinet,EMPTY_CABINET_FILTERS,type CabinetFilters as Filters } from '@/lib/collectionModel';
import { sortCabinet,needsFullCollection,type CabinetSort } from '@/lib/collectionPresentation';
import CabinetStatistics from '@/components/features/collection/CabinetStatistics';
import CabinetFilters from '@/components/features/collection/CabinetFilters';
import CabinetCoin from '@/components/features/collection/CabinetCoin';
export default function Collection(){
 const [params,setParams]=useSearchParams(),a=useAccount(),online=useOnlineStatus();
 const view=params.get('view')==='grid'?'grid':'list',sort:CabinetSort=params.get('sort')==='name'?'name':params.get('sort')==='oldest'?'oldest':'recent';
 const filters=useMemo(()=>Object.fromEntries(Object.keys(EMPTY_CABINET_FILTERS).map(key=>[key,params.get(key)||''])) as unknown as Filters,[params]);
 const {q,paged}=useCollectionInventory(a.scope),summary=useCollectionSummary(a.scope),collector=!!a.scope?.collector,source=collector?paged:q;
 const coins=useMemo(()=>(collector?[...new Map((paged.data?.pages.flatMap(page=>page.rows)||[]).map(row=>[row.id,row])).values()]:q.data||[]).map(cabinetCoin),[collector,paged.data,q.data]);
 const {visible,setVisible}=useCollectionPosition(a.session?.user.id,a.scope?.tenantId,params.toString(),!!a.scope&&(source.isSuccess||coins.length>0));
 const pending=a.workspaceLoading||!!a.scope&&source.isPending,partial=collector&&(paged.hasNextPage||paged.isFetchNextPageError);
 const fullSearch=needsFullCollection(params);
 const {hasNextPage,isFetching,isFetchNextPageError,fetchNextPage}=paged;
 useEffect(()=>{if(collector&&fullSearch&&online&&hasNextPage&&!isFetching&&!isFetchNextPageError&&!a.workspaceError)void fetchNextPage({cancelRefetch:false});},[collector,fullSearch,online,hasNextPage,isFetching,isFetchNextPageError,fetchNextPage,a.workspaceError,paged.data?.pages.length]);
 const [retrying,setRetrying]=useState(false);
 const retry=async()=>{
  if(retrying)return;
  setRetrying(true);
  try{
   const previous=a.scope;
   if(!previous||a.workspaceError||source.isError){
    const refreshed=await a.retryWorkspace();
    if(refreshed.error||!previous||!refreshed.data||refreshed.data.userId!==previous.userId||refreshed.data.tenantId!==previous.tenantId||!!refreshed.data.collector!==!!previous.collector)return;
   }
   await Promise.all([source.refetch(),...(collector?[summary.refetch()]:[])]);
  }finally{setRetrying(false);}
 };
 const rows=useMemo(()=>sortCabinet(filterCabinet(coins,{...filters,query:params.get('q')||''}).filter(coin=>params.get('currency')!=='missing'||coin.estimate!==undefined&&!/^[A-Z]{3}$/.test(coin.estimateCurrency)),sort),[coins,filters,params,sort]);
 const update=(key:string,value:string)=>{const next=new URLSearchParams(params);if(value)next.set(key,value);else next.delete(key);setParams(next,{replace:true});};
 const clear=()=>setParams({},{replace:true});
 return <div className="space-y-3">
  <div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-semibold">My collection</h1><div className="flex gap-1"><Link className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border text-primary" to="/transfer" aria-label="Collection transfer"><FileSpreadsheet size={19}/></Link><button className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border disabled:opacity-50 hover:bg-secondary" aria-label="Refresh collection" disabled={retrying||source.isFetching||!online} onClick={retry}><RefreshCw size={17}/></button></div></div>
  {!online&&<p role="status" className="text-sm text-muted-foreground">Offline · showing cached records where available. Reconnect to refresh or make changes.</p>}
  {pending?<p role="status" className="py-5 text-muted-foreground">{online?'Loading collection…':'Reconnect to load your collection.'}</p>:a.workspaceError||!a.scope?<section className="panel p-4" role="alert"><p>Coin workspace unavailable. Retry to verify your account and collection access.</p><button className="secondary-button mt-2" disabled={retrying||a.workspaceLoading||!online} onClick={retry}>Retry workspace</button></section>:source.isError&&!coins.length?<section className="panel p-4" role="alert"><p>Could not load collection.</p><p className="mt-2 text-sm text-muted-foreground">{collectionReadDiagnostic(source.error)}</p><button className="secondary-button mt-2" disabled={retrying||source.isFetching||!online} onClick={retry}>{retrying?'Verifying access…':'Retry'}</button></section>:<CabinetStatistics coins={coins} summary={collector?summary.data:undefined}/>}
  {partial&&<p className="text-sm text-muted-foreground" role="status">{coins.length} records loaded · {fullSearch&&online&&!paged.isFetchNextPageError?'Checking remaining collection records…':'Search and filters currently cover loaded records only.'} {summary.data?'Value and coin count cover the whole collection.':'Totals shown cover loaded records.'}</p>}
  {collector&&summary.isError&&<p className="text-sm text-muted-foreground" role="status">{summary.data?'Could not refresh totals; showing last recorded totals.':'Full collection totals unavailable; showing loaded records.'}</p>}
  {!!a.scope&&!a.workspaceError&&source.isError&&coins.length>0&&!paged.isFetchNextPageError&&<p className="text-muted-foreground" role="alert">Could not refresh collection. Showing previously loaded records. {collectionReadDiagnostic(source.error)} Use Refresh to retry.</p>}
  {!!a.scope&&!a.workspaceError&&collector&&paged.isFetchNextPageError&&<p className="text-muted-foreground" role="alert">The next page could not load. Your loaded records are retained. Retry below.</p>}
  <div className="flex flex-wrap items-center justify-between gap-2"><label className="sr-only" htmlFor="collection-query">Search collection</label><input id="collection-query" className="min-h-11 min-w-[120px] flex-1 rounded-md border border-border bg-background px-3 text-base" placeholder="Search coins" value={params.get('q')||''} onChange={e=>update('q',e.target.value)}/><label className="sr-only" htmlFor="collection-sort">Sort</label><select id="collection-sort" className="min-h-11 max-w-[142px] rounded-md border border-border bg-background px-2 text-base" value={sort} onChange={e=>update('sort',e.target.value)}><option value="recent">Newest</option><option value="oldest">Oldest</option><option value="name">Name A–Z</option></select><div className="flex rounded-md border border-border"><button className={`flex h-11 w-11 items-center justify-center rounded-l-md hover:bg-secondary ${view==='list'?'bg-primary/15 text-primary':''}`} aria-label="Compact list" aria-pressed={view==='list'} onClick={()=>update('view','list')}><List size={19}/></button><button className={`flex h-11 w-11 items-center justify-center rounded-r-md hover:bg-secondary ${view==='grid'?'bg-primary/15 text-primary':''}`} aria-label="Photographic grid" aria-pressed={view==='grid'} onClick={()=>update('view','grid')}><Grid2X2 size={19}/></button></div></div>
  {params.get('currency')==='missing'&&<div className="flex items-center justify-between gap-3 rounded-md border border-border p-3"><p className="text-sm">Coins needing a currency · open a coin, then Edit coin to record its currency.</p><button className="secondary-button" onClick={()=>update('currency','')}>Clear</button></div>}
  <CabinetFilters filters={filters} onChange={update} onReset={clear}/>
  {collector&&a.scope?.collector&&a.scope.collector.used>=a.scope.collector.limit&&<p role="status" className="text-sm text-muted-foreground">Your free collection is full ({a.scope.collector.used} / {a.scope.collector.limit}). You can still review, edit and remove existing coins.</p>}
  {a.scope&&!a.workspaceError&&(source.isSuccess||coins.length>0)&&<>{rows.length!==coins.length&&<p className="text-xs text-muted-foreground">{rows.length} / {coins.length} records</p>}{rows.length?<div className={view==='grid'?'grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4':'space-y-2'}>{rows.slice(0,visible).map(coin=><CabinetCoin key={coin.entry.id} coin={coin} compact={view==='list'}/>)}</div>:<section className="panel flex flex-col items-center gap-3 p-6 text-center"><p className="font-semibold">{partial?(fullSearch&&online&&!paged.isFetchNextPageError?'Searching remaining records…':'No matching loaded coins'):coins.length?'No matching coins':'Add your first coin'}</p>{coins.length||params.toString()?<button className="secondary-button" onClick={clear}>Clear filters</button>:<Link className="primary-button" to="/app/identify"><Camera size={18}/>Identify</Link>}</section>}{rows.length>visible&&<button className="secondary-button w-full" onClick={()=>setVisible(v=>v+40)}>Show more ({Math.min(visible,rows.length)} of {rows.length})</button>}</>}
  {!!a.scope&&!a.workspaceError&&collector&&(paged.hasNextPage||paged.isFetchNextPageError)&&<button className="secondary-button min-h-11 w-full" disabled={paged.isFetching||!online} onClick={()=>void paged.fetchNextPage({cancelRefetch:false})}>{paged.isFetchingNextPage?'Loading next page…':paged.isFetchNextPageError?'Retry next page':'Load next 40 records'}</button>}
 </div>;
}
