// NumisPath result presentation: no database or network dependencies.
export type ResultRecord=Record<string,unknown>;
export const asResultRecord=(x:unknown):ResultRecord=>x&&typeof x==='object'&&!Array.isArray(x)?x as ResultRecord:{};
export const resultText=(...values:unknown[]):string=>{for(const value of values){if(typeof value==='string'&&value.trim())return value.trim();if(typeof value==='number'&&Number.isFinite(value))return String(value);}return '';};
export const resultLines=(value:unknown):string[]=>Array.isArray(value)?value.flatMap(resultLines):typeof value==='string'&&value.trim()?[value.trim()]:[];
export const resultTitle=(c:ResultRecord)=>resultText(c.title,c.canonicalTitle,c.name,c.denomination)||'Unattributed coin';
export const resultWarnings=(c:ResultRecord,raw?:ResultRecord)=>[...new Set([...resultLines(c.warnings),...resultLines(c.contradictions),...resultLines(c.missingInformation),...resultLines(raw?.warnings)])];
export function marketSummary(raw?:ResultRecord){
 const nested=asResultRecord(raw?.valuation),v=Object.keys(nested).length?nested:raw||{};
 const unavailable=!raw||raw.data_unavailable===true||raw.success===false||v.data_unavailable===true||v.primaryEvidenceSource==='none'||v.valuationConfidence==='insufficient_data';
 const amount=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>0?x:undefined;
 const currency=resultText(v.currency,raw?.currency)||(Object.keys(nested).length?'GBP':'');
 const low=amount(v.valuationLow??v.low),high=amount(v.valuationHigh??v.high),mid=amount(v.valuationMid??v.median??v.fairMarketValue??v.estimated_value);
 let format=(x:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(x);
 let display='';try{if(!unavailable&&currency){if(low!==undefined&&high!==undefined&&low<=high)display=low===high?format(low):format(low)+' – '+format(high);else if(mid!==undefined)display=format(mid);}}catch{/* Unknown currency: do not invent a symbol. */}
 const source=resultText(v.primaryEvidenceSource),verified=(source==='terapeak'||source==='marketplace_insights')&&asResultRecord(raw?.verifiedSoldResearch).available===true&&v.insufficientSoldEvidence!==true;
 const evidence=verified?'Based on reported sold-price evidence':source==='browse_ai_blend'?'Asking prices + AI estimate · not verified sales':source==='ai_estimate_only'?'AI estimate only · not verified sales':'Indicative estimate · evidence not confirmed';
 return {display,evidence,warnings:resultLines(v.valuationWarnings??v.warnings),source,verified,format,currency,mid,low,high};
}
export function catalogueLink(c:ResultRecord){const value=resultText(c.numista_url,c.catalogue_url,c.numistaUrl,c.catalogueUrl);try{const url=new URL(value);return url.protocol==='https:'||url.protocol==='http:'?url.href:'';}catch{return '';}}

// Avoid automatically researching a vague or contradicted identification.
export function canAutoValue(c:ResultRecord|undefined):boolean{if(!c||c._numista_reference_source||typeof c.confidence!=='number'||c.confidence<0.5||c.confidence>1)return false;const warning=resultWarnings(c).join(' ');return !/no candidate scored|denomination not established|insufficient evidence|visual conflict/i.test(resultTitle(c)+' '+warning)&&resultLines(c.contradictions).length===0;}
