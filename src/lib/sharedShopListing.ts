import {getBackend} from '@/lib/backend';
import {verifyScope,type Scope,NUMISPATH_COIN_SPECIALISTS} from '@/lib/sharedCoins';
import {commerceRequest} from '@/lib/sharedCommerce';
import type {CommerceShop} from '@/shared/commerce';
export type ReviewedListing={title:string;description:string;price:number;shipping:number;photos:string[]};
export type ShopListingState={id:string;item_id:string;shop_id:string;source_listing_id?:string;status:string};
export async function readShopPublication(scope:Scope){
 if(!scope.owner||scope.collector)throw new Error('First-party shop owner required.');
 await verifyScope(scope);
 const result=await commerceRequest<{shops:CommerceShop[];listings:ShopListingState[]}>('admin',{nicheId:'coins',tenantId:scope.tenantId});
 await verifyScope(scope);
 const shops=result.shops.filter(s=>s.tenant_id===scope.tenantId&&s.niche_id==='coins'&&s.published===true&&s.features.retail===true);
 return {shops,listings:result.listings.filter(l=>shops.some(s=>s.id===l.shop_id))};
}
/** Read the same saved listing and item; no second generated copy, price, images or stock. */
export async function publishReviewedListingToShop(scope:Scope,shopId:string,listingId:string,reviewed:ReviewedListing){
 if(!scope.owner||scope.collector)throw new Error('First-party shop owner required.');
 await verifyScope(scope);const sb=getBackend();
 const listing=await sb.from('listings').select('id,item_id,tenant_id,title,description,price,shipping_cost,status,external_listing_id,publish_claim_id,updated_at').eq('tenant_id',scope.tenantId).eq('id',listingId).eq('marketplace_id','ebay').single();
 if(listing.error||!listing.data)throw new Error(listing.error?.message||'Saved eBay listing unavailable');
 const l=listing.data;
 if(l.status!=='active'||!l.external_listing_id||l.publish_claim_id)throw new Error('Confirm eBay publication before adding to the shop.');
 const item=await sb.from('items').select('id,tenant_id,attributes,updated_at,quantity,condition,condition_notes').eq('id',l.item_id).eq('tenant_id',scope.tenantId).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).single();
 if(item.error||!item.data)throw new Error(item.error?.message||'Saved inventory unavailable');
 const i=item.data,attrs=i.attributes??{};
 if(l.title!==reviewed.title||l.description!==reviewed.description||Number(l.price)!==reviewed.price||Number(l.shipping_cost)!==reviewed.shipping||JSON.stringify(attrs.ebay_listing_media)!==JSON.stringify(reviewed.photos)||!l.updated_at||!i.updated_at||attrs.ebay_listing_options?.listingType!=='FixedPriceItem'||Number(i.quantity??1)!==1)throw new Error('The saved listing differs from your review or is not single-stock fixed-price. Refresh the editor and review the same listing.');
 await verifyScope(scope);
 const result=await commerceRequest<{id:string}>('publish_saved_listing',{shopId,listingId,listingUpdatedAt:l.updated_at,itemUpdatedAt:i.updated_at,confirmed:true});
 if(!result.id)throw new Error('Shop publication not confirmed. Read the existing shop status before retrying.');
 const next=await readShopPublication(scope);if(!next.listings.some(r=>r.id===result.id&&r.item_id===l.item_id&&r.shop_id===shopId&&r.source_listing_id===listingId&&r.status==='published'))throw new Error('Shop publication readback is not confirmed. Refresh the existing shop status before retrying.');
 return result.id;
}
