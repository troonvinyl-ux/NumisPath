// SWISH Commerce contracts: a channel refers to canonical inventory; never another physical item.
export type CommerceFeature='retail'|'acquisition'|'marketplace'|'wanted'|'consignment'|'exchanges';
export interface CommerceShop {id:string;name:string;niche_id:string;payment_mode:'disabled'|'sandbox'|'live';terms_url:string|null;return_policy:string;shipping_policy:string;features:Partial<Record<CommerceFeature,boolean>>;tenant_id?:string;published?:boolean}
export interface CommerceItem {title:string;description:string;photos:string[];condition:string;conditionNotes:string;identificationSource:string;identificationConfidence:number;attributes:Record<string,string|number|null>}
export interface CommerceListing {id:string;shop_id:string;niche_id:string;price_pence:number;shipping_pence:number;available:number;item:CommerceItem;seller_type:'first_party';seller_name:string}
export interface BasketLine {listingId:string;quantity:number}
export interface CommerceOrder {id:string;shop_id:string;status:string;total_pence:number;sandbox:boolean;created_at:string;stripe_session_id:string|null;tracking_number:string|null;dispatched_at:string|null;refund_pence:number}
export interface AcquisitionInput {name:string;email:string;description:string;location:string;collectionSize:string;method:'purchase'|'consignment'|'self_sell';consent:boolean}
export interface CommercialRules {freeCommissionBps:number;premiumCommissionBps:number;processingBps:number;processingFixedPence:number;minimumCommissionPence:number;listingFeePence:number;vatTreatment:string}
export function moneyPence(value:string):number {if(!/^\d+(\.\d{1,2})?$/.test(value.trim()))throw new Error('Enter a positive amount with at most two decimal places.');const [whole,decimal='']=value.trim().split('.');const p=Number(whole)*100+Number(decimal.padEnd(2,'0'));if(!Number.isSafeInteger(p)||p>100000000)throw new Error('Amount exceeds the supported limit.');return p;}
export function formatCommerceMoney(pence:number):string{return `£${(pence/100).toFixed(2)}`;}
/** Preview only. Future marketplace checkout must recompute using trusted verified subscription rules. */
export function proceedsQuote(pricePence:number,shippingPence:number,premium:boolean,rules:CommercialRules){const commission=Math.max(rules.minimumCommissionPence,Math.round(pricePence*(premium?rules.premiumCommissionBps:rules.freeCommissionBps)/10000));const processing=Math.round((pricePence+shippingPence)*rules.processingBps/10000)+rules.processingFixedPence;return {commissionPence:commission,processingPence:processing,proceedsPence:pricePence+shippingPence-commission-processing-rules.listingFeePence,vatTreatment:rules.vatTreatment};}
export function basketTotal(lines:BasketLine[],catalogue:CommerceListing[]):number{return lines.reduce((sum,line)=>{const row=catalogue.find(entry=>entry.id===line.listingId);if(!row||!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>row.available)throw new Error('Basket stock changed. Review the shop.');return sum+line.quantity*(row.price_pence+row.shipping_pence);},0);}
// Later milestones have contracts, not activated screens/tables or fabricated transactions.
export interface CommerceChannelLink {itemId:string;tenantId:string;nicheId:string;channel:'retail'|'marketplace'|'ebay';externalListingId?:string}
export interface WantedCriteria {nicheId:string;attributes:Record<string,string[]>;maxBudgetPence?:number;publicOptIn:boolean}
export interface ItemPassportTransfer {itemId:string;orderId:string;buyerId:string;consentedFields:string[]}
export interface CollectionObjective {nicheId:string;sourceReference:string;requiredKeys:string[]}
