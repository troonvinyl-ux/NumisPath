import {savedCoinProfile} from '@/lib/coinProfile';
import { recordedCoinEstimate } from '@/lib/collectionValuation';
import { record,type CoinEntry } from '@/lib/sharedCoins';
export interface CabinetCoin { entry:CoinEntry;title:string;country:string;period:string;metal:string;classification:string;metalGroup:string;numista:string;catalogue:string;grade:string;quantity:number;hasPhotos:boolean;purchase?:number;purchaseCurrency:string;estimate?:number;estimateCurrency:string;historicalEstimate?:string }
const number=(v:unknown):number|undefined=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:undefined;
const text=(v:unknown)=>v==null?'':String(v);
// Conservative classifications from recorded attribution; never invent a culture or metal.
export function coinClassification(title:string,country:string,period:string,denomination:string):string {
 const value=[title,country,period,denomination].join(' ').toLowerCase();
 if(/\b(?:byzantine|byzantium)\b/.test(value))return 'Byzantine';
 if(/\b(?:roman|rome|antoninianus|sestertius|dupondius|roman imperial|roman republic)\b/.test(value))return 'Roman';
 if(/\b(?:ancient greek|greek|hellenistic|seleucid|ptolemaic|macedon|athens|attica)\b/.test(value))return 'Greek';
 if(/\b(?:islamic|ottoman|umayyad|abbasid|mamluk|seljuq|safavid)\b/.test(value))return 'Islamic';
 if(/\b(?:ancient|bce|bc|b\.c\.)\b/.test(value))return 'Other ancient';
 if(/\b(?:medieval|middle ages|mediaeval)\b/.test(value))return 'Medieval';
 if(/\b(?:token|jetton|medal|exonumia)\b/.test(value))return 'Tokens & medals';
 if(/\b(?:united kingdom|great britain|british|england|scotland|wales|uk)\b/i.test(country))return 'British';
 return country.trim()&&!/^(?:unknown|unattributed|not established)$/i.test(country.trim())?'World':'Unknown';
}
export function coinMetalGroup(metal:string):string {
 const value=metal.toLowerCase();
 if(/\b(?:plated|clad|bimetallic|bi-metallic|electrum|nickel silver|german silver)\b/.test(value))return 'Other / mixed';
 if(/\b(?:gold|au)\b/.test(value))return 'Gold';
 if(/\b(?:silver|ag|billon)\b/.test(value))return 'Silver / billon';
 if(/\b(?:bronze|copper|brass|cu)\b/.test(value))return 'Copper / bronze';
 if(/\b(?:nickel|steel|alumin(?:ium|um)|zinc|tin|iron|lead)\b/.test(value))return 'Other / mixed';
 return 'Unknown';
}
export function cabinetBreakdown(coins:CabinetCoin[],key:'classification'|'metalGroup'|'country'){
 const totals=new Map<string,number>();
 for(const c of coins){const group=c[key]?.trim()||'Unknown';totals.set(group,(totals.get(group)||0)+c.quantity);}
 return [...totals].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
}
export function cabinetCoin(entry:CoinEntry):CabinetCoin{
 const i=entry.item,a=record(i.attributes),transfer=record(a._numispath_transfer),fields=record(transfer.fields),q=number(i.quantity??a.quantity??fields.quantity);
 const profile=savedCoinProfile(i),c=profile.candidate,cor=profile.corrections,estimate=recordedCoinEstimate(i),n=c.numista_type_id??c.numistaTypeId??i.numista_type_id??a.numista_type_id??a.numistaTypeId??fields.numista;
 const title=text(cor.title||c.title||i.canonical_title)||'Untitled coin',country=text(cor.country||c.country||i.country_of_origin||a.country||fields.country),period=text(cor.period||a.period||c.period||a.century||a.dynasty||cor.year||c.year||fields.year),metal=text(cor.metal||c.metal||i.material||a.metal||fields.composition);
 return {entry,classification:coinClassification(title,country,[period,cor.year||c.year].join(' '),text(cor.denomination||c.denomination)),metalGroup:coinMetalGroup(metal),title,country,period,metal,numista:n?'N#'+text(n).replace(/^N\s*#?\s*/i,''):'',catalogue:text(cor.reference||c.reference||i.catalogue_number||a.reference||fields.catalogue),grade:text(cor.grade||c.grade||a.grade||i.grade||fields.grade),quantity:q&&Number.isSafeInteger(q)?q:1,hasPhotos:Array.isArray(i.media)&&i.media.some(v=>typeof v==='string'&&/^https:\/\//.test(v)),purchase:number(i.acquired_cost),purchaseCurrency:text(i.acquired_cost_currency||a.purchase_currency)||'Currency not recorded',estimate:estimate.value,estimateCurrency:estimate.currency||'Currency not recorded',historicalEstimate:text(fields.estimatedValue)||undefined};
}
export function cabinetStatistics(coins:CabinetCoin[]){
 const costs:Record<string,number>={},estimates:Record<string,number>={};let photographed=0,physical=0;
 for(const c of coins){physical+=c.quantity;if(c.hasPhotos)photographed++;if(c.purchase!==undefined)costs[c.purchaseCurrency]=(costs[c.purchaseCurrency]||0)+c.purchase*c.quantity;if(c.estimate!==undefined)estimates[c.estimateCurrency]=(estimates[c.estimateCurrency]||0)+c.estimate*c.quantity;}
 return {records:coins.length,physical,distinctTypes:new Set(coins.map(c=>c.numista||c.catalogue).filter(Boolean)).size,unreferenced:coins.filter(c=>!c.numista&&!c.catalogue).length,photographed,costs,estimates};
}
export interface CabinetFilters {query:string;country:string;period:string;metal:string;numista:string;catalogue:string;grade:string;photo:string;status:string;min:string;max:string;classification?:string;metalGroup?:string;origin?:string}
export const EMPTY_CABINET_FILTERS:CabinetFilters={query:'',country:'',period:'',metal:'',numista:'',catalogue:'',grade:'',photo:'',status:'',min:'',max:'',classification:'',metalGroup:'',origin:''};
export function filterCabinet(coins:CabinetCoin[],f:CabinetFilters){return coins.filter(c=>{
 const includes=(value:string,term:string)=>value.toLowerCase().includes(term.toLowerCase().trim());
 if(f.query&&!includes([c.title,c.country,c.period,c.metal,c.numista,c.catalogue,c.grade].join(' '),f.query))return false;
 for(const field of ['country','period','metal','numista','catalogue','grade'] as const)if(f[field]&&!includes(c[field],f[field]))return false;
 if(f.classification&&c.classification!==f.classification||f.metalGroup&&c.metalGroup!==f.metalGroup||f.origin&&(c.country.trim()||'Unknown')!==f.origin)return false;
 if(f.photo==='awaiting'&&c.hasPhotos||f.photo==='personal'&&!c.hasPhotos||f.status&&c.entry.tab!==f.status)return false;
 if(f.min!==''&&(c.estimate===undefined||c.estimate<Number(f.min))||f.max!==''&&(c.estimate===undefined||c.estimate>Number(f.max)))return false;
 return true;
 });}
