import { createClient } from '@supabase/supabase-js';
export const SHARED_BACKEND_URL = 'https://iwgaqieyoahmcjfziwga.backend.onspace.ai';
export const BACKEND_STATUS = 'configured-runtime-unverified' as const;
export const VERIFIED_CONTRACTS = { inventoryView: 'swish_inventory_canonical_rows', inventoryCounts: 'swish_inventory_tab_counts', tenantTable: 'tenants', identify: 'swish-identify' };
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export function getBackend() {
 if (import.meta.env.VITE_SUPABASE_URL !== SHARED_BACKEND_URL) throw new Error('SWISH backend mismatch');
 const payload = JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
 if(payload.role !== 'anon' || payload.ref !== new URL(SHARED_BACKEND_URL).hostname.split('.')[0] || payload.exp * 1000 <= Date.now()) throw new Error('Invalid SWISH public key');
 return client ??= createClient(SHARED_BACKEND_URL,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'numispath_auth'}});
}
let client: ReturnType<typeof createClient> | undefined;
