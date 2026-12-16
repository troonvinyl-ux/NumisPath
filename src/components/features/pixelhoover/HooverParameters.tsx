import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { HooverOptions } from '@/lib/pixelhoover/types';
const schema=z.object({saturation:z.coerce.number().min(0).max(100),brightness:z.coerce.number().min(0).max(100),brush:z.coerce.number().refine(value=>[1,2,4,8].includes(value),'Choose 1, 2, 4 or 8 pixels')});
interface Props { options:HooverOptions; disabled:boolean; onApply:(options:HooverOptions)=>void }
export default function HooverParameters({options,disabled,onApply}:Props){
 const {register,handleSubmit,reset,formState:{errors,isDirty}}=useForm<HooverOptions>({defaultValues:options,resolver:zodResolver(schema)});useEffect(()=>reset(options),[options,reset]);
 return <section className="ph-card"><h2>Pixel Hoover rules</h2><form onSubmit={handleSubmit(value=>{onApply(value);toast.info('HSV rules applied. Start a fresh cleaning run.');})}>
 <label htmlFor="ph-saturation">Minimum background saturation (%)<input id="ph-saturation" type="number" min={0} max={100} step={1} disabled={disabled} {...register('saturation')}/>{errors.saturation&&<span className="ph-error" role="alert">Invalid saturation: {errors.saturation.message}</span>}</label>
 <label htmlFor="ph-brightness">Minimum background brightness (%)<input id="ph-brightness" type="number" min={0} max={100} step={1} disabled={disabled} {...register('brightness')}/>{errors.brightness&&<span className="ph-error" role="alert">Invalid brightness: {errors.brightness.message}</span>}</label>
 <label htmlFor="ph-brush">Starting brush radius (px)<select id="ph-brush" disabled={disabled} {...register('brush')}><option value={8}>8 → 4 → 2 → 1 pixels</option><option value={4}>4 → 2 → 1 pixels</option><option value={2}>2 → 1 pixels</option><option value={1}>1 pixel precision</option></select>{errors.brush&&<span className="ph-error" role="alert">Invalid brush: {errors.brush.message}</span>}</label>
 <button type="submit" disabled={disabled||!isDirty}>Apply cleaning rules</button></form><p className="ph-caption">Original defaults: saturation 38%, brightness 45%. Below either threshold is a collision barrier. Enclosed matching pixels are protected; lower thresholds can expose genuine coin material.</p></section>;
}
