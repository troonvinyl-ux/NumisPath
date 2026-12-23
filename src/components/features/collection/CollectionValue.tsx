import { Link } from 'react-router-dom';
import { coinAmount } from '@/lib/collectionPresentation';
interface CollectionValueProps {estimates:Record<string,number>;large?:boolean;loading?:boolean}
export default function CollectionValue({estimates,large=false,loading=false}:CollectionValueProps){
 const entries=Object.entries(estimates),known=entries.filter(([currency])=>/^[A-Z]{3}$/.test(currency));
 const missing=entries.length>known.length;
 return <div className="space-y-1">
  {known.map(([currency,value])=><p key={currency} className={large?'break-words text-3xl font-semibold leading-tight tabular-nums text-primary':'break-words text-lg font-semibold tabular-nums text-primary'}>{coinAmount(value,currency).amount}</p>)}
  {!known.length&&<p className={large?'text-2xl font-semibold text-primary':'font-semibold text-primary'}>{loading?'—':missing?'Currency needed':'No recorded estimates'}</p>}
  {missing&&<Link className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4 hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" to="/app/collection?currency=missing">Review coins with missing currency</Link>}
 </div>;
}
