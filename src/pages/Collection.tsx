import { useEffect,useMemo,useState,useRef } from 'react';
import { useSearchParams,Link } from 'react-router-dom';
import { Grid2X2,List,FileSpreadsheet,RefreshCw,Camera } from 'lucide-react';
import { useAccount } from '@/contexts/AccountContext';
import {sellerAllowed} from '@/lib/sharedSeller';
import {sellerHref} from '@/lib/sellerNavigation';
import { useCollectionInventory,useCollectionSummary } from '@/hooks/useCollectionQueries';
import { useCollectionPosition } from '@/hooks/useCollectionPosition';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { updateCoinProfile } from '@/lib/sharedCoins';
import { collectionReadDiagnostic } from '@/lib/collectionReadDiagnostic';
import { cabinetCoin,cabinetStatistics,filterCabinet,EMPTY_CABINET_FILTERS,type CabinetFilters as Filters } from '@/lib/collectionModel';
import { sortCabinet,needsFullCollection,type CabinetSort } from '@/lib/collectionPresentation';
import CabinetStatistics from '@/components/features/collection/CabinetStatistics';
import CollectionValue from '@/components/features/collection/CollectionValue';
import CabinetFilters from '@/components/features/collection/CabinetFilters';
import CabinetCoin from '@/components/features/collection/CabinetCoin';
export default function Collection(){
 const [params,setParams]=useSearchParams(),a=useAccount(),online=useOnlineStatus();
 const view=params.get('view')==='grid'?'grid':'list',sort:CabinetSort=params.get('sort')==='name'?'name':params.get('sort')==='oldest'?'oldest':'recent';
 const filters=useMemo(()=>Object.fromEntries(Object.keys(EMPTY_CABINET_FILTERS).map(key=>[key,params.get(key)||''])) as unknown as Filters,[params]);
 const {paged}=useCollectionInventory(a.scope),summary=useCollectionSummary(a.scope),collector=!!a.scope?.collector,source=paged;
 const coins=useMemo(()=>[...new Map((paged.data?.pages.flatMap(page=>page.rows)||[]).map(row=>[row.id,row])).values()].map(cabinetCoin),[paged.data]);
 const {visible,setVisible}=useCollectionPosition(a.session?.user.id,a.scope?.tenantId,params.toString(),!!a.scope&&(source.isSuccess||coins.length>0));
 const pending=a.workspaceLoading||!!a.scope&&source.isPending,partial=(paged.hasNextPage||paged.isFetchNextPageError);
 const fullSearch=needsFullCollection(params);
 const {hasNextPage,isFetching,isFetchNextPageError,fetchNextPage}=paged;
 useEffect(()=>{if(a.scope&&fullSearch&&online&&hasNextPage&&!isFetching&&!isFetchNextPageError&&!a.workspaceError)void fetchNextPage({cancelRefetch:false});},[a.scope,fullSearch,online,hasNextPage,isFetching,isFetchNextPageError,fetchNextPage,a.workspaceError,paged.data?.pages.length]);
 const [retrying,setRetrying]=useState(false),[bulkCurrency,setBulkCurrency]=useState('GBP'),[confirmCurrency,setConfirmCurrency]=useState(false),[currencyProgress,setCurrencyProgress]=useState(''),[currencyBusy,setCurrencyBusy]=useState(false);
 const currencyLock=useRef(false);
 const missingCurrency=useMemo(()=>coins.filter(coin=>coin.estimate!==undefined&&!/^[A-Z]{3}$/.test(coin.estimateCurrency)),[coins]);
 const confirmMissingCurrency=async()=>{
  const scope=a.scope,code=bulkCurrency.trim().toUpperCase();
  if(!scope||currencyLock.current||!confirmCurrency||!/^[A-Z]{3}$/.test(code)||!missingCurrency.length)return;
  currencyLock.current=true;setCurrencyBusy(true);setConfirmCurrency(false);let saved=0,failed=0,skipped=0;
  // Explicitly confirmed missing estimates only; no amount conversion or overwrite.
  for(let start=0;start<missingCurrency.length;start+=4){
   await Promise.all(missingCurrency.slice(start,start+4).map(async c=>{try{const result=await updateCoinProfile(scope,c.entry.id,{corrections:{currency:code},onlyMissingCurrency:true});if(result===false)skipped++;else saved++;}catch{failed++;}}));
   setCurrencyProgress('Saved '+saved+' · skipped '+skipped+' · failed '+failed+' of '+missingCurrency.length);
  }
  try{await Promise.all([source.refetch(),summary.refetch()]);}finally{currencyLock.current=false;setCurrencyBusy(false);}
 };
 const retry=async()=>{
  if(retrying)return;
  setRetrying(true);
  try{
   const previous=a.scope;
   if(!previous||a.workspaceError||source.isError){
    const refreshed=await a.retryWorkspace();
    if(refreshed.error||!previous||!refreshed.data||refreshed.data.userId!==previous.userId||refreshed.data.tenantId!==previous.tenantId||!!refreshed.data.collector!==!!previous.collector)return;
   }
   await Promise.all([source.refetch(),summary.refetch()]);
  }finally{setRetrying(false);}
 };
 const rows=useMemo(()=>sortCabinet(filterCabinet(coins,{...filters,query:params.get('q')||''}).filter(coin=>params.get('currency')!=='missing'||coin.estimate!==undefined&&!/^[A-Z]{3}$/.test(coin.estimateCurrency)),sort),[coins,filters,params,sort]);
 const update=(key:string,value:string)=>{const next=new URLSearchParams(params);if(value)next.set(key,value);else next.delete(key);setParams(next,{replace:true});};
 const clear=()=>setParams({},{replace:true});
 return <div className="space-y-3">
  <div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-semibold">My collection</h1><div className="flex gap-1"><Link className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border text-primary" to="/transfer" aria-label="Collection transfer"><FileSpreadsheet size={19}/></Link><button className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border disabled:opacity-50 hover:bg-secondary" aria-label="Refresh collection" disabled={retrying||source.isFetching||!online} onClick={retry}><RefreshCw size={17}/></button></div></div>
  <div className="flex flex-wrap gap-2"><Link to="/app/identify" className="primary-button"><Camera size={18}/>Add coin</Link>{a.scope&&sellerAllowed(a.scope)&&<a className="secondary-button" href={sellerHref('/studio/coins')}>Scan &amp; build listing</a>}<Link className="secondary-button" to="/app/listings">Listings</Link></div>
  {!online&&<p role="status" className="text-sm text-muted-foreground">Offline · showing cached records where available. Reconnect to refresh or make changes.</p>}
  {pending?<p role="status" className="py-5 text-muted-foreground">{online?'Loading collection…':'Reconnect to load your collection.'}</p>:a.workspaceError||!a.scope?<section className="panel p-4" role="alert"><p>Coin workspace unavailable. Retry to verify your account and collection access.</p><button className="secondary-button mt-2" disabled={retrying||a.workspaceLoading||!online} onClick={retry}>Retry workspace</button></section>:source.isError&&!coins.length?<section className="panel p-4" role="alert"><p>Could not load collection.</p><p className="mt-2 text-sm text-muted-foreground">{collectionReadDiagnostic(source.error)}</p><button className="secondary-button mt-2" disabled={retrying||source.isFetching||!online} onClick={retry}>{retrying?'Verifying access…':'Retry'}</button></section>:<CabinetStatistics coins={coins} summary={summary.data} partial={!!partial} onFilter={update}/>}
  {partial&&<p className="text-sm text-muted-foreground" role="status">{coins.length} records loaded · {fullSearch&&online&&!paged.isFetchNextPageError?'Checking remaining collection records…':'Search and filters currently cover loaded records only.'} {summary.data?'Value and coin count cover the whole collection.':'Totals shown cover loaded records.'}</p>}
  {summary.isError&&<p className="text-sm text-muted-foreground" role="status">{summary.data?'Could not refresh totals; showing last recorded totals.':'Full collection totals unavailable; showing loaded records.'}</p>}
  {!!a.scope&&!a.workspaceError&&source.isError&&coins.length>0&&!paged.isFetchNextPageError&&<p className="text-muted-foreground" role="alert">Could not refresh collection. Showing previously loaded records. {collectionReadDiagnostic(source.error)} Use Refresh to retry.</p>}
  {!!a.scope&&!a.workspaceError&&paged.isFetchNextPageError&&<p className="text-muted-foreground" role="alert">The next page could not load. Your loaded records are retained. Retry below.</p>}
  <div className="flex flex-wrap items-center justify-between gap-2"><label className="sr-only" htmlFor="collection-query">Search collection</label><input id="collection-query" className="min-h-11 min-w-[120px] flex-1 rounded-md border border-border bg-background px-3 text-base" placeholder="Search coins" value={params.get('q')||''} onChange={e=>update('q',e.target.value)}/><label className="sr-only" htmlFor="collection-sort">Sort</label><select id="collection-sort" className="min-h-11 max-w-[142px] rounded-md border border-border bg-background px-2 text-base" value={sort} onChange={e=>update('sort',e.target.value)}><option value="recent">Newest</option><option value="oldest">Oldest</option><option value="name">Name A–Z</option></select><div className="flex rounded-md border border-border"><button className={`flex h-11 w-11 items-center justify-center rounded-l-md hover:bg-secondary ${view==='list'?'bg-primary/15 text-primary':''}`} aria-label="Compact list" aria-pressed={view==='list'} onClick={()=>update('view','list')}><List size={19}/></button><button className={`flex h-11 w-11 items-center justify-center rounded-r-md hover:bg-secondary ${view==='grid'?'bg-primary/15 text-primary':''}`} aria-label="Photographic grid" aria-pressed={view==='grid'} onClick={()=>update('view','grid')}><Grid2X2 size={19}/></button></div></div>
  {params.get('currency')==='missing'&&<div className="flex items-center justify-between gap-3 rounded-md border border-border p-3"><p className="text-sm">Coins with an estimate but no recorded currency. Open individually or confirm a currency for loaded records.</p><button className="secondary-button" onClick={()=>update('currency','')}>Clear</button></div>}
  {missingCurrency.length>0&&a.scope&&!a.workspaceError&&<details className="rounded-md border border-border p-3" open={params.get('currency')==='missing'||undefined}><summary className="cursor-pointer text-sm font-medium">{missingCurrency.length} loaded estimates need a currency</summary><div className="mt-2 space-y-2"><p className="text-xs text-muted-foreground">Confirm only if every one of these missing estimates was originally priced in that currency. Existing currencies and amounts are unchanged. {partial?'Only loaded records are included.':''}</p><label className="block text-sm">Currency <input className="field uppercase" value={bulkCurrency} onChange={e=>{setBulkCurrency(e.target.value);setConfirmCurrency(false);}} maxLength={3} disabled={currencyBusy}/></label><label className="flex gap-2 text-sm items-start"><input type="checkbox" checked={confirmCurrency} onChange={e=>setConfirmCurrency(e.target.checked)} disabled={currencyBusy}/>I confirm the original currency of all {missingCurrency.length} loaded missing estimates.</label><button className="secondary-button" disabled={!confirmCurrency||currencyBusy||!online||!/^[A-Z]{3}$/.test(bulkCurrency.trim().toUpperCase())} onClick={()=>void confirmMissingCurrency()}>{currencyBusy?'Saving currencies…':'Save currencies'}</button></div></details>}
  {currencyProgress&&<p role="status" className="text-sm">{currencyProgress}</p>}
  <div className="flex flex-wrap gap-2">{(['classification','metalGroup','origin'] as const).filter(key=>filters[key]).map(key=><button key={key} className="rounded-full border border-border px-3 py-1 text-xs" onClick={()=>update(key,'')}>{filters[key]} ×</button>)}</div>
  <CabinetFilters filters={filters} onChange={update} onReset={clear}/>
  {collector&&a.scope?.collector&&a.scope.collector.used>=a.scope.collector.limit&&<p role="status" className="text-sm text-muted-foreground">Your free collection is full ({a.scope.collector.used} / {a.scope.collector.limit}). You can still review, edit and remove existing coins.</p>}
  {a.scope&&!a.workspaceError&&(source.isSuccess||coins.length>0)&&<>{rows.length!==coins.length&&<div className="rounded-md border border-border p-3"><p className="text-xs text-muted-foreground">{rows.length} / {coins.length} loaded records · value of selection</p><CollectionValue estimates={cabinetStatistics(rows).estimates}/></div>}{rows.length?<div className={view==='grid'?'grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4':'space-y-2'}>{rows.slice(0,visible).map(coin=><CabinetCoin key={coin.entry.id} coin={coin} compact={view==='list'}/>)}</div>:<section className="panel flex flex-col items-center gap-3 p-6 text-center"><p className="font-semibold">{partial?(fullSearch&&online&&!paged.isFetchNextPageError?'Searching remaining records…':'No matching loaded coins'):coins.length?'No matching coins':'Add your first coin'}</p>{coins.length||params.toString()?<button className="secondary-button" onClick={clear}>Clear filters</button>:<Link className="primary-button" to="/app/identify"><Camera size={18}/>Identify</Link>}</section>}{rows.length>visible&&<button className="secondary-button w-full" onClick={()=>setVisible(v=>v+40)}>Show more ({Math.min(visible,rows.length)} of {rows.length})</button>}</>}
  {!!a.scope&&!a.workspaceError&&(paged.hasNextPage||paged.isFetchNextPageError)&&<button className="secondary-button min-h-11 w-full" disabled={paged.isFetching||!online} onClick={()=>void paged.fetchNextPage({cancelRefetch:false})}>{paged.isFetchingNextPage?'Loading next page…':paged.isFetchNextPageError?'Retry next page':'Load next 40 records'}</button>}
 </div>;
}
