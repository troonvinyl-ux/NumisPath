import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ScanLine, Library, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { useSharedAuth } from '@/contexts/SharedAuthContext';
import { requireSharedClient, readCoinCollection } from '@/lib/sharedSwish';
const amount=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
export default function Overview(){
const auth=useSharedAuth();
const query=useQuery({queryKey:['numispath-coins',auth.user?.id],queryFn:()=>readCoinCollection(requireSharedClient()),enabled:Boolean(auth.connected&&auth.user?.id),retry:false,staleTime:30_000});
const data=query.data?.entries||[];
const totalValue=data.reduce((sum,entry)=>sum+(amount(entry.item.valuation_mid)||0),0),valued=data.filter(entry=>amount(entry.item.valuation_mid)!==null).length;
const count=query.data?.counts.total;
return <><div className="mb-8 flex flex-wrap items-end justify-between gap-6"><div><p className="eyebrow">Your private archive</p><h1 className="page-title mt-3">Collection overview</h1><p className="mt-3 text-muted-foreground">Your existing SWISH coin records, without a second inventory.</p></div><Link to="/app/identify" className="primary-button"><ScanLine size={18}/>Identify a coin</Link></div>
{!auth.user?<section className="panel p-8"><h2 className="font-serif text-3xl">Your collection awaits.</h2><p className="my-5 text-muted-foreground">Sign in with your existing SWISH account to see genuine coin information.</p><Link to="/login" className="primary-button">Log in</Link></section>:
query.error?<div role="alert" className="panel p-6"><AlertTriangle/><p className="mt-3">{query.error.message}</p><button onClick={()=>void query.refetch()} className="secondary-button mt-4">Retry</button></div>:
query.isLoading?<p role="status">Verifying shared coin inventory…</p>:<>
<div className="my-8 grid grid-cols-2 border-y border-border py-7 lg:grid-cols-4">{[
['Coins in collection',count??'—'],['Recorded estimates',valued],['Estimated value of priced coins',valued?'£'+totalValue.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}):'—'],['Active listings',query.data?.counts.live??'—']
].map(([label,value])=><div key={String(label)} className="border-r border-border px-6 py-3 first:pl-0"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-3 font-serif text-4xl">{value}</p></div>)}</div>
<p className="mb-7 text-xs text-muted-foreground">Recorded estimate totals exclude missing values and are not verified sale prices or a market appraisal.</p>
<section><div className="flex justify-between"><h2 className="font-serif text-2xl">Recent coin records</h2><Link to="/app/collection" className="flex items-center gap-2 text-sm text-primary">View collection<ArrowUpRight size={16}/></Link></div>
{data.length?<div className="mt-5 grid gap-4 md:grid-cols-2">{data.slice(0,6).map(entry=><div className="panel p-5" key={entry.id}><p className="text-xs text-primary">{entry.tab}</p><h3 className="mt-2 font-serif text-2xl">{String(entry.item.canonical_title||'Unattributed coin')}</h3><p className="mt-2 text-xs text-muted-foreground">{entry.id}</p></div>)}</div>:
<div className="mt-5 flex min-h-48 flex-col items-center justify-center rounded-lg border border-dashed border-border"><Library className="text-primary"/><p className="mt-4 text-muted-foreground">There are no recorded coins in your verified workspace.</p></div>}</section>
</>}</>;
}
