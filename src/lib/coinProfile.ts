import {asResultRecord as obj,resultText,resultTitle,resultLines,marketSummary,type ResultRecord} from './coinResultPresentation';

const clean=(...values:unknown[])=>values.map(v=>resultText(v)).find(v=>v&&!/^(?:not established|not visible|not legible|not supplied|unknown|n\/a|null|undefined|\?)$/i.test(v))||'';
const positive=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0?v:undefined;
const list=(value:unknown):string[]=>Array.isArray(value)?value.flatMap(v=>typeof v==='string'?resultLines(v):[clean(obj(v).title,obj(v).name,obj(v).reference)].filter(Boolean)):resultLines(value);
const url=(value:unknown)=>{try{const u=new URL(clean(value));return u.protocol==='https:'?u.href:'';}catch{return '';}};
export const verifiedCatalogue=(v:ResultRecord)=>['verified','strong_match'].includes(clean(v.status))&&typeof v.matchScore==='number'&&v.matchScore>=80&&v.physicalMatchGood===true&&Array.isArray(v.contradictions)&&v.contradictions.length===0;
function verification(c:ResultRecord,raw?:ResultRecord){if(c.numistaVerification)return obj(c.numistaVerification);const primary=obj(raw?.identification);const rawCandidates=raw?.candidates??obj(raw?.result).candidates;if(Array.isArray(rawCandidates)&&rawCandidates.length>1)return {};if(Object.keys(primary).length&&clean(primary.canonicalTitle,primary.title)!==clean(c.canonicalTitle,c._numispath_original_title,c.title))return {};return obj(raw?.numistaVerification??primary.numistaVerification);}
export function normalizeCoinCandidate(c:ResultRecord,raw?:ResultRecord):ResultRecord{
 const f=obj(c.coinFields),a=obj(c.attributes),v=verification(c,raw),verified=verifiedCatalogue(v);
 const title=clean(c.title,c.canonicalTitle,c.name,c.denomination)||'Unattributed coin',issuer=clean(c.ruler,c.monarch,c.issuer,f.issuer,a.ruler,a.issuer),denomination=clean(c.denomination,f.denomination,a.denomination);
 // A general ruler/type identification does not establish the reverse variety.
 const gordian=/gordian\s+(?:iii|3)\b/i.test([title,issuer].join(' '))&&/antoninianus/i.test([title,denomination].join(' '));
 const broad=gordian&&!verified;
 return {...c,title:verified&&clean(v.title)?clean(v.title):broad?'Gordian III — Antoninianus — Reverse attribution unconfirmed':title,
 country:clean(verified?v.country:undefined,c.country,c.country_of_origin,f.country,a.country),
 ruler:issuer||clean(verified?v.issuer:undefined),denomination:clean(verified?v.denomination:undefined,denomination),
 year:clean(verified&&v.issuedFrom!=null?(v.issuedTo!=null&&v.issuedFrom!==v.issuedTo?String(v.issuedFrom)+'–'+String(v.issuedTo):v.issuedFrom):undefined,c.year,c.date,c.period,f.period,a.year),
 metal:clean(verified?v.composition:undefined,c.metal,c.alloy,c.composition,f.composition,a.composition,a.metal),
 mint:clean(verified?v.mint:undefined,c.mint,f.mint,a.mint),
 obverse:clean(c.obverseDescription,c.obverse,f.obverseDescription,a.obverseDescription,a.obverse),
 reverse:clean(c.reverseDescription,c.reverse,f.reverseDescription,a.reverseDescription,a.reverse),
 grade:clean(c.conditionGrade,c.grade,a.grade,c.condition),
 reference:verified?clean(v.numistaN,v.typeId&&'N#'+v.typeId):clean(c.reference,c.catalogueNumber,c.catalogue_number),
 ...(broad?{_numispath_broad_type:true,_numispath_original_title:clean(c._numispath_original_title,title)}:{}),
 ...(verified?{numista_type_id:v.typeId??v.numistaId,numista_url:v.numistaUrl}:{}),
 };
}

