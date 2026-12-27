import { useEffect,useId } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle,Scale } from 'lucide-react';
import { coinMeasurementsSchema } from '@/lib/validations';
import { normaliseCoinMeasurement,type CoinMeasurementInput } from '@/lib/coinMeasurements';
import CoinDisclosure from '@/components/features/CoinDisclosure';
interface CoinMeasurementsProps {weight?:string;diameter?:string;pending?:boolean;disabled?:boolean;onRefine:(values:CoinMeasurementInput)=>Promise<void>}
export default function CoinMeasurements({weight='',diameter='',pending=false,disabled=false,onRefine}:CoinMeasurementsProps){
 const id=useId(),form=useForm<CoinMeasurementInput>({resolver:zodResolver(coinMeasurementsSchema),defaultValues:{weight,diameter,notes:''}}),{reset}=form;
 useEffect(()=>{reset({weight,diameter,notes:''});},[weight,diameter,reset]);
 const locked=pending||disabled||form.formState.isSubmitting;
 const hint=[weight&&weight+' g',diameter&&diameter+' mm'].filter(Boolean).join(' · ')||'Add weight and diameter';
 return <CoinDisclosure title="Improve identification" hint={hint} defaultOpen icon={<Scale size={18} aria-hidden="true"/>}>
  <form className="np-measurements" onSubmit={form.handleSubmit(values=>{if(!values.weight&&!values.diameter&&!values.notes){form.setError('weight',{type:'manual',message:'Add a weight, diameter or another clue.'});return;}return onRefine({...values,weight:normaliseCoinMeasurement(values.weight),diameter:normaliseCoinMeasurement(values.diameter)});})}>
   <p id={id+'-help'}>Add the actual weight and widest diameter to help distinguish similar coins.</p>
   <fieldset disabled={locked} aria-describedby={id+'-help'}>
    <div className="np-measurement-fields">
     {(['weight','diameter'] as const).map(key=><div key={key}>
      <label htmlFor={id+'-'+key}>{key==='weight'?'Weight (g)':'Diameter (mm)'}</label>
      <input id={id+'-'+key} className="field" type="text" inputMode="decimal" autoComplete="off" placeholder={key==='weight'?'e.g. 4.25':'e.g. 22.5'} aria-invalid={!!form.formState.errors[key]} aria-describedby={form.formState.errors[key]?id+'-'+key+'-error':undefined} {...form.register(key)}/>
      {form.formState.errors[key]&&<p id={id+'-'+key+'-error'} className="np-form-error" role="alert"><AlertCircle size={16} aria-hidden="true"/>{form.formState.errors[key]?.message}</p>}
     </div>)}
    </div>
    <details className="np-measurement-notes"><summary>Add other clues (optional)</summary><label htmlFor={id+'-notes'}>Visible writing or a possible match</label><textarea id={id+'-notes'} className="field" rows={3} maxLength={600} placeholder="Describe only what you can see, or suggest a type to compare." aria-invalid={!!form.formState.errors.notes} {...form.register('notes')}/>{form.formState.errors.notes&&<p className="np-form-error" role="alert"><AlertCircle size={16}/>{form.formState.errors.notes.message}</p>}</details>
    <p className="np-measurement-note">Leave blank if unknown. Uses one identification request; keeps both photos. A more precise match is not guaranteed.</p>
    <button className="np-secondary" type="submit" disabled={locked}>{pending?'Refining identification…':'Refine identification'}</button>
   </fieldset>
  </form>
 </CoinDisclosure>;
}
