import { LAUNCH } from '@/constants/launch';
import {getBackend} from '@/lib/backend';
import type {BasketLine,CommerceListing,CommerceOrder,CommerceShop,AcquisitionInput} from '@/shared/commerce';
/** Same swish-commerce entrypoint as native. No direct shop-table writes. */
export async function commerceRequest<T>(action:string,body:Record<string,unknown>={}):Promise<T>{
 if(!LAUNCH.commerceEnabled&&!(action==='catalogue'&&LAUNCH.shopBrowseEnabled))throw new Error('Shop changes and payments are paused; browsing published stock remains available.');
 const client=getBackend(),publicAction=['catalogue','enquire'].includes(action);
 const before=publicAction?null:(await client.auth.getSession()).data.session?.user.id;
 if(!publicAction&&!before)throw new Error('Sign in to use this Commerce action');
 const {data,error}=await client.functions.invoke('swish-commerce',{body:{...body,action}});
 if(!publicAction&&(await client.auth.getSession()).data.session?.user.id!==before)throw new Error('Account changed. Reopen your own shop or orders.');
 if(error){let msg=error.message;try{const res=(error as any).context;if(res instanceof Response)msg=(await res.clone().json()).error??msg;}catch{/* Gateway failure */}throw new Error(msg);}
 if(data?.error)throw new Error(data.error);return data as T;
}
export const catalogue=()=>commerceRequest<{shops:CommerceShop[];listings:CommerceListing[]}>('catalogue',{nicheId:'coins'});
export const orders=()=>commerceRequest<{orders:CommerceOrder[]}>('orders');
export const enquire=(shopId:string,input:AcquisitionInput,photos:{base64:string;type:string}[])=>commerceRequest<{id:string;photoWarning:string}>('enquire',{shopId,input,photos});
export function checkoutIdentity(userId:string,lines:BasketLine[]):string{
 const key='swish-commerce-checkout:'+userId+':coins',fingerprint=JSON.stringify([...lines].sort((a,b)=>a.listingId.localeCompare(b.listingId)));
 const stored=localStorage.getItem(key);
 if(stored){const row=JSON.parse(stored);if(row.fingerprint===fingerprint&&typeof row.id==='string')return row.id;}
 const id=crypto.randomUUID();localStorage.setItem(key,JSON.stringify({fingerprint,id}));return id;
}
export const clearCheckoutIdentity=(userId:string)=>localStorage.removeItem('swish-commerce-checkout:'+userId+':coins');
