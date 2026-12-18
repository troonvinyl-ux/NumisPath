import { Link } from 'react-router-dom';
import { Camera,ChevronRight,FileSpreadsheet } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useAccount } from '@/contexts/AccountContext';
import { readCoins,readCollectorHome } from '@/lib/sharedCoins';
import { cabinetCoin } from '@/lib/collectionModel';
import { collectionOrigins,sortCabinet,coinAmount } from '@/lib/collectionPresentation';
import CabinetStatistics from '@/components/features/collection/CabinetStatistics';
import CabinetCoin from '@/components/features/collection/CabinetCoin';
export default function Overview(){
 const a=useAccount(),q=useQuery({queryKey:['shared-coins',a.session?.user.id,a.scope?.tenantId],queryFn:readCoins,enabled:!a.scope?.collector,retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,refetchOnReconnect:false}),active=useMemo(()=>(q.data||[]).filter(r=>r.tab!=='sold'&&r.tab!=='archived').map(cabinetCoin),[q.data]),recent=sortCabinet(active,'recent').slice(0,2),origins=collectionOrigins(active);
 const home=useQuery({queryKey:['shared-coins',a.session?.user.id,a.scope?.tenantId,'summary'],enabled:!!a.scope?.collector,queryFn:()=>readCollectorHome(a.scope!),retry:false,staleTime:300000,gcTime:1800000,refetchOnWindowFocus:false,refetchOnReconnect:false});
 if(a.scope?.collector)return <div className="space-y-4"><h1 className="text-2xl font-semibold">Home</h1><Link to="/app/identify" className="primary-button w-full"><Camera size={23}/>Identify a coin</Link>{home.isPending?<p role="status" className="text-sm text-muted-foreground">Loading totals…</p>:home.isError?<button className="secondary-button" onClick={()=>void home.refetch()}>Retry collection totals</button>:<><section className="panel p-4"><p className="text-xs text-muted-foreground">Estimated value</p>{Object.entries(home.data.estimates).length?Object.entries(home.data.estimates).map(([currency,value])=>{const amount=coinAmount(value,currency);return <p className="text-2xl font-semibold text-primary" key={currency}>{amount.amount} {amount.qualifier&&<span className="text-xs text-muted-foreground">{amount.qualifier}</span>}</p>}):<p className="text-2xl text-primary">—</p>}<p className="mt-2 text-sm">{home.data.count.toLocaleString('en-GB')} coins</p></section><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Recent coins</h2><Link className="text-primary" to="/app/collection">View collection</Link></div>{home.data.recent.map(row=><CabinetCoin key={row.id} coin={cabinetCoin(row)} compact/>)}</>}</div>;
 return <div className="space-y-4">
  <h1 className="text-2xl font-semibold">Home</h1>
  {q.isPending?<p className="py-4 text-sm text-muted-foreground" role="status">Loading collection…</p>:q.isError?<section className="panel p-4" role="alert"><p>Could not load collection.</p><button className="secondary-button mt-2" onClick={()=>void q.refetch()}>Retry</button></section>:<CabinetStatistics coins={active} held/>}
  <Link to="/app/identify" className="flex min-h-[54px] w-full items-center justify-center gap-3 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:opacity-90"><Camera size={23}/>Identify a coin</Link>
  <section><div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">Recent coins</h2><Link className="inline-flex min-h-10 items-center gap-1 text-sm text-primary" to="/app/collection">View all <ChevronRight size={16}/></Link></div>
   <div className="grid gap-2 lg:grid-cols-2">{recent.map(coin=><CabinetCoin key={coin.entry.id} coin={coin} compact/>)}</div>
   {q.isSuccess&&q.data.length===0&&<div className="flex flex-wrap gap-2"><p className="w-full text-sm text-muted-foreground">Add your first coin</p><Link className="secondary-button" to="/transfer"><FileSpreadsheet size={17}/>Import preview</Link></div>}
   {q.isSuccess&&q.data.length>0&&!active.length&&<p className="text-sm text-muted-foreground">No active coins. <Link className="text-primary" to="/app/collection">View all records</Link>.</p>}
  </section>
  {!!origins.length&&<section className="rounded-lg border border-border p-3"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Origins</h2><span className="text-xs text-muted-foreground">{origins.length} recorded</span></div><div className="mt-2 space-y-2">{origins.slice(0,4).map(({country,count})=><div key={country} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3"><span className="truncate text-sm">{country}</span><span className="text-sm font-semibold tabular-nums">{count.toLocaleString('en-GB')}</span><span className="col-span-2 h-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full bg-primary" style={{width:100*count/origins[0].count+'%'}}/></span></div>)}</div></section>}
  <Link className="inline-flex min-h-11 items-center gap-2 text-sm text-primary" to="/transfer"><FileSpreadsheet size={17}/>Collection transfer</Link>
 </div>;
}
