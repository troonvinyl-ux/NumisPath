/** Parse only server RPC responses. Metadata never grants collector or paid access. */
export type CollectorMembership = {
 tenantId:string; limit:number; used:number; premium:boolean; ebaySelling:boolean;
};
export function collectorMembership(response:unknown):CollectorMembership|null {
 if(!response||typeof response!=='object'||Array.isArray(response))throw new Error('Collector membership response is unavailable.');
 const r=response as Record<string,unknown>;
 if(r.status==='existing_account'&&r.collector===null&&r.action==='use_existing_swish_membership')return null;
 const c=r.collector as Record<string,unknown>|null;
 if(r.status!=='ready'||!c||c.application!=='NumisPath'||c.registration_source!=='numispath'||c.niche_id!=='coins'||c.membership!=='free_collector'||c.enabled!==true||c.administrator!==false||typeof c.tenant_id!=='string'||!c.tenant_id||typeof c.collection_limit!=='number'||!Number.isSafeInteger(c.collection_limit)||c.collection_limit<1||typeof c.collection_used!=='number'||!Number.isSafeInteger(c.collection_used)||c.collection_used<0||typeof c.premium_entitlement!=='boolean'||typeof c.ebay_selling_entitlement!=='boolean')throw new Error('NumisPath collector membership is unavailable or disabled.');
 return {tenantId:c.tenant_id,limit:c.collection_limit,used:c.collection_used,premium:c.premium_entitlement,ebaySelling:c.ebay_selling_entitlement};
}
