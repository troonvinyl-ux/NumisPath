import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { parseSalesReport } from '@/lib/opportunities/sales';
import type { SalesReport } from '@/types/opportunities';
import { money } from '@/lib/opportunities/finance';
const schema=z.object({csv:z.string().min(50,'Paste the full report including its date-range line.').max(12000000)});
interface Props {onImport:(report:SalesReport)=>void}
export default function OpportunitySalesImport({onImport}:Props){const [preview,setPreview]=useState<SalesReport>(),[error,setError]=useState(''),[busy,setBusy]=useState(false),{register,handleSubmit,setValue,formState:{errors}}=useForm<{csv:string}>({resolver:zodResolver(schema)});
 const inspect=async({csv}:{csv:string})=>{setBusy(true);setError('');setPreview(undefined);await parseSalesReport(csv).then(setPreview).catch(e=>setError(e.message)).finally(()=>setBusy(false));};
 return <div><form className="op-form" onSubmit={handleSubmit(inspect)}><label>Upload eBay Listings Sales Report CSV<input className="field py-2" type="file" accept=".csv,text/csv" onChange={e=>{const file=e.target.files?.[0];if(file){if(file.size>10000000){setError('Use a CSV below 10 MB.');return;}void file.text().then(t=>{setValue('csv',t);setPreview(undefined);});}}}/></label><label>Or paste the complete report<textarea className="field" rows={6} {...register('csv')} onInput={()=>setPreview(undefined)}/><span className="op-error">{errors.csv?.message}</span></label><button className="secondary-button" disabled={busy}>{busy?'Validating…':'Validate report'}</button></form>{error&&<p className="op-error mt-4" role="alert"><AlertCircle size={20}/>{error}</p>}{preview&&<div className="op-status mt-4"><h3>{preview.records.length} listing records validated</h3><p>{preview.from} to {preview.to} · {preview.records.filter(r=>r.coin).length} numismatic candidates</p><p>Revenue excluding postage: {money(preview.records.reduce((n,r)=>n+r.excludingPostage,0))}</p><p>Reported selling costs: {money(preview.records.reduce((n,r)=>n+r.costs,0))}</p><p>Reported net sales: {money(preview.records.reduce((n,r)=>n+r.net,0))}</p><p>Account subscription fees: {money(preview.accountFees)} · kept separately</p><p className="op-muted">Aggregated reporting periods, not individual transactions. Non-coins and zero-revenue records are retained but excluded from positive coin comparisons. Listing titles are not verified attributions.</p><button className="primary-button mt-4" onClick={()=>{onImport(preview);toast.success('Report added to buying intelligence. Save the workspace to persist it.');setPreview(undefined);}}>Import validated report</button></div>}</div>;
}
