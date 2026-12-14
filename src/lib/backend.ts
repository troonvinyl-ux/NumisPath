/** Verified from authoritative SwishWeb-v2 source. No replacement backend is provisioned. */
export const SHARED_BACKEND_URL = 'https://iwgaqieyoahmcjfziwga.backend.onspace.ai';
export const BACKEND_STATUS = 'awaiting-existing-project-attachment' as const;
export const VERIFIED_CONTRACTS = {
 inventoryView: 'swish_inventory_canonical_rows', inventoryCounts: 'swish_inventory_tab_counts', tenantTable: 'tenants', identify: 'swish-identify',
};
// Do not perform requests until the existing backend attachment, module scope,
// entitlements, tenant/RLS permissions and browser origin are verified.
// Do not create local inventory identities or mock private financial data.
