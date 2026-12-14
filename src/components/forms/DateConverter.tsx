import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { romanSchema } from '@/lib/validations';
import { toRoman } from '@/lib/calculators';
import { toast } from 'sonner';
export default function DateConverter(){const [result,setResult]=useState('');const {register,handleSubmit,formState:{errors}}=useForm<{value:number}>({resolver:zodResolver(romanSchema)});return <form className="panel p-8" onSubmit={handleSubmit(v=>{setResult(toRoman(v.value));toast.success('Roman numeral date converted.');})}><h2 className="font-serif text-3xl">Roman numeral date converter</h2><p className="mt-3 text-sm leading-7 text-muted-foreground">Convert a year from 1 to 3999 into standard Roman numerals. Historical inscriptions may use different conventions.</p><label className="mt-6 block text-sm">Year in Arabic numerals<input type="number" {...register('value')} className="field" placeholder="e.g. 1901"/></label>{errors.value&&<p role="alert" className="mt-3 text-sm text-destructive">Error: {errors.value.message}</p>}<button className="primary-button mt-6" type="submit">Convert year</button>{result&&<p aria-live="polite" className="mt-6 border-t border-border pt-6 font-serif text-5xl text-primary">{result}</p>}</form>}
