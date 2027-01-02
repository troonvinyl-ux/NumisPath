export type ShowcaseMode = 'shop' | 'premium' | 'display';
export type PublicCoin = {
 id:string; mode:ShowcaseMode; title:string; description:string; photos:string[];
 price:number|null; ebayItemNumber:string|null; listingType:string|null;
 country:string|null; denomination:string|null; date:string|null; ruler:string|null;
 material:string|null; weightGrams:string|null; diameterMm:string|null;
 catalogueNumber:string|null; period:string|null; mint:string|null;
};
export const PUBLIC_COIN_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text=(v:unknown):string|null=>typeof v==='string'||typeof v==='number'?String(v).trim()||null:null;
export function publicPhoto(v:unknown):v is string {
 return typeof v==='string' && /^(https:\/\/i\.ebayimg\.com\/images\/|https:\/\/iwgaqieyoahmcjfziwga\.backend\.onspace\.ai\/storage\/v1\/object\/public\/item-images\/)[^?#%\s]+$/.test(v) && !/\/(references?|packets?|evidence|masks?)\//i.test(v);
}
export function readPublicCoin(v:unknown):PublicCoin|null {
 if(!v||typeof v!=='object')return null;
 const r=v as Record<string,unknown>;
 if(typeof r.id!=='string'||!PUBLIC_COIN_ID.test(r.id)||!['shop','premium','display'].includes(String(r.mode))||!text(r.title))return null;
 const mode=r.mode as ShowcaseMode;
 const number=typeof r.ebayItemNumber==='string'&&/^\d{6,20}$/.test(r.ebayItemNumber)?r.ebayItemNumber:null;
 const p=typeof r.price==='number'||typeof r.price==='string'?Number(r.price):NaN;
 if(mode!=='display'&&(!number||!Number.isFinite(p)||p<=0))return null;
 return {id:r.id,mode,title:text(r.title)!,description:text(r.description)||'',photos:Array.isArray(r.photos)?[...new Set(r.photos.filter(publicPhoto))].slice(0,12):[],
   price:mode==='display'?null:p,ebayItemNumber:mode==='display'?null:number,listingType:mode==='display'?null:text(r.listingType),
   country:text(r.country),denomination:text(r.denomination),date:text(r.date),ruler:text(r.ruler),material:text(r.material),
   weightGrams:text(r.weightGrams),diameterMm:text(r.diameterMm),catalogueNumber:text(r.catalogueNumber),period:text(r.period),mint:text(r.mint)};
}
export function ebayCoinUrl(coin:PublicCoin):string|null {
 return coin.mode!=='display'&&coin.ebayItemNumber&&/^\d{6,20}$/.test(coin.ebayItemNumber)?'https://www.ebay.co.uk/itm/'+coin.ebayItemNumber:null;
}
export const coinPrice=(price:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(price);
export const priceLabel=(c:PublicCoin)=>c.listingType==='FixedPriceItem'?'Listed price':'Saved eBay price';
export const showcaseLabel=(m:ShowcaseMode)=>({shop:'Coin shop',premium:'Premium collection',display:'Collector showcase'}[m]);
export type CoinFacets={country?:string;denomination?:string;ruler?:string;period?:string;min?:string;max?:string};
export function searchCoins(coins:PublicCoin[],mode:'all'|ShowcaseMode,query:string,metal:string,sort:string,facets:CoinFacets={}) {
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const matches=coins.filter(c=>(mode==='all'||c.mode===mode)&&(!metal||c.material===metal)&&(['country','denomination','ruler','period'] as const).every(k=>!facets[k]||c[k]===facets[k])&&(!facets.min||(c.price!==null&&c.price>=Number(facets.min)))&&(!facets.max||(c.price!==null&&c.price<=Number(facets.max)))&&terms.every(t=>[c.title,c.country,c.denomination,c.date,c.ruler,c.material,c.period,c.mint,c.catalogueNumber].filter(Boolean).join(' ').toLowerCase().includes(t)));
 if(sort==='price-asc'||sort==='price-desc')matches.sort((a,b)=>a.price===null?b.price===null?0:1:b.price===null?-1:sort==='price-asc'?a.price-b.price:b.price-a.price);
 return matches;
}
// Never insert buyer-supplied HTML into the DOM. Strip markup before plain-text rendering.
export function descriptionText(s:string):string {
 return s.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
  .replace(/<\/?(?:br|p|div|li|h[1-6])\b[^>]*>/gi,'\n').replace(/<[^>]*>/g,'')
  .replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39);/gi,e=>({'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"})[e.toLowerCase()]||e)
  .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g,'\n\n').trim();
}

