import type { FeeSettings,Opportunity } from '@/types/opportunities';
export const DEFAULT_FEES:FeeSettings={premium:0,premiumVat:20,premiumIncludesVat:true,surcharge:0,surchargeVat:20,surchargeIncludesVat:true,lotVat:0,delivery:0,fixedAuction:0,resalePercent:0,advertisingPercent:0,sellerPostage:0,packaging:0,labour:0,targetMargin:20,targetRoi:25,verified:false,source:'Editable assumptions — charges not verified'};
export const money=(value:number|undefined)=>value===undefined?'Unavailable':new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(value);
const rate=(n:number)=>n/100;
export function validateFees(f:FeeSettings){
 const numbers=Object.entries(f).filter(([,v])=>typeof v==='number');
 if(numbers.some(([,v])=>!Number.isFinite(v as number)||(v as number)<0))throw new Error('Costs and percentages must be finite and non-negative.');
 if(f.resalePercent+f.advertisingPercent>=100||f.targetMargin>=100)throw new Error('Selling rates and target margin must be below 100%.');
}
export function acquisitionFactor(f:FeeSettings){
 validateFees(f);
 const factor=1+rate(f.premium)*(f.premiumIncludesVat?1:1+rate(f.premiumVat))+rate(f.surcharge)*(f.surchargeIncludesVat?1:1+rate(f.surchargeVat))+rate(f.lotVat);
 return Number(factor.toFixed(10));
}
export function profitability(revenue:number,hammer:number,f:FeeSettings){
 if(!Number.isFinite(revenue)||revenue<0||!Number.isFinite(hammer)||hammer<0)throw new Error('Revenue and hammer must be finite and non-negative.');
 const acquisition=hammer*acquisitionFactor(f)+f.delivery+f.fixedAuction;
 const selling=revenue*rate(f.resalePercent+f.advertisingPercent)+f.sellerPostage+f.packaging+f.labour;
 const profit=revenue-selling-acquisition;
 return {revenue,acquisition,selling,profit,roi:acquisition?profit/acquisition*100:undefined,margin:revenue?profit/revenue*100:undefined,breakEven:(acquisition+f.sellerPostage+f.packaging+f.labour)/(1-rate(f.resalePercent+f.advertisingPercent))};
}
export function maximumHammer(revenue:number,f:FeeSettings):number|undefined {
 const base=profitability(revenue,0,f),net=revenue-base.selling;
 const maxCost=Math.min(net-revenue*rate(f.targetMargin),net/(1+rate(f.targetRoi)));
 const hammer=(maxCost-f.delivery-f.fixedAuction)/acquisitionFactor(f);
 return hammer>=0?Math.floor((hammer+1e-9)*100)/100:undefined;
}
export function resaleTotals(lot:Opportunity){
 const unique=lot.coins.filter(c=>!c.duplicateOf),coins=unique.filter(c=>!!c.valuationSource?.trim()&&[c.conservative,c.expected,c.potential].every(v=>v===undefined||Number.isFinite(v)&&v>=0)),has=coins.some(c=>c.conservative!==undefined)||!!lot.residual;
 const sum=(key:'conservative'|'expected'|'potential')=>coins.reduce((n,c)=>n+(c[key]??(key==='potential'?c.expected:undefined)??c.conservative??0)*c.quantity,0);
 const residual=lot.residual&&lot.residual.source.trim()?lot.residual.value*lot.residual.count:0;
 return {conservative:has?sum('conservative')+residual:undefined,expected:has?sum('expected')+residual:undefined,potential:has?sum('potential')+residual:undefined,identified:unique.filter(c=>c.title&&c.confidence>=.5).length,valued:coins.filter(c=>c.conservative!==undefined).length,count:unique.reduce((n,c)=>n+c.quantity,0),unknown:unique.length-coins.filter(c=>c.conservative!==undefined).length};
}
export function recoveryCount(lot:Opportunity,hammer:number){const values=lot.coins.filter(c=>!c.duplicateOf&&c.conservative!==undefined&&c.valuationSource?.trim()).flatMap(c=>Array.from({length:Math.min(c.quantity,500)},()=>c.conservative!)).sort((a,b)=>b-a);const target=hammer*acquisitionFactor(lot.fees)+lot.fees.delivery+lot.fees.fixedAuction+lot.fees.sellerPostage+lot.fees.packaging+lot.fees.labour;let recovered=0;for(let i=0;i<values.length;i++){recovered+=values[i]*(1-rate(lot.fees.resalePercent+lot.fees.advertisingPercent));if(recovered>=target)return i+1;}return undefined;}
