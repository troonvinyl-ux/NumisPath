import { cabinetStatistics,type CabinetCoin } from '@/lib/collectionModel';
import { coinAmount } from '@/lib/collectionPresentation';
import { ChevronDown } from 'lucide-react';
function Money({values,hero=false}:{values:Record<string,number>;hero?:boolean}){
 const amounts=Object.entries(values).map(([currency,value])=>coinAmount(value,currency));
 return amounts.length?<div className="min-w-0 space-y-1">{amounts.map(({amount,qualifier},i)=><div key={i}><p className={hero?'break-words text-[clamp(1.75rem,7vw,2.75rem)] font-semibold leading-tight tabular-nums text-primary':'break-words text-lg font-semibold tabular-nums'}>{amount}</p>{qualifier&&<p className="text-xs leading-tight text-muted-foreground">{qualifier}</p>}</div>)}</div>:<p className={hero?'text-3xl font-semibold text-primary':'text-lg font-semibold'}>—</p>;
}
export default function CabinetStatistics({coins,held=false}:{coins:CabinetCoin[];held?:boolean}){
 const s=cabinetStatistics(coins);
 return <section aria-label="Collection statistics" className="rounded-xl border border-border bg-secondary px-4 py-3.5 sm:p-5">
  <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr] sm:items-center">
   <div><p className="mb-1 text-xs font-medium text-muted-foreground">Estimated value</p><Money values={s.estimates} hero/></div>
   <div className="grid grid-cols-2 gap-3 border-t border-border pt-2.5 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0"><div><p className="text-2xl font-semibold tabular-nums leading-tight">{s.physical.toLocaleString('en-GB')}</p><p className="text-xs text-muted-foreground">{held?'Coins held':'Coins'}</p></div><div><p className="text-2xl font-semibold tabular-nums leading-tight">{s.distinctTypes.toLocaleString('en-GB')}</p><p className="text-xs text-muted-foreground">Types</p></div></div>
  </div>
  <details className="mt-2 border-t border-border pt-1"><summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-xs text-muted-foreground">Collection details <ChevronDown size={15}/></summary><div className="grid grid-cols-2 gap-3 pt-2"><div><p className="text-xs text-muted-foreground">Purchase cost</p><Money values={s.costs}/></div><div><p className="text-xs text-muted-foreground">Photos</p><p className="text-lg font-semibold tabular-nums">{s.photographed} / {s.records}</p><progress className="h-1.5 w-full" max={s.records||1} value={s.photographed} aria-label="Collection photography completion"/></div></div><p className="mt-2 text-xs text-muted-foreground">Recorded estimates · no currency conversion</p></details>
 </section>;
}
