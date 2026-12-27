import {useQuery} from '@tanstack/react-query';
import {useAccount} from '@/contexts/AccountContext';
import {readShopPublication} from '@/lib/sharedShopListing';
export default function ShopChannel({itemId,listingId,checked,onChange,shopId,onShop,disabled,active,canAdd,onAdd,message}:{itemId:string;listingId:string;checked:boolean;onChange:(v:boolean)=>void;shopId:string;onShop:(v:string)=>void;disabled:boolean;active:boolean;canAdd:boolean;onAdd:()=>void;message:string}){
 const {scope}=useAccount(),owner=!!scope?.owner&&!scope.collector;
 const q=useQuery({queryKey:['shop-publication',scope?.userId,scope?.tenantId],enabled:owner,retry:false,queryFn:()=>readShopPublication(scope!)});
 const shops=q.data?.shops??[],selected=shops.find(s=>s.id===shopId)??shops[0],linked=q.data?.listings.find(l=>l.item_id===itemId&&l.source_listing_id===listingId&&l.status==='published');
 if(!owner)return <section className="swish-card p-3"><h2 className="font-semibold">NumisPath Shop</h2><p className="text-sm text-muted-foreground">Third-party shop selling is not activated. Your existing eBay listing and inventory remain available.</p></section>;
 return <section className="swish-card p-4 space-y-3"><h2 className="font-semibold">Listing channels</h2><p className="text-sm">eBay uses the existing SWISH submission. The optional shop uses the exact saved listing, photos, price and physical stock.</p>
 {q.isPending?<p role="status">Checking your published shop…</p>:q.error?<p role="alert">{q.error.message} <button className="btn-secondary" onClick={()=>void q.refetch()}>Retry shop status</button></p>:!selected?<p>No eligible published coin shop. <a className="underline" href="/app/shop-management">Manage shop</a>.</p>:linked?<p role="status">Also published to your NumisPath Shop.</p>:<>
 {shops.length>1&&<label className="block">Shop<select className="input-field" value={selected.id} onChange={e=>onShop(e.target.value)} disabled={disabled}>{shops.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
 <label className="flex gap-3 items-start min-h-11"><input type="checkbox" className="mt-1 h-5 w-5" checked={checked} disabled={disabled||!canAdd} onChange={e=>{onShop(selected.id);onChange(e.target.checked)}}/><span>Also add to NumisPath Shop.<small className="block text-muted-foreground">I confirm the coin is mine to sell, its condition, photographs, the saved price and delivery are correct, and shop disclosures are approved.</small></span></label>
 {!canAdd&&<p className="text-sm">Shop cross-listing requires one physical item with a fixed price, reviewed description and selected photos.</p>}
 {active&&<button type="button" disabled={disabled||!checked||!canAdd} className="btn-primary min-h-11" onClick={()=>{onShop(selected.id);onAdd()}}>Add existing eBay listing to shop</button>}
 </>}{message&&<p role="status">{message}</p>}<button type="button" className="btn-secondary" disabled={disabled||q.isFetching} onClick={()=>void q.refetch()}>Refresh shop status</button></section>;
}
