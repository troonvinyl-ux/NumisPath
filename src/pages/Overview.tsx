import { Link } from 'react-router-dom';
import { ArrowRight,Camera,ChevronRight,FileSpreadsheet,Library,Layers,Calculator,UserRound } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAccount } from '@/contexts/AccountContext';
import {sellerAllowed} from '@/lib/sharedSeller';
import {sellerHref} from '@/lib/sellerNavigation';
import { readCollectorPage,readSavedSellerPage } from '@/lib/sharedCoins';
import { useCollectionSummary } from '@/hooks/useCollectionQueries';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import CollectionValue from '@/components/features/collection/CollectionValue';
import { cabinetCoin } from '@/lib/collectionModel';
import CabinetCoin from '@/components/features/collection/CabinetCoin';

const tools=[{to:'/app/collection',label:'Collection',description:'Browse your coins',Icon:Library},{to:'/app/tools',label:'Tools',description:'Coin calculators',Icon:Calculator},{to:'/transfer',label:'Transfer',description:'Preview Numista exports',Icon:FileSpreadsheet},{to:'/app/settings',label:'Account',description:'Your membership',Icon:UserRound}];
export default function Overview(){
 const a=useAccount(),scope=a.scope,collector=!!scope?.collector,online=useOnlineStatus();
 const home=useCollectionSummary(scope);
 const recentQuery=useQuery({queryKey:['shared-coins',a.session?.user.id,scope?.tenantId,'recent'],enabled:!!scope,queryFn:()=>collector?readCollectorPage(scope!,0,2):readSavedSellerPage(scope!,0,2),retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,refetchOnReconnect:true});
 const recent=(recentQuery.data||[]).map(cabinetCoin),count=home.data?.count,estimates=home.data?.estimates;
 const pending=a.workspaceLoading||!!scope&&(home.isPending||recentQuery.isPending),failed=a.workspaceError||!!scope&&(home.isError||recentQuery.isError);
 const retry=()=>{if(!scope||a.workspaceError)void a.retryWorkspace();else{void home.refetch();void recentQuery.refetch();}};
 const refreshing=a.workspaceLoading||home.isFetching||recentQuery.isFetching,hasTotals=count!==undefined;
 return <div className="np-home">
  <section className="np-home-actions" aria-label="Capture coins">
   <Link to="/app/identify" className="np-quick-action"><span className="np-quick-icon"><Camera size={23}/></span><span><strong>Identify a coin</strong><small>Scan both sides and add to your collection</small></span><ArrowRight size={19}/></Link>
   {scope&&sellerAllowed(scope)&&<a href={sellerHref('/studio/coins')} className="np-quick-action secondary"><span className="np-quick-icon"><Camera size={22}/></span><span><strong>Scan &amp; build listing</strong><small>Same Swish Flip listing builder</small></span><ArrowRight size={19}/></a>}
   <Link to="/app/identify/batch" className="np-quick-action secondary"><span className="np-quick-icon"><Layers size={22}/></span><span><strong>Batch capture</strong><small>Upload several coins together</small></span><ArrowRight size={19}/></Link>
  </section>
  <section className="np-hero"><img src="/coin-workspace.webp" alt="" width="960" height="400" decoding="async"/><div className="np-hero-copy"><h1>Your coin cabinet</h1><p>Identify · Understand · Collect</p></div></section>
  <section className="np-home-metrics" aria-label="Collection summary" aria-busy={pending}>
   <div><strong>{count===undefined?'—':count.toLocaleString('en-GB')}</strong><span>Coins collected{collector&&scope?.collector?' / '+scope.collector.limit:''}</span></div>
   <div><CollectionValue estimates={estimates||{}} large loading={!hasTotals}/><span>Estimated value</span></div>
  </section>
  {collector&&scope?.collector&&scope.collector.used>=scope.collector.limit&&<p className="np-home-notice" role="status">Free collection capacity reached. You can still manage your recorded coins.</p>}
  {!online&&<p className="np-home-notice" role="status">Offline · showing cached data where available. Reconnect to refresh.</p>}
  {pending&&online&&<p className="np-home-notice" role="status">Updating collection totals…</p>}
  {failed&&<div className="np-home-notice" role="alert">{hasTotals?'Could not refresh collection. Showing last loaded totals.':'Collection totals unavailable.'} <button className="min-h-11 px-2 text-primary underline disabled:opacity-50" disabled={refreshing||!online} onClick={retry}>Retry</button></div>}
  <section aria-label="Collector tools"><div className="np-home-tools">{tools.map(({to,label,description,Icon})=><Link key={to} to={to} className="np-tool"><span className="np-tool-icon"><Icon size={19}/></span><span className="min-w-0"><strong>{label}</strong><small>{description}</small></span><ChevronRight size={17}/></Link>)}</div></section>
  <section><div className="np-home-section-heading"><h2>Recent coins</h2><Link to="/app/collection">View collection <ChevronRight size={16}/></Link></div>
   <div className="np-home-recent">{recent.map(coin=><CabinetCoin key={coin.entry.id} coin={coin} compact/>)}</div>
   {recentQuery.isPending&&online&&<p className="np-home-notice" role="status">Loading recent coins…</p>}
   {recentQuery.isError&&<p className="np-home-notice" role="alert">Could not refresh recent coins. <button className="secondary-button" disabled={recentQuery.isFetching||!online} onClick={()=>void recentQuery.refetch()}>Retry photos</button></p>}
   {home.isSuccess&&home.data.count===0&&<p className="np-home-notice">Your collection is ready for its first coin.</p>}
  </section>
 </div>;
}
