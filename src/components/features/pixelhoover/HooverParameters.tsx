import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { HooverOptions } from '@/lib/pixelhoover/types';
const schema=z.object({mode:z.enum(['contour','protected','hsv']).optional(),rimCleanup:z.boolean().optional(),saturation:z.coerce.number().min(0).max(100),brightness:z.coerce.number().min(0).max(100),brush:z.coerce.number().refine(value=>[1,2,4,8].includes(value),'Choose 1, 2, 4 or 8 pixels')});
interface Props { options:HooverOptions; disabled:boolean; onApply:(options:HooverOptions)=>void }
export default function HooverParameters({options,disabled,onApply}:Props){
 const {register,handleSubmit,reset,watch,formState:{errors,isDirty}}=useForm<HooverOptions>({defaultValues:options,resolver:zodResolver(schema)});useEffect(()=>reset(options),[options,reset]);
 const method=watch('mode'),contour=method!=='hsv';
 return <section className="ph-card"><h2>Detection and brush rules</h2><form onSubmit={handleSubmit(value=>{onApply(value);toast.info('Detection rules applied. Start a fresh run.');})}>
 <label htmlFor="ph-method">Detection method<select id="ph-method" disabled={disabled} {...register('mode')}><option value="contour">Irregular contour · LAB + Otsu</option><option value="protected">Protected perimeter · LAB + Sobel + adaptive rim</option><option value="hsv">Original HSV background experiment</option></select></label>
 {method==='protected'&&<label className="ph-check"><input type="checkbox" disabled={disabled} {...register('rimCleanup')}/> Remove hairs and refine rim (adaptive)</label>}
 <label htmlFor="ph-saturation">Minimum background saturation (%)<input id="ph-saturation" type="number" min={0} max={100} step={1} disabled={disabled} readOnly={contour} {...register('saturation')}/>{errors.saturation&&<span className="ph-error" role="alert">Invalid saturation: {errors.saturation.message}</span>}</label>
 <label htmlFor="ph-brightness">Minimum background brightness (%)<input id="ph-brightness" type="number" min={0} max={100} step={1} disabled={disabled} readOnly={contour} {...register('brightness')}/>{errors.brightness&&<span className="ph-error" role="alert">Invalid brightness: {errors.brightness.message}</span>}</label>
 <label htmlFor="ph-brush">Starting brush radius (px)<select id="ph-brush" disabled={disabled} {...register('brush')}><option value={8}>8 → 4 → 2 → 1 pixels</option><option value={4}>4 → 2 → 1 pixels</option><option value={2}>2 → 1 pixels</option><option value={1}>1 pixel precision</option></select>{errors.brush&&<span className="ph-error" role="alert">Invalid brush: {errors.brush.message}</span>}</label>
 <button type="submit" disabled={disabled||!isDirty}>Apply cleaning rules</button></form><p className="ph-caption">{method==='protected'?'LAB and Sobel evidence feed an 11×11 elliptical opening before hole filling. Round contours above 0.82 circularity use a fitted ellipse; irregular flans use 13×13 Gaussian mask smoothing and 2px inward erosion. Widths refer to analysis pixels. Retained photographic pixels stay unchanged; inspect genuine projections against the original. Disable adaptive cleanup only to compare the older gap-bridging method.':contour?'Contour mode samples the cropped photo’s outer 10 px border in LAB; Otsu adapts the threshold automatically. HSV controls apply only to the original comparison mode. The brush clears a separate dust overlay, never coin pixels.':'Original defaults: saturation 38%, brightness 45%. Below either threshold is a collision barrier. Enclosed matching pixels are protected; lower thresholds can expose genuine coin material.'}</p></section>;
}
