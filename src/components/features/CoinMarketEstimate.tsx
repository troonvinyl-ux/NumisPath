import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import type { buildCoinProfile } from '@/lib/coinProfile';
import { asResultRecord,resultLines,resultText,marketSummary } from '@/lib/coinResultPresentation';
import CoinProfileRows from '@/components/features/CoinProfileRows';
interface CoinMarketEstimateProps {profile:ReturnType<typeof buildCoinProfile>;action?:ReactNode;message?:ReactNode}
export default function CoinMarketEstimate({profile:p,action,message}:CoinMarketEstimateProps){
 const m=p.market,manual=p.manual!==undefined?marketSummary({valuation:{valuationMid:p.manual,currency:p.manualCurrency}}).display:'';
 const needsCurrency=!manual&&!m.display&&(p.manual!==undefined||m.mid!==undefined||m.low!==undefined||m.high!==undefined)&&!/^[A-Z]{3}$/.test(p.manual!==undefined?p.manualCurrency:m.currency);
 const edited=Object.keys(p.corrections).some(key=>!['weight','diameter','currency','valuation'].includes(key));
 const format=(amount:number|undefined)=>amount!==undefined&&m.display?m.format(amount):'';
 const rows=[['Lower estimate',format(m.low)],['Typical estimate',format(m.mid)],['Upper estimate',format(m.high)],['Estimated condition',p.condition],['Updated',p.valuationDate&&!Number.isNaN(Date.parse(p.valuationDate))?new Date(p.valuationDate).toLocaleDateString('en-GB'):'']].filter(row=>row[1]);
 const sales=asResultRecord(p.research.stats).recentSales;
 const comps=Array.isArray(sales)?sales.slice(0,8).map(asResultRecord).filter(comp=>resultText(comp.title)):[];
 const factors=resultLines(asResultRecord(p.research.recommendation).keyFactors).slice(0,10);
 return <section className="np-market" aria-label="Estimated value">
  <details className="np-value np-value-disclosure">
   <summary><span><span className="np-value-label">Estimated value</span><span className="np-price">{manual||m.display||(needsCurrency?'Not confirmed':'Not available yet')}</span><span className="np-value-hint">{manual?'Your estimate · view details':m.display||needsCurrency?'View estimate details':'View options'}</span></span><ChevronDown size={22} className="np-chevron" aria-hidden="true"/></summary>
   <div className="np-estimate-content">
    {manual&&<p>Your recorded estimate · not independently verified.</p>}
    {m.display&&<p>{m.evidence}</p>}
    {m.display&&p.corrections.currency&&<p>Currency supplied by you · no conversion applied.</p>}
    {needsCurrency&&<p>The amount is hidden until its recorded currency is confirmed. You can request a fresh estimate.</p>}
    {!manual&&!m.display&&!needsCurrency&&<p>No usable estimate yet. Save the coin now and research its value later.</p>}
    {rows.length>0&&<><h3>{manual?'Earlier market research':'Estimate breakdown'}</h3><CoinProfileRows rows={rows}/></>}
    {m.display&&edited&&<p>Research relates to the earlier identification; review it after corrections.</p>}
    {m.warnings.map(warning=><p key={warning}>{warning}</p>)}
    {(factors.length>0||comps.length>0)&&<details className="np-market-research"><summary>Supporting research <ChevronDown size={16} aria-hidden="true"/></summary>{factors.map(line=><p key={line}>{line}</p>)}{comps.map((comp,index)=>{
     const price=typeof comp.price==='number'&&typeof comp.currency==='string'&&/^[A-Z]{3}$/.test(comp.currency)?comp.currency+' '+comp.price.toFixed(2):'';
     const link=typeof comp.url==='string'&&comp.url.startsWith('https://')?comp.url:'';
     return <p key={index}>{link?<a href={link} target="_blank" rel="noopener noreferrer">{resultText(comp.title)}</a>:resultText(comp.title)} · {resultText(comp.sellSummary,comp.listingType)||'Evidence type unconfirmed'} {price}</p>;
    })}</details>}
    {(manual||m.display)&&action}
   </div>
  </details>
  {!manual&&!m.display&&action}
  {message&&<div className="np-market-message" role="status">{message}</div>}
 </section>;
}
