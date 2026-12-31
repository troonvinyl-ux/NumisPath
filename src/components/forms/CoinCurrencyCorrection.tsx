import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle } from 'lucide-react';
const schema=z.object({currency:z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/,'Enter a three-letter currency code, for example GBP.')});
type CurrencyForm=z.infer<typeof schema>;
interface CoinCurrencyCorrectionProps {currency:string;pending:boolean;onSave:(currency:string)=>Promise<void>}
export default function CoinCurrencyCorrection({currency,pending,onSave}:CoinCurrencyCorrectionProps){
 const form=useForm<CurrencyForm>({resolver:zodResolver(schema),defaultValues:{currency:currency||'GBP'}});
 return <form className="panel space-y-3 p-4" onSubmit={form.handleSubmit(values=>onSave(values.currency))}>
  <h2 className="text-lg font-semibold">Confirm valuation currency</h2>
  <p className="leading-7 text-muted-foreground">Use the currency recorded with this coin's estimate. This records your correction; it does not convert the amount or independently verify its value.</p>
  <label className="block font-medium" htmlFor="coin-currency">Valuation currency</label>
  <input id="coin-currency" className="field uppercase" autoComplete="off" maxLength={3} list="coin-currencies" placeholder="GBP" aria-invalid={!!form.formState.errors.currency} aria-describedby={form.formState.errors.currency?'coin-currency-error':undefined} disabled={pending} {...form.register('currency')}/>
  <datalist id="coin-currencies">{['GBP','EUR','USD','CAD','AUD','CHF','JPY','INR'].map(code=><option value={code} key={code}/>)}</datalist>
  {form.formState.errors.currency&&<p id="coin-currency-error" role="alert" className="flex items-center gap-2 text-destructive"><AlertCircle size={18}/>{form.formState.errors.currency.message}</p>}
  <button className="primary-button" type="submit" disabled={pending||form.formState.isSubmitting}>{pending?'Saving currency…':'Save currency correction'}</button>
 </form>;
}
