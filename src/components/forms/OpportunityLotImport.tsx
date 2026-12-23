import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { blankOpportunity,auctionUrl } from '@/lib/opportunities/sources';
import type { Opportunity } from '@/types/opportunities';
const schema=z.object({url:z.string().url().refine(s=>s.startsWith('https://'),'Use HTTPS.'),title:z.string().trim().min(3).max(500),house:z.string().trim().min(2).max(200),lotNumber:z.string().max(50),description:z.string().max(20000),auctionAt:z.string().min(1,'Enter the auction start time.'),location:z.string().max(300)});
type Input=z.infer<typeof schema>;
interface Props {onImport:(lot:Opportunity)=>void}
export default function OpportunityLotImport({onImport}:Props){const {register,handleSubmit,reset,formState:{errors}}=useForm<Input>({resolver:zodResolver(schema)});
 const submit=(input:Input)=>{const url=auctionUrl(input.url),date=new Date(input.auctionAt);if(Number.isNaN(date.getTime())){toast.error('Enter a valid auction time.');return;}onImport({...blankOpportunity(url),...input,url,auctionAt:date.toISOString()});reset();toast.success('Lot added from your catalogue information. Upload permitted photographs on its detail page.');};
 return <form className="op-form" onSubmit={handleSubmit(submit)}><p className="op-muted">URL import records your supplied catalogue information. It does not bypass site access controls or fetch a live bid.</p>{(['url','title','house','lotNumber','description','auctionAt','location'] as const).map(name=><label key={name}>{({url:'Original auction lot URL',title:'Lot title',house:'Auction house',lotNumber:'Lot number',description:'Original catalogue description',auctionAt:'Auction start (your local time)',location:'Auction location'})[name]}{name==='description'?<textarea className="field" {...register(name)}/>:<input className="field" type={name==='auctionAt'?'datetime-local':name==='url'?'url':'text'} {...register(name)}/>}<span className="op-error">{errors[name]?.message}</span></label>)}<button className="primary-button" type="submit">Import lot</button></form>;
}
