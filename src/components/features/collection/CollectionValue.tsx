import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { coinAmount } from '@/lib/collectionPresentation';
interface CollectionValueProps {estimates:Record<string,number>;large?:boolean;loading?:boolean}
export default function CollectionValue({estimates,large=false,loading=false}:CollectionValueProps){
 const entries=Object.entries(estimates).filter(([,value])=>Number.isFinite(value)&&value>=0);
 const known=entries.filter(([currency])=>/^[A-Z]{3}$/.test(currency)),missing=entries.length>known.length;
 const text=large?'break-words text-3xl font-semibold leading-tight tabular-nums text-primary':'break-words text-lg font-semibold tabular-nums text-primary';
 return <details className="group min-w-0">
  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden" aria-label="Estimated value details">
   <span className="min-w-0 space-y-1">{known.map(([currency,value])=><span key={currency} className={'block '+text}>{coinAmount(value,currency).amount}</span>)}{!known.length&&<span className={'block '+text}>{loading?'—':'Not estimated yet'}</span>}</span>
   <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-primary transition-transform duration-200 group-open:rotate-180"/>
  </summary>
  <div className="mt-2 space-y-2 border-t border-border pt-3 text-base leading-relaxed text-muted-foreground">
   <p>{loading?'Collection estimates are loading.':known.length?'Recorded estimates, not guaranteed sale prices. Each currency is kept separate; no conversion.':'Save a coin and request an estimate to start building your collection value.'}</p>
   {missing&&<><p>{known.length?'Some estimates are excluded because their currency is not confirmed.':'Some coins have estimates without a confirmed currency. Their amounts are hidden until reviewed.'}</p><Link className="inline-flex min-h-11 items-center text-primary underline underline-offset-4 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" to="/app/collection?currency=missing">Review these coins</Link></>}
  </div>
 </details>;
}
