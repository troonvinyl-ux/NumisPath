import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { DEFAULT_TIGHTENING } from '@/lib/tracepath/types';
import type { TighteningOptions } from '@/lib/tracepath/types';
import { downloadBlob } from '@/lib/numisedgeExport';
const schema=z.object({passes:z.coerce.number().int().min(4).max(12),searchBand:z.coerce.number().min(1).max(12),minimumSignal:z.coerce.number().min(1).max(8),minimumSupport:z.coerce.number().min(.8).max(1),maximumUnresolvedLength:z.coerce.number().min(0).max(12),stability:z.coerce.number().min(0).max(1)});
interface Props { options:TighteningOptions; onChange:(options:TighteningOptions)=>void; disabled:boolean }
const fields:{key:keyof TighteningOptions;label:string;min:number;max:number;step:number}[]=[{key:'passes',label:'Maximum passes',min:4,max:12,step:1},{key:'searchBand',label:'First local search band (px)',min:1,max:12,step:.5},{key:'minimumSignal',label:'Local signal / noise requirement',min:1,max:8,step:.1},{key:'minimumSupport',label:'Required measured perimeter fraction',min:.8,max:1,step:.01},{key:'maximumUnresolvedLength',label:'Longest permitted weak section (px)',min:0,max:12,step:.5},{key:'stability',label:'Stable maximum movement (px)',min:0,max:1,step:.01}];
export default function TracePathParameters({options,onChange,disabled}:Props){
 const {register,handleSubmit,reset,formState:{errors}}=useForm<TighteningOptions>({resolver:zodResolver(schema),defaultValues:options});useEffect(()=>reset(options),[options,reset]);
 return <details className="tp-parameters"><summary>Local investigation and validation parameters</summary><form onSubmit={handleSubmit(onChange)}><div className="tp-parameter-grid">{fields.map(f=><label key={f.key} htmlFor={'tp-'+f.key}>{f.label}<input id={'tp-'+f.key} type="number" min={f.min} max={f.max} step={f.step} disabled={disabled} {...register(f.key)}/>{errors[f.key]&&<span role="alert" className="tp-error">Invalid value: {String(errors[f.key]?.message)}</span>}</label>)}</div><div className="tp-actions"><button disabled={disabled} type="submit">Apply parameters</button><button disabled={disabled} type="button" onClick={()=>onChange({...DEFAULT_TIGHTENING})}>Reset parameters</button><button type="button" onClick={()=>downloadBlob(new Blob([JSON.stringify({version:'tracepath-parameters-v1',options},null,2)],{type:'application/json'}),'tracepath-parameters.json')}>Save parameter JSON</button></div></form><p>Values are in analytical pixels. Reducing evidence requirements does not improve measured accuracy. No geometric smoothing or circular mask is available.</p></details>;
}
