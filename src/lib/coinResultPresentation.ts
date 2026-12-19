// NumisPath result presentation: no database or network dependencies.
export type ResultRecord=Record<string,unknown>;
export const asResultRecord=(x:unknown):ResultRecord=>x&&typeof x==='object'&&!Array.isArray(x)?x as ResultRecord:{};
export const resultText=(...values:unknown[]):string=>{for(const value of values){if(typeof value==='string'&&value.trim())return value.trim();if(typeof value==='number'&&Number.isFinite(value))return String(value);}return '';};
export const resultLines=(value:unknown):string[]=>Array.isArray(value)?value.flatMap(resultLines):typeof value==='string'&&value.trim()?[value.trim()]:[];
export const resultTitle=(c:ResultRecord)=>resultText(c.title,c.canonicalTitle,c.name,c.denomination)||'Unattributed coin';
export const resultWarnings=(c:ResultRecord,raw?:ResultRecord)=>[...new Set([...resultLines(c.warnings),...resultLines(c.contradictions),...resultLines(c.missingInformation),...resultLines(raw?.warnings)])];
// A provisional attribution can still support an indicative market estimate.
 // Research is not confirmation of identification; the backend determines evidence availability.
export function canAutoValue(candidate?:ResultRecord):boolean {
 if(!candidate)return false;
 const title=resultText(candidate.title,candidate.canonicalTitle,candidate.name,candidate.denomination);
 return Boolean(title)&&candidate.identificationState!=='observation_only'&&!/^(?:unknown|unidentified|unattributed)(?:\s+coin)?(?:[.!]?|\s*[—–-].*)$/i.test(title) 
  &&!candidate._numista_reference_source;
}
export function marketSummary(raw?:ResultRecord){
 const nested=asResultRecord(raw?.valuation),v=Object.keys(nested).length?nested:raw||{};
 const unavailable=!raw||raw.data_unavailable===true||raw.success===false||v.data_unavailable===true||v.primaryEvidenceSource==='none'||v.valuationConfidence==='insufficient_data';
 const amount=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>0?x:undefined;
 const currency=resultText(v.currency,raw?.currency);
 const low=amount(v.valuationLow??v.low),high=amount(v.valuationHigh??v.high),mid=amount(v.valuationMid??v.median??v.fairMarketValue??v.estimated_value);
 let format=(x:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(x);
 let display='';try{if(!unavailable&&/^[A-Z]{3}$/.test(currency)){if(low!==undefined&&high!==undefined&&low<=high)display=low===high?format(low):format(low)+' – '+format(high);else if(mid!==undefined)display=format(mid);}}catch{/* Unknown currency: do not invent a symbol. */}
 const source=resultText(v.primaryEvidenceSource),verified=(source==='terapeak'||source==='marketplace_insights')&&asResultRecord(raw?.verifiedSoldResearch).available===true&&v.insufficientSoldEvidence!==true;
 const evidence=verified?'Based on reported sold-price evidence':source==='browse_ai_blend'?'Asking prices + AI estimate · not verified sales':source==='ai_estimate_only'?'AI estimate only · not verified sales':'Indicative estimate · evidence not confirmed';
 return {display,evidence,warnings:resultLines(v.valuationWarnings??v.warnings),source,verified,format,currency,mid,low,high};
}
export function catalogueLink(c:ResultRecord){const value=resultText(c.numista_url,c.catalogue_url,c.numistaUrl,c.catalogueUrl);try{const url=new URL(value);return url.protocol==='https:'||url.protocol==='http:'?url.href:'';}catch{return '';}}

/** Keep transport and worker diagnostics out of the collector experience. */
export function friendlyCoinError(message:string,action:'identify'|'save'|'value'='identify',retrySame=false):string{
 if(/collection[ _-]*(?:capacity|limit)|(?:capacity|collection).*(?:full|250)|maximum.*coins/i.test(message))return 'Your collection limit has been reached.';
 if(/COLLECTOR_RATE_LIMIT|allowance|rate[ _-]*limit/i.test(message)){
  const period=/\b(?:day|daily)\b/i.test(message)?'daily':/\b(?:month|monthly)\b/i.test(message)?'monthly':/\b(?:hour|hourly)\b/i.test(message)?'hourly':/\bminute\b/i.test(message)?'minute':'';
  const feature=action==='value'?'valuation':'identification';
  return 'Your free '+(period?period+' ':'')+feature+' allowance has been reached. '+(period?'Try again after the '+period+' limit resets. ':'Check back later. ')+(action==='identify'?'Both photographs are retained; you can record the coin without identification.':'Your coin can still be saved.');
 }
 if(/measurements must be positive/i.test(message))return 'Enter a positive weight and diameter.';
 if(/photo unavailable/i.test(message))return 'Photograph unavailable. Please retake it.';
 if(action==='identify'&&/AI_RESPONSE_TRUNCATED|AI_RESPONSE_INVALID|AI_RESULT_INCOMPLETE|AI_TIMEOUT|AI_NETWORK|AI_UNAVAILABLE|OnSpace AI:/i.test(message))return 'The identification service could not finish its response. Both photos are retained — try again.';
 if(action==='save'&&retrySame)return 'Could not finish saving. Retry this coin rather than scanning it again.';
 return action==='save'?'Could not save this coin. Please try again.':action==='value'?'Valuation unavailable. Try again.':'Could not identify this coin. Please try again.';
}

