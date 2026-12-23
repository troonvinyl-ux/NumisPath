import { cabinetStatistics,type CabinetCoin } from '@/lib/collectionModel';
import { coinAmount } from '@/lib/collectionPresentation';
import type { CollectionSummary } from '@/lib/collectionCache';
import CollectionValue from '@/components/features/collection/CollectionValue';
import { ChevronDown } from 'lucide-react';
interface CabinetStatisticsProps {coins:CabinetCoin[];held?:boolean;summary?:CollectionSummary}
export default function CabinetStatistics({coins,held=false,summary}:CabinetStatisticsProps){
 const s=cabinetStatistics(coins),count=summary?.count??s.physical,partial=count!==s.physical;
 return <section aria-label="Collection statistics" className="rounded-xl border border-border bg-secondary px-4 py-3.5 sm:p-5">
  <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr] sm:items-center">
   <div><p className="mb-1 text-sm font-medium text-muted-foreground">Estimated value</p><CollectionValue estimates={summary?.estimates??s.estimates} large/></div>
   <div className="grid grid-cols-2 gap-3 border-t border-border pt-2.5 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0"><div><p className="text-2xl font-semibold tabular-nums leading-tight">{count.toLocaleString('en-GB')}</p><p className="text-sm text-muted-foreground">{held?'Coins held':'Coins'}</p></div><div><p className="text-2xl font-semibold tabular-nums leading-tight">{s.distinctTypes.toLocaleString('en-GB')}</p><p className="text-sm text-muted-foreground">{partial?'Types loaded':'Types'}</p></div></div>
  </div>
  <details className="mt-2 border-t border-border pt-1"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm text-muted-foreground">Collection details <ChevronDown size={15}/></summary><div className="grid grid-cols-2 gap-3 pt-2"><div><p className="text-sm text-muted-foreground">Purchase cost</p>{Object.entries(s.costs).map(([currency,value])=>{const amount=coinAmount(value,currency);return <p key={currency} className="text-lg font-semibold">{amount.qualifier?'Currency needed':amount.amount}</p>;})}{!Object.keys(s.costs).length&&<p>—</p>}</div><div><p className="text-sm text-muted-foreground">Photos</p><p className="text-lg font-semibold tabular-nums">{s.photographed} / {s.records}</p><progress className="h-1.5 w-full" max={s.records||1} value={s.photographed} aria-label="Collection photography completion"/></div></div><p className="mt-2 text-xs text-muted-foreground">{partial?'Details cover '+s.records+' loaded records · ':''}Recorded estimates · no currency conversion</p></details>
 </section>;
}
