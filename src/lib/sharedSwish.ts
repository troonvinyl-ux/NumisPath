/** NumisPath deliberately uses SWISH's existing public/RLS-protected backend. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SHARED_BACKEND_URL } from '@/lib/backend';
const publicKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
let instance: SupabaseClient | null = null;
export function getSharedClient(): SupabaseClient | null {
  if (!publicKey) return null;
  if (!instance) instance = createClient(SHARED_BACKEND_URL, publicKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'swish_auth' },
  });
  return instance;
}
export function requireSharedClient(): SupabaseClient {
  const client = getSharedClient();
  if (!client) throw new Error('Existing SWISH OnSpace public key is not configured. Attach the existing project and set VITE_SUPABASE_ANON_KEY (anon/public only).');
  return client;
}
export const COIN_NICHE = 'coins' as const;
// Must match the production coin niche in SwishWeb-v2/src/lib/niche.ts.
// Include only coin/numismatic specialists, not adjacent jewellery or artifacts.
export const COIN_SPECIALISTS = ['coins', 'coins_uk', 'coins_world', 'coins_currency', 'numismatic', 'islamic_silver', 'banknotes', 'gold', 'silver'] as const;
export interface CoinAccess { userId: string; tenantId: string }
function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export async function requireCoinAccess(client: SupabaseClient): Promise<CoinAccess> {
  const sessionResult = await client.auth.getSession();
  const session = sessionResult.data.session;
  if (sessionResult.error || !session?.user.id || !session.access_token) throw new Error('Sign in with your existing SWISH account.');
  const userId = session.user.id;
  const tenant = await client.from('tenants').select('id').order('created_at', { ascending: true }).limit(1).maybeSingle();
  if (tenant.error) throw new Error('Could not resolve your existing SWISH tenant: ' + tenant.error.message);
  if (!tenant.data?.id) throw new Error('No authorised SWISH workspace was found.');
  const tenantId = String(tenant.data.id);
  const entitlement = await client.functions.invoke('swish-check-subscription', {
    body: { tenantId }, headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (entitlement.error) throw new Error('Coin entitlements could not be verified: ' + entitlement.error.message);
  const membership = asRecord(entitlement.data);
  if (typeof membership.subscribed !== 'boolean') throw new Error('SWISH membership response was incomplete.');
  let owner = membership.is_platform_owner === true;
  if (typeof membership.is_platform_owner !== 'boolean') {
    const role = await client.rpc('swish_is_platform_owner');
    if (role.error) throw new Error('Platform role could not be verified.');
    owner = role.data === true;
  }
  if (!owner && !(membership.subscribed && Array.isArray(membership.niche_entitlements) && membership.niche_entitlements.includes(COIN_NICHE))) {
    throw new Error('Your account has no verified SWISH coin-module entitlement.');
  }
  const scope = await client.rpc('swish_current_module');
  if (scope.error) throw new Error('Current SWISH module could not be verified.');
  const active = asRecord(scope.data);
  if (active.tenant_id !== tenantId || active.niche_id !== COIN_NICHE) {
    const opened = await client.rpc('swish_open_module', { p_tenant_id: tenantId, p_niche_id: COIN_NICHE });
    if (opened.error || opened.data !== true) throw new Error('SWISH did not authorise coin module access.');
  }
  const readback = await client.rpc('swish_current_module');
  const current = asRecord(readback.data);
  if (readback.error || current.tenant_id !== tenantId || current.niche_id !== COIN_NICHE)
    throw new Error('SWISH coin-module authorisation changed. Reopen your workspace.');
  const after = await client.auth.getSession();
  if (after.error || after.data.session?.user.id !== userId) throw new Error('SWISH authentication changed while checking access.');
  return { userId, tenantId };
}
export async function readCoinCollection(client: SupabaseClient) {
  const { tenantId } = await requireCoinAccess(client);
  const countReply = await client.rpc('swish_inventory_tab_counts', { p_tenant_id: tenantId, p_niche_id: COIN_NICHE });
  if (countReply.error) throw new Error('Canonical SWISH count read failed: ' + countReply.error.message);
  const counts = asRecord(countReply.data);
  const total = counts.total;
  if (!Number.isSafeInteger(total) || Number(total) < 0) throw new Error('Canonical inventory counts are invalid.');
  const rows: Array<Record<string, unknown>> = [];
  for (let offset = 0; offset <= 50000; offset += 200) {
    const reply = await client.from('swish_inventory_canonical_rows').select('*')
      .eq('tenant_id', tenantId).in('specialist_id', [...COIN_SPECIALISTS])
      .order('sort_at', { ascending: false }).order('item_id', { ascending: true })
      .range(offset, offset + 199);
    if (reply.error) throw new Error('Canonical SWISH coin read failed: ' + reply.error.message);
    const page = (reply.data || []) as Array<Record<string, unknown>>;
    rows.push(...page);
    if (page.length < 200) break;
  }
  if (rows.length !== Number(total)) throw new Error('SWISH coin counts did not reconcile. No empty collection was inferred.');
  const seen = new Set<string>();
  const entries = rows.map(row => {
    const item = asRecord(row.item);
    const id = String(row.item_id || item.id || '');
    if (!id || seen.has(id) || (item.tenant_id && item.tenant_id !== tenantId) || !COIN_SPECIALISTS.includes(String(row.specialist_id || item.specialist_id) as typeof COIN_SPECIALISTS[number])) throw new Error('Coin record scope or identity is inconsistent.');
    seen.add(id);
    return { id, tab: String(row.inventory_tab || ''), item, listing: asRecord(row.listing), sortAt: String(row.sort_at || item.created_at || '') };
  });
  const expected = ['stock','draft','live','sold','archived'] as const;
  if (expected.some(key => !Number.isSafeInteger(counts[key]) || entries.filter(x => x.tab === key).length !== counts[key])) throw new Error('SWISH coin tab totals did not reconcile.');
  const readback = await client.rpc('swish_inventory_tab_counts', { p_tenant_id: tenantId, p_niche_id: COIN_NICHE });
  if (readback.error || (counts.revision && asRecord(readback.data).revision !== counts.revision)) throw new Error('Collection changed during loading; refresh to retry.');
  await requireCoinAccess(client);
  return { entries, counts, tenantId };
}
