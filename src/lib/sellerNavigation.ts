/** Same-origin document; no session token or tenant is placed in a URL. */
export const sellerHref=(path='/ebay')=>'/seller.html#'+path;
export const sellCoinHref=(id:string)=>sellerHref('/sell/'+encodeURIComponent(id));
