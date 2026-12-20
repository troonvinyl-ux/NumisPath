import { Link } from 'react-router-dom';
import { ArrowRight,Camera,ChevronRight,FileSpreadsheet,Library,Layers,Calculator,UserRound } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useAccount } from '@/contexts/AccountContext';
import { readCoinsForScope,readCollectorHome } from '@/lib/sharedCoins';
import { cabinetCoin,cabinetStatistics } from '@/lib/collectionModel';
import { sortCabinet,coinAmount } from '@/lib/collectionPresentation';
import CabinetCoin from '@/components/features/collection/CabinetCoin';

const tools=[{to:'/app/collection',label:'Collection',description:'Browse your coins',Icon:Library},{to:'/app/tools',label:'Tools',description:'Coin calculators',Icon:Calculator},{to:'/transfer',label:'Transfer',description:'Import and export',Icon:FileSpreadsheet},{to:'/app/settings',label:'Account',description:'Your membership',Icon:UserRound}];
export default function Overview(){
 const a=useAccount(),scope=a.scope,collector=!!scope?.collector;
 const q=useQuery({queryKey:['shared-coins',a.session?.user.id,scope?.tenantId],queryFn:()=>readCoinsForScope(scope!),enabled:!!scope&&!collector,retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,refetchOnReconnect:false});
 const home=useQuery({queryKey:['shared-coins',a.session?.user.id,scope?.tenantId,'summary'],enabled:!!scope&&collector,queryFn:()=>readCollectorHome(scope!),retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,refetchOnReconnect:false});
 const active=useMemo(()=>(q.data||[]).filter(r=>r.tab!=='sold'&&r.tab!=='archived').map(cabinetCoin),[q.data]),stats=useMemo(()=>cabinetStatistics(active),[active]);
 const recent=collector?(home.data?.recent||[]).map(cabinetCoin):sortCabinet(active,'recent').slice(0,2);
 const count=collector?home.data?.count:q.isSuccess?stats.physical:undefined,estimates=collector?home.data?.estimates:stats.estimates;
 const known=Object.entries(estimates||{}).filter(([currency])=>/^[A-Z]{3}$/.test(currency));
 const pending=a.workspaceLoading||!!scope&&(collector?home.isPending:q.isPending),failed=a.workspaceError||!!scope&&(collector?home.isError:q.isError);
 const retry=()=>{if(!scope||a.workspaceError)a.retryWorkspace();else if(collector)void home.refetch();else void q.refetch();};
 const refreshing=a.workspaceLoading||(collector?home.isFetching:q.isFetching),hasTotals=count!==undefined;
 return <div className="np-home">
  <section className="np-home-actions" aria-label="Capture coins">
   <Link to="/app/identify" className="np-quick-action"><span className="np-quick-icon"><Camera size={23}/></span><span><strong>Identify a coin</strong><small>Scan both sides and add to your collection</small></span><ArrowRight size={19}/></Link>
   <Link to="/app/identify/batch" className="np-quick-action secondary"><span className="np-quick-icon"><Layers size={22}/></span><span><strong>Batch capture</strong><small>Upload several coins together</small></span><ArrowRight size={19}/></Link>
  </section>
  <section className="np-hero"><img src="/coin-workspace.webp" alt="" width="960" height="400" decoding="async"/><div className="np-hero-copy"><h1>Your coin cabinet</h1><p>Identify · Understand · Collect</p></div></section>
  <section className="np-home-metrics" aria-label="Collection summary" aria-busy={pending}>
   <div><strong>{count===undefined?'—':count.toLocaleString('en-GB')}</strong><span>Coins collected{collector&&scope?.collector?' / '+scope.collector.limit:''}</span></div>
   <div>{known.length?known.map(([currency,value])=><strong key={currency}>{coinAmount(value,currency).amount}</strong>):<strong>—</strong>}<span>Estimated collection value</span>{Object.keys(estimates||{}).length>known.length&&<span>Some estimates have no confirmed currency.</span>}</div>
  </section>
  {pending&&<p className="np-home-notice" role="status">Updating collection totals…</p>}
  {failed&&<div className="np-home-notice" role="alert">{hasTotals?'Could not refresh collection. Showing last loaded totals.':'Collection totals unavailable.'} <button className="min-h-11 px-2 text-primary underline disabled:opacity-50" disabled={refreshing} onClick={retry}>Retry</button></div>}
  <section aria-label="Collector tools"><div className="np-home-tools">{tools.map(({to,label,description,Icon})=><Link key={to} to={to} className="np-tool"><span className="np-tool-icon"><Icon size={19}/></span><span className="min-w-0"><strong>{label}</strong><small>{description}</small></span><ChevronRight size={17}/></Link>)}</div></section>
  <section><div className="np-home-section-heading"><h2>Recent coins</h2><Link to="/app/collection">View collection <ChevronRight size={16}/></Link></div>
   <div className="np-home-recent">{recent.map(coin=><CabinetCoin key={coin.entry.id} coin={coin} compact/>)}</div>
   {((collector&&home.isSuccess&&home.data.count===0)||(!collector&&q.isSuccess&&q.data.length===0))&&<p className="np-home-notice">Your collection is ready for its first coin.</p>}
   {!collector&&q.isSuccess&&q.data.length>0&&!active.length&&<p className="np-home-notice">No active coins. <Link className="text-primary" to="/app/collection">View all records</Link>.</p>}
  </section>
 </div>;
}
