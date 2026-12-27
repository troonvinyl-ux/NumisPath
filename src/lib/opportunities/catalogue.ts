import { auctionUrl,blankOpportunity } from '@/lib/opportunities/sources';
import { screenLot } from '@/lib/opportunities/rules';
import type { EngineConfig,Opportunity } from '@/types/opportunities';
/** User-supplied permitted HTML only. No requests, script execution or access-control bypass. */
export function extractPermittedCatalogue(html:string,baseUrl:string,config:EngineConfig):Opportunity[]{
 if(html.length>5_000_000)throw new Error('Use a saved catalogue HTML file below 5 MB.');
 const base=auctionUrl(baseUrl),document=new DOMParser().parseFromString(html,'text/html'),seen=new Set<string>(),lots:Opportunity[]=[];
 for(const link of Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'))){
  const href=link.getAttribute('href')||'';if(!/\/lot\/|lot-\d+|\/lots\//i.test(href))continue;
  const url=new URL(href,base);if(url.protocol!=='https:'||url.origin!==new URL(base).origin)continue;
  const canonical=auctionUrl(url.href);if(seen.has(canonical))continue;
  const container=link.closest('article,li,[class*="lot"],[class*="card"]')||link,title=(link.textContent||'').trim(),description=(container.textContent||'').trim().slice(0,20000),screen=screenLot(title,description,config);
  if(!screen.relevant||title.length<3)continue;seen.add(canonical);
  const image=container.querySelector<HTMLImageElement>('img'),src=image?.getAttribute('src')||image?.getAttribute('data-src'),photo=src?new URL(src,base):undefined;
  lots.push({...blankOpportunity(canonical),title:title.slice(0,500),description,house:new URL(base).hostname,photos:photo?.protocol==='https:'?[photo.href]:[],excluded:screen.excluded||undefined,provenance:'Extracted from user-supplied permitted catalogue HTML. Auction date, complete photograph set, charges and bid require manual confirmation.'});
  if(lots.length>=100)break;
 }
 return lots;
}