export function profileValuation(raw?:ResultRecord):ResultRecord|undefined{
 if(!raw)return undefined;
 const n=obj(raw.valuation),v=Object.keys(n).length?n:raw,explicit=clean(v.currency,raw.currency).toUpperCase();
 // Older SWISH v8 responses explicitly label the exact range in recommendation.keyFactors.
 // Do not infer GBP merely from a nested valuation or UK locale.
 const low=positive(v.valuationLow??v.low),high=positive(v.valuationHigh??v.high);
 const evidence=list(obj(raw.recommendation).keyFactors);
 const gbp=low!==undefined&&high!==undefined&&evidence.some(line=>{const m=/^Valuation:\s*(?:£|GBP\s+)([\d,]+(?:\.\d+)?)\s*[–—-]\s*(?:£|GBP\s+)?([\d,]+(?:\.\d+)?)$/i.exec(line.trim());return !!m&&Number(m[1].replace(/,/g,''))===low&&Number(m[2].replace(/,/g,''))===high;});
 const currency=/^[A-Z]{3}$/.test(explicit)?explicit:!explicit&&gbp?'GBP':'';
 return {...raw,...(Object.keys(n).length?{valuation:{...n,...(currency?{currency}:{})}}:{}),...(currency?{currency}:{}),_numispath_valued_at:clean(raw._numispath_valued_at,obj(raw.auditTrail).timestamp,raw.valuationDate)};
}
export const correctionFields=['title','country','ruler','year','denomination','mint','obverse','reverse','reference','grade','metal','period','notes','weight','diameter','valuation','currency'] as const;
export type CorrectionField=typeof correctionFields[number];
export type Corrections=Partial<Record<CorrectionField,string>>;
export function savedCoinProfile(item:ResultRecord){
 const attrs=obj(item.attributes),scan=obj(attrs.source_scan),profile=obj(attrs._numispath_profile),refinement=obj(profile.refinement);
 const original=obj(scan.confirmed_candidate),raw=obj(refinement.raw??scan.all_candidates);
 const legacyAttrs=Object.fromEntries(Object.entries(attrs).filter(([key])=>!key.startsWith('_')&&key!=='source_scan'));
 const source=Object.keys(obj(refinement.candidate)).length?obj(refinement.candidate):Object.keys(original).length?original:legacyAttrs;
 const transfer=obj(obj(attrs._numispath_transfer).fields);
 const candidate=normalizeCoinCandidate({...legacyAttrs,...source,title:clean(source.title,source.canonicalTitle,item.canonical_title),country:clean(source.country,item.country_of_origin,transfer.country),year:clean(source.year,source.period,transfer.year),metal:clean(source.metal,item.material,transfer.composition),denomination:clean(source.denomination,item.denomination),reference:clean(source.reference,item.catalogue_number,transfer.catalogue)},raw);
 const corrections=obj(obj(profile.corrections).fields) as Corrections,measurements=obj(refinement.measurements);
 const measured=(key:'weight'|'diameter',original:unknown)=>clean(corrections[key])||(typeof measurements[key]==='string'?measurements[key].trim():clean(original));
 const stored=Object.keys(obj(profile.valuation)).length?obj(profile.valuation):obj(attrs.valuation);
 let valuation=Object.keys(stored).length?profileValuation(stored):undefined;
 const legacyCurrency=clean(item.valuation_currency,attrs.valuation_currency);
 const legacy=positive(item.valuation_mid)!==undefined?profileValuation({valuation:{valuationLow:item.valuation_low,valuationMid:item.valuation_mid,valuationHigh:item.valuation_high,currency:legacyCurrency},recommendation:attrs.recommendation}):undefined;
 // An explicitly recorded currency can repair the same legacy estimate, not an unrelated range.
 if(valuation&&legacy?.currency){const n=obj(valuation.valuation),v=Object.keys(n).length?n:valuation;const mid=v.valuationMid??v.mid??v.median??v.fairMarketValue??v.estimated_value;if(!clean(v.currency,valuation.currency)&&(mid===undefined||mid===item.valuation_mid))valuation={...valuation,currency:legacy.currency,...(Object.keys(n).length?{valuation:{...n,currency:legacy.currency}}:{})};}
 return {candidate,raw,corrections,valuation:valuation??legacy,weight:measured('weight',item.weight_grams),diameter:measured('diameter',obj(item.dimensions_mm).diameter),original,correctionAt:clean(obj(profile.corrections).at)};
}
export function buildCoinProfile(candidate:ResultRecord,raw?:ResultRecord,valuation?:ResultRecord,weight?:string,diameter?:string,corrections:Corrections={}){
 const c=normalizeCoinCandidate(candidate,raw),f=obj(c.coinFields),a=obj(c.attributes),v=verification(c,raw),matched=verifiedCatalogue(v),obs=obj(c.observedCharacteristics),ci=obj(c.candidateIdentification);
 const title=clean(corrections.title,c.title)||resultTitle(c),get=(key:CorrectionField,...values:unknown[])=>clean(corrections[key],...values);
 const specs:[string,string][]=([
 ['Country / issuer',get('country',c.country)],['Ruler / authority',get('ruler',c.ruler)],['Denomination',get('denomination',c.denomination)],['Issue date',get('year',c.year)],['Mint',get('mint',c.mint)],['Mintmark',clean(c.mintmark,f.mintmark,a.mintmark)],['Composition',get('metal',c.metal)],['Historical period',get('period',c.period)],['Metal purity',clean(c.purity,f.purity,a.purity)],['Catalogue weight',clean(matched&&v.weight!=null?v.weight+' g':undefined,a.catalogue_weight,a.catalogueWeightGrams)],['Catalogue diameter',clean(matched&&v.diameter!=null?v.diameter+' mm':undefined,a.catalogue_diameter,a.catalogueDiameterMm)],['Actual recorded weight',weight?weight+' g':''],['Actual recorded diameter',diameter?diameter+' mm':''],['Thickness',clean(matched&&v.thickness!=null?v.thickness+' mm':undefined,a.thickness)],['Shape',clean(c.shape,f.shape,a.shape)],['Edge',clean(c.edge,f.edge,a.edge,obs.edge)],['Orientation',clean(c.orientation,f.orientation,a.orientation)],['Mintage',clean(c.mintage,f.mintage,a.mintage)],['Manufacturing method',clean(c.manufacturingMethod,f.manufacturingMethod,a.manufacturingMethod)],['Grade (estimated unless corrected)',get('grade',c.grade)]
 ] as [string,string][]).filter(row=>!!row[1]);
 const side=(face:'obverse'|'reverse')=>{const data=obj(a[face+'Analysis']??c[face+'Analysis']??f[face+'Analysis']);return {description:get(face,c[face],data.description),details:[['Inscription',clean(data.inscription,a[face+'Inscription'])],['Transcription',clean(data.transcription,a[face+'Transcription'])],['Translation',clean(data.translation,a[face+'Translation'])],['Symbols / features',clean(data.symbols,data.distinguishingFeatures)]].filter(row=>row[1])};};
 const manualCurrency=clean(corrections.currency).toUpperCase(),manual=positive(Number(corrections.valuation));
 const corrected=valuation&&/^[A-Z]{3}$/.test(manualCurrency)?{...valuation,currency:manualCurrency,...(Object.keys(obj(valuation.valuation)).length?{valuation:{...obj(valuation.valuation),currency:manualCurrency}}:{})}:valuation;
 const market=marketSummary(profileValuation(corrected));
 const refs=matched?[...new Set([clean(v.numistaN,v.typeId&&'N#'+v.typeId),...list(v.references)])].filter(Boolean):[];
 const alternatives=[...new Set([...list(ci.alternativeCandidates),...list(c.coinCandidates),...list(v.alternatives),...list(raw?.candidates)])].filter(x=>x!==title);
 if(c._numispath_broad_type){const old=clean(c._numispath_original_title);if(old&&old!==title&&!alternatives.includes(old))alternatives.unshift(old);}
 const warnings=[...new Set([...list(c.warnings),...list(c.evidenceContradictory),...list(c.missingInformation),...list(v.contradictions),clean(ci.whyUncertain),...(c._numispath_broad_type?['Compare the complete reverse legend, posture, facing direction, objects and seat with verified catalogue specimens.']:[])].filter(Boolean))];
 const amended=Object.keys(corrections).some(key=>!['weight','diameter','valuation','currency'].includes(key));
 return {title,specs,obverse:side('obverse'),reverse:side('reverse'),legend:clean(f.legendFragment,obs.visibleText),history:clean(c.historicalContext,f.historicalContext,a.historicalContext),confidence:typeof c.confidence==='number'&&c.confidence>=0&&c.confidence<=1?c.confidence:undefined,confidenceReason:clean(c.confidenceReason),status:amended?'Collector amended · not independently verified':matched?'Catalogue matched':c.identificationState==='observation_only'||c.confidence===0?'Unattributed / observations only':'Provisional attribution',market,manual,manualCurrency,valuationDate:clean(valuation?._numispath_valued_at,obj(valuation?.auditTrail).timestamp),condition:get('grade',c.grade),refs,refLink:matched?url(v.numistaUrl):'',referenceLead:!matched?clean(c.reference,v.numistaN,c.numistaN):'',collectorReference:clean(corrections.reference),alternatives,warnings,evidence:list(c.evidenceSupporting),why:clean(ci.whyCandidateSelected),research:obj(valuation),corrections};
}
