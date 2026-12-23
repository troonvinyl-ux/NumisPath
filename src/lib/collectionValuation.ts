import { profileValuation } from '@/lib/coinProfile';
export interface RecordedEstimate { value?:number; currency:string }
type Row=Record<string,unknown>;
const obj=(v:unknown):Row=>v&&typeof v==='object'&&!Array.isArray(v)?v as Row:{};
const amount=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:undefined;
const code=(v:unknown)=>typeof v==='string'&&/^[A-Z]{3}$/.test(v.trim().toUpperCase())?v.trim().toUpperCase():'';
export const coinQuantity=(item:Row)=>typeof item.quantity==='number'&&Number.isSafeInteger(item.quantity)&&item.quantity>0?item.quantity:1;
/** Saved evidence only: no locale, issuer or account-currency inference. */
export function recordedCoinEstimate(item:Row):RecordedEstimate {
 const attrs=obj(item.attributes),profile=obj(attrs._numispath_profile),fields=obj(obj(profile.corrections).fields);
 const manual=typeof fields.valuation==='string'&&fields.valuation.trim()?Number(fields.valuation):undefined;
 if(manual!==undefined&&Number.isFinite(manual)&&manual>0)return {value:manual,currency:code(fields.currency)};
 const raw=Object.keys(obj(profile.valuation)).length?obj(profile.valuation):obj(attrs.valuation);
 const stored=profileValuation(raw),nested=obj(stored?.valuation),v=Object.keys(nested).length?nested:stored||{};
 const supported=stored?.success!==false&&stored?.data_unavailable!==true&&v.data_unavailable!==true&&v.primaryEvidenceSource!=='none'&&v.valuationConfidence!=='insufficient_data';
 if(!supported)return {currency:''};
 const mid=amount(v.valuationMid??v.mid??v.median??v.fairMarketValue??v.estimated_value);
 const value=mid??amount(item.valuation_mid);
 // Only matching saved range evidence can recover a missing currency.
 const evidence=profileValuation({valuation:{valuationLow:item.valuation_low,valuationMid:value,valuationHigh:item.valuation_high},recommendation:attrs.recommendation});
 const matchesItem=mid===undefined||mid===amount(item.valuation_mid);
 const currency=code(fields.currency)||code(v.currency)||code(stored?.currency)||(matchesItem?code(item.valuation_currency)||code(attrs.valuation_currency)||code(evidence?.currency):'');
 return {value,currency};
}
