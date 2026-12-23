import { titleAttributes } from '@/lib/opportunities/sales';
import type { OpportunityCoin,SalesReport } from '@/types/opportunities';
const words=(s:string)=>new Set(s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!['coin','coins','rare','authentic','nice','grade','condition'].includes(w)));
export function salesMatches(coin:OpportunityCoin,reports:SalesReport[]){
 const attrs=titleAttributes(coin.title),a=words(coin.title);
 return reports.flatMap(report=>report.records.filter(s=>s.coin&&s.excludingPostage>0&&!s.bundleSize).map(sale=>{
  const b=words(sale.title),overlap=[...a].filter(w=>b.has(w)).length/Math.max(1,Math.max(a.size,b.size));let score=overlap*60;
  const reasons:string[]=[];for(const [key,weight] of [['reference',25],['denomination',15],['ruler',12],['country',8],['date',8],['metal',5]] as const){const x=attrs[key],y=sale.attributes[key];if(x&&y){if(x.toLowerCase()===y.toLowerCase()){score+=weight;reasons.push('Matching '+key);}else if(['reference','date','ruler','country'].includes(key))score-=20;}}
  return {sale,report,score:Math.max(0,Math.min(100,Math.round(score))),reasons,value:sale.excludingPostage/sale.quantity};
 })).filter(m=>m.score>=35).sort((a,b)=>b.score-a.score).slice(0,8);
}
export function applyHistoricalEstimate(coin:OpportunityCoin,reports:SalesReport[]):OpportunityCoin {
 const match=salesMatches(coin,reports)[0];if(!match||match.score<65)throw new Error('No sufficiently relevant achieved-price match; add defensible valuation evidence manually.');
 const confidence=Math.min(1,Math.max(0,coin.confidence)),factor=.5+.35*confidence;
 return {...coin,conservative:Math.round(match.value*factor*100)/100,expected:match.value,potential:match.value,valuationSource:'Your eBay listing '+match.sale.itemId+'; item revenue excluding postage. Conservative haircut '+Math.round((1-factor)*100)+'% is an editable planning assumption.',valuationDate:match.report.from+' to '+match.report.to,matchId:match.sale.itemId,matchScore:match.score};
}
