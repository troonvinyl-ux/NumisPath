import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Verified from authoritative SwishWeb-v2 source. No replacement backend is provisioned. */
export const SHARED_BACKEND_URL = 'https://iwgaqieyoahmcjfziwga.backend.onspace.ai';
export const BACKEND_STATUS = 'configured-live-verification-pending' as const;
export const VERIFIED_CONTRACTS = {
 inventoryView: 'swish_inventory_canonical_rows', inventoryCounts: 'swish_inventory_tab_counts', tenantTable: 'tenants', identify: 'swish-identify',
};
let backend: SupabaseClient | null = null;

/** Connect only to the existing SWISH project; never provision another backend. */
export function getBackend(): SupabaseClient {
 if (backend) return backend;
 const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
 if (configuredUrl && configuredUrl.replace(/\/+$/, '') !== SHARED_BACKEND_URL) {
  throw new Error('NumisPath must use the existing SWISH backend URL.');
 }
 const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpYXQiOjE3ODkwNjM4MTgsImV4cCI6MjEwNDQyMzgxOCwicmVmIjoiaXdnYXFpZXlvYWhtY2pmeml3Z2EiLCJyb2xlIjoiYW5vbiIsImlzcyI6Im9uc3BhY2UifQ.cioQ38guPLFAbl3x48mUaJcMSxU5IpZn7-H-JhtvXJc';
 if (!key) {
  throw new Error('Configure VITE_SUPABASE_ANON_KEY with the existing SWISH public/anon key. Never use a service-role key.');
 }
 if (!key.startsWith('sb_publishable_')) {
  const parts = key.split('.');
  if (parts.length !== 3) throw new Error('The SWISH public/anon key is not valid.');
  const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const claims: unknown = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')));
  if (!claims || typeof claims !== 'object' || !('role' in claims) || claims.role !== 'anon') {
   throw new Error('Only a public/anon backend key is permitted in NumisPath.');
  }
  if (!('ref' in claims) || claims.ref !== 'iwgaqieyoahmcjfziwga' || !('exp' in claims) || typeof claims.exp !== 'number' || claims.exp * 1000 <= Date.now()) {
   throw new Error('The public key must belong to the existing SWISH project.');
  }
 }
 backend = createClient(SHARED_BACKEND_URL, key, {
  auth: {
   persistSession: true,
   autoRefreshToken: true,
   detectSessionInUrl: true,
   flowType: 'pkce',
   storageKey: 'swish_auth',
  },
 });
 return backend;
}

// Inventory requests remain gated until module scope, entitlements, tenant/RLS
// permissions and browser origin are verified. Authentication does not bypass RLS.
// Do not create local inventory identities or mock private financial data.


export async function getBackendAsync():Promise<SupabaseClient>{return getBackend();}
