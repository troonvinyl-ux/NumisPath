// Full search and non-recent sorting must never silently search only the first page.
export function needsFullCollection(params:URLSearchParams):boolean {
 return [...params.entries()].some(([key,value])=>value.trim()!==''&&(key==='sort'?value==='oldest'||value==='name':key!=='view'));
}
import type { CabinetCoin } from './collectionModel';
// Never assign a currency to a legacy amount with no currency recorded.
export function coinAmount(value:number,currency:string){
 const code=currency.trim().toUpperCase();
 const number=value.toLocaleString('en-GB',{maximumFractionDigits:2});
 if(!/^[A-Z]{3}$/.test(code))return {amount:'Not available',qualifier:'Currency not recorded'};
 if(code==='GBP')return {amount:new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP',maximumFractionDigits:2}).format(value),qualifier:''};
 return {amount:code+' '+number,qualifier:''};
}
export function collectionOrigins(coins:CabinetCoin[]){
 const counts=new Map<string,number>();
 for(const coin of coins){const country=coin.country.trim();if(country)counts.set(country,(counts.get(country)??0)+coin.quantity);}
 return Array.from(counts,([country,count])=>({country,count})).sort((a,b)=>b.count-a.count||a.country.localeCompare(b.country));
}
export type CabinetSort='recent'|'oldest'|'name';
export function sortCabinet(coins:CabinetCoin[],sort:CabinetSort){
 const date=(c:CabinetCoin)=>{const stamp=Date.parse(String(c.entry.item.created_at||c.entry.sortAt));return Number.isFinite(stamp)?stamp:0;};
 return [...coins].sort((a,b)=>sort==='name'?a.title.localeCompare(b.title,'en-GB'):sort==='oldest'?date(a)-date(b):date(b)-date(a));
}
