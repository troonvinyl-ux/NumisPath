import { Link } from 'react-router-dom';
import { Camera,ChevronRight } from 'lucide-react';
import { preferredCoinThumbnail } from '@/lib/coinPhotoStudio';
import { coinAmount } from '@/lib/collectionPresentation';
import type { CabinetCoin as Coin } from '@/lib/collectionModel';
interface CabinetCoinProps {coin:Coin;compact:boolean}
export default function CabinetCoin({coin:c,compact}:CabinetCoinProps){
 const originals=Array.isArray(c.entry.item.media)?c.entry.item.media.filter((v):v is string=>typeof v==='string'&&v.startsWith('https://')).slice(0,2):[];
 const images=originals.flatMap(original=>{const prepared=preferredCoinThumbnail({...c.entry.item,media:[original]});return prepared&&prepared!==original&&/\.png(?:$|\?)/i.test(prepared)?[prepared]:[];});
 const estimate=c.estimate===undefined?null:coinAmount(c.estimate,c.estimateCurrency);
 const details=[c.grade,c.quantity>1?'×'+c.quantity:'',c.entry.tab==='sold'?'Sold':c.entry.tab==='archived'?'Archived':''].filter(Boolean).join(' · ');
 return <article className="overflow-hidden rounded-lg border border-border bg-secondary/50">
  <Link className={compact?'flex min-h-[78px] items-center gap-3 px-2.5 py-2 hover:bg-secondary':'block p-2.5 hover:bg-secondary'} to={'/app/collection/'+encodeURIComponent(c.entry.id)}>
   <div className={`flex items-center justify-center overflow-hidden rounded-md coin-photo-surface ${compact?'h-[62px] w-[106px] shrink-0 sm:h-20 sm:w-32':'aspect-[2/1] w-full mb-2'}`}>
    {images.length?images.map((img,index)=><img src={img} key={img+'-'+index} alt={c.title+' photograph '+(index+1)} loading="lazy" decoding="async" className={`h-full min-w-0 object-contain ${images.length===2?'w-1/2':'w-full'}`}/>):<Camera className="text-muted-foreground" aria-label="No processed photo yet" size={20}/>}
   </div>
   <div className="min-w-0 flex-1"><h2 className="line-clamp-2 text-[15px] font-semibold leading-snug sm:text-base">{c.title}</h2>
    {(details||estimate||c.historicalEstimate)&&<div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">{details&&<span>{details}</span>}{estimate?<span className="font-semibold text-primary">{estimate.amount}{estimate.qualifier&&<span title={estimate.qualifier} aria-label={estimate.qualifier} className="ml-1 font-normal text-muted-foreground"> · ?</span>}</span>:c.historicalEstimate&&<span>{c.historicalEstimate}</span>}</div>}
    {!details&&!estimate&&!c.historicalEstimate&&(c.numista||c.catalogue)&&<p className="mt-1 truncate text-xs text-muted-foreground">{c.numista||c.catalogue}</p>}
   </div>{compact&&<ChevronRight size={16} className="shrink-0 text-muted-foreground" aria-hidden/>}
  </Link>
 </article>;
}
