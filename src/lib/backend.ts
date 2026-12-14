import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Verified from authoritative SwishWeb-v2 source. No replacement backend is provisioned. */
export const SHARED_BACKEND_URL = 'https://iwgaqieyoahmcjfziwga.backend.onspace.ai';
export const BACKEND_STATUS = 'configured-live-verification-pending' as const;
export function browserSessionStorageAvailable(){try{const key='numispath-storage-probe';localStorage.setItem(key,'1');const ok=localStorage.getItem(key)==='1';localStorage.removeItem(key);return ok;}catch{return false;}}
export const VERIFIED_CONTRACTS = {
 inventoryView: 'swish_inventory_canonical_rows', inventoryCounts: 'swish_inventory_tab_counts', tenantTable: 'tenants', identify: 'swish-identify',
};
let backend: SupabaseClient | null = null;

/** Connect only to the existing SWISH project; never provision another backend. */
export function getBackend(): SupabaseClient {
 if (backend) return backend;
 // The builder can inject another project's default .env. Never connect to
 // that project; accept only the public key from the known SWISH backend.
 const compiled='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpYXQiOjE3ODkwNjM4MTgsImV4cCI6MjEwNDQyMzgxOCwicmVmIjoiaXdnYXFpZXlvYWhtY2pmeml3Z2EiLCJyb2xlIjoiYW5vbiIsImlzcyI6Im9uc3BhY2UifQ.cioQ38guPLFAbl3x48mUaJcMSxU5IpZn7-H-JhtvXJc';
 const valid=(candidate:string)=>{try{const parts=candidate.split('.');if(parts.length!==3)return false;const encoded=parts[1].replace(/-/g,'+').replace(/_/g,'/');const claims=JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length/4)*4,'=')));return claims.role==='anon'&&claims.ref==='iwgaqieyoahmcjfziwga'&&typeof claims.exp==='number'&&claims.exp*1000>Date.now();}catch{return false;}};
 const key=[import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()||'',compiled].find(valid);
 if(!key)throw new Error('No valid SWISH public backend key is configured.');
 backend = createClient(SHARED_BACKEND_URL, key, {
  auth: {
   persistSession: true,
   autoRefreshToken: true,
   detectSessionInUrl: true,
   storageKey: 'swish_auth',
  },
 });
 return backend;
}

// Inventory requests remain gated until module scope, entitlements, tenant/RLS
// permissions and browser origin are verified. Authentication does not bypass RLS.
// Do not create local inventory identities or mock private financial data.
