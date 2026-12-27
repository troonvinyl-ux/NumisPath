import type { Opportunity,EngineConfig } from '@/types/opportunities';
import { resaleTotals,profitability } from '@/lib/opportunities/finance';
export const DEFAULT_CONFIG:EngineConfig={dailyLimit:20,refreshMinutes:360,keywords:'coin collection,collection of coins,mixed coins,job lot,coin cabinet,album,tray,hoard,unsorted,unsearched,unattributed,numismatic,estate,Roman,Greek,Byzantine,hammered,medieval,Celtic,Islamic,Indian,Oriental,Chinese,Ottoman,colonial,world,foreign,silver,pre-decimal,Georgian,Victorian,trade token,merchant token',exclusions:'decimal-only,replica-only,empty storage,banknote-only,novelty-only',weights:[30,25,15,10,10,10]};
export function screenLot(title:string,description:string,config=DEFAULT_CONFIG){
 const text=(title+' '+description).toLowerCase().replace(/pre[ -]decimal/g,'predecimal').replace(/\b(?:coiens|conis|cions)\b/g,'coins'),reasons:string[]=[];
 const mixed=/mixed|ancient|roman|hammered|medieval|predecimal|silver|gold|proof|scarce|variet|token/.test(text);
 if(/(?:empty|without coins|no coins).{0,35}(?:album|cabinet|tray|coin)|(?:album|cabinet|tray).{0,35}(?:empty|without coins|no coins)/.test(text))reasons.push('Empty storage — no coins described');
 if(/(?:replica|copy|novelty|souvenir|gold.plated).{0,30}(?:only|collection exclusively)|(?:only|exclusively).{0,30}(?:replica|copies|novelty)/.test(text))reasons.push('Replica or novelty-only lot');
 if(/banknote/.test(text)&&!/\bcoins?\b/.test(text))reasons.push('Banknote-only lot');
 if(!mixed&&/(?:only|exclusively|ordinary|circulation).{0,50}(?:decimal|50p|£1|£2)|(?:decimal|50p|£1|£2).{0,50}(?:only|exclusively|circulation)/.test(text))reasons.push('Ordinary modern circulation-only collection');
 const keywords=config.keywords.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean),matched=keywords.filter(k=>text.includes(k));
 return {relevant:matched.length>0,matched,reasons,excluded:reasons.join('; ')};
}
export function opportunityScore(lot:Opportunity,config=DEFAULT_CONFIG){
 const totals=resaleTotals(lot),coins=lot.coins.filter(c=>!c.duplicateOf),confidence=coins.length?coins.reduce((n,c)=>n+c.confidence,0)/coins.length:0,history=coins.length?coins.reduce((n,c)=>n+(c.matchScore||0),0)/coins.length:0;
 let profit:ReturnType<typeof profitability>|undefined;try{if(totals.conservative!==undefined&&lot.currentBid!==undefined)profit=profitability(totals.conservative,lot.currentBid,lot.fees);}catch{/* Invalid editable charges produce no profitable score. */}
 const components=[Math.min(100,Math.max(0,profit?.roi||0)),history,confidence*100,0,Math.min(25,coins.filter(c=>c.misattribution&&c.evidence).length*5),lot.fees.verified?75:25];
 const penalties:string[]=[];let penalty=0;if(!lot.fees.verified){penalty+=10;penalties.push('Charges are assumptions');}if(!lot.photos.length){penalty+=15;penalties.push('No photographs');}if(!lot.countHigh){penalty+=10;penalties.push('Coin count unknown');}if(totals.unknown||totals.conservative===undefined){penalty+=15;penalties.push('Incomplete valuation evidence');}if(lot.currentBid===undefined){penalty+=10;penalties.push('Current bid unavailable');}if(coins.some(c=>c.risks.length)){penalty+=15;penalties.push('Condition or authenticity concerns');}
 const weights=config.weights,total=weights.reduce((n,w)=>n+w,0)||100;
 let score=Math.round(Math.max(0,Math.min(100,components.reduce((n,c,i)=>n+c*(weights[i]||0)/total,0)-penalty)));
 if(!profit||confidence<.5||totals.valued===0)score=Math.min(35,score);
 return {score,penalties,confidence,history,components,reasons:['Conservative profitability','Your achieved-sales relevance','Identification confidence','Demand not established','Evidence-led overlooked value','Charges and access'].map((name,i)=>name+': '+Math.round(components[i])+'/100')};
}
