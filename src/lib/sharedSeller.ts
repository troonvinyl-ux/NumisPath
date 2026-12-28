import { LAUNCH } from '@/constants/launch';
import {getBackend} from '@/lib/backend';
import {verifyScope,NUMISPATH_COIN_SPECIALISTS,type Scope} from '@/lib/sharedCoins';
import {auctionDeadline} from '@/shared/auctionPipeline';
export function sellerAllowed(scope:Scope){return LAUNCH.commerceEnabled&&(!scope.collector||scope.collector.ebaySelling===true);}
export async function sellerCommand(scope:Scope,endpoint:string,body:Record<string,unknown>){
 if(!sellerAllowed(scope))throw new Error('Existing SWISH selling entitlement required.');
 await verifyScope(scope);
 const {data,error}=await auctionDeadline(getBackend().functions.invoke(endpoint,{body:{...body,tenantId:scope.tenantId}}),30000,()=>new Error('SWISH response timed out. Read back the saved status before retrying.'));
 await verifyScope(scope);
 if(error){let message=error.message;try{const res=(error as any).context;if(res instanceof Response)message=(await res.clone().json()).error??message;}catch{}throw new Error(message);}
 if(!data||data.error)throw new Error(data?.error??'No confirmed response');
 return data;
}
export async function readSellerBinding(scope:Scope){
 const data=await sellerCommand(scope,'swish-ebay-oauth',{action:'get_binding'}),b=data.binding;
 if(!Object.prototype.hasOwnProperty.call(data,'binding')||b&&(b.userId!==scope.userId||b.tenantId!==scope.tenantId))throw new Error('eBay seller binding could not be verified.');
 return data;
}
export async function listCoinOrders(scope:Scope){
 if(!sellerAllowed(scope))throw new Error('Existing SWISH selling entitlement required.');
 await verifyScope(scope);
 const {data,error}=await getBackend().from('orders').select('id,external_order_id,status,fulfilment_status,ebay_payment_status,tracking_number,created_at,sale_price,items!inner(canonical_title,tenant_id,specialist_id),listings(title)').eq('tenant_id',scope.tenantId).eq('marketplace_id','ebay').eq('items.tenant_id',scope.tenantId).in('items.specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).order('created_at',{ascending:false}).limit(200);
 if(error)throw error;await verifyScope(scope);return data??[];
}
export async function listCoinDrafts(scope:Scope){
 if(!sellerAllowed(scope))throw new Error('Existing SWISH selling entitlement required.');
 await verifyScope(scope);
 const db=getBackend();const [items,listings]=await Promise.all([
 db.from('items').select('id,canonical_title,status').eq('tenant_id',scope.tenantId).in('specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).order('created_at',{ascending:false}).limit(250),
 db.from('listings').select('id,item_id,title,status,price,external_listing_id,items!inner(tenant_id,specialist_id)').eq('tenant_id',scope.tenantId).eq('marketplace_id','ebay').eq('items.tenant_id',scope.tenantId).in('items.specialist_id',[...NUMISPATH_COIN_SPECIALISTS]).order('created_at',{ascending:false}).limit(250)]);
 if(items.error||listings.error)throw items.error??listings.error;await verifyScope(scope);return {items:items.data??[],listings:listings.data??[]};
}
export async function generateCoinDraft(scope:Scope,itemId:string){
 const r=await sellerCommand(scope,'swish-list-generate',{item_id:itemId,tenant_id:scope.tenantId,marketplace_id:'ebay'});
 if(!r.listing)throw new Error('Listing generation returned no draft.');return r.listing;
}
export async function saveCoinDraft(scope:Scope,itemId:string,draft:Record<string,unknown>,shipping:number){
 await verifyScope(scope);if(!sellerAllowed(scope)||!Number.isFinite(shipping)||shipping<0)throw new Error('Verified selling access and reviewed shipping price required.');
 const {data,error}=await getBackend().rpc('swish_create_listing_draft',{p_tenant_id:scope.tenantId,p_item_id:itemId,p_marketplace_id:'ebay',p_listing:draft,p_shipping_cost:shipping,p_category_id:null});
 if(error||!data)throw new Error(error?.message??'Draft creation was not confirmed.');await verifyScope(scope);return data;
}
