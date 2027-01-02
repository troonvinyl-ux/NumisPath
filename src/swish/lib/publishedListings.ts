import {listingTab,LISTING_TABS} from './listingPresentation';
export const PUBLISHED_LISTING_TABS=LISTING_TABS.filter(tab=>tab.id!=='draft');
export function publishedListing(row:Record<string,unknown>){return /^\d{6,20}$/.test(String(row.external_listing_id??'').trim())&&listingTab(row)!=='draft';}
