/** Canonical inventory projection and count contract reused from SwishWeb-v2.
 * Source: src/lib/inventoryNative.ts. One item remains one permanent record. */
export type CanonicalTab = 'stock' | 'draft' | 'live' | 'sold';
export interface CanonicalCounts {
  total: number; units: number; stock: number; draft: number; live: number;
  sold: number; archived: number; liveListings: number; revision?: string;
}
export interface InventoryEntry {
  id: string;
  tab: CanonicalTab | 'archived';
  item: Record<string, unknown>;
  listing: Record<string, unknown> | null;
  sortAt: string;
}
const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown): string => typeof value === 'string' ? value : '';

export function parseCanonicalCounts(value: unknown): CanonicalCounts {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('SWISH could not verify canonical inventory counts.');
  const data = value as Record<string, unknown>;
  const count = (key: string) => {
    const n = data[key];
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) throw new Error('Canonical inventory count contract was not confirmed.');
    return n;
  };
  const counts: CanonicalCounts = {
    total: count('total'), units: count('units'), stock: count('stock'), draft: count('draft'),
    live: count('live'), sold: count('sold'), archived: count('archived'), liveListings: count('live_listings'),
  };
  if (counts.stock + counts.draft + counts.live + counts.sold + counts.archived !== counts.total)
    throw new Error('Canonical inventory categories do not reconcile. Refresh inventory.');
  if (data.revision !== undefined) {
    if (typeof data.revision !== 'string' || !/^[a-f0-9]{32}$/.test(data.revision))
      throw new Error('Canonical inventory revision was not confirmed.');
    counts.revision = data.revision;
  }
  if (data.status_counts !== undefined) {
    if (!data.status_counts || typeof data.status_counts !== 'object' || Array.isArray(data.status_counts))
      throw new Error('Canonical stock-status counts are invalid.');
    const values = Object.values(data.status_counts);
    if (values.some(v => typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) ||
        (values as number[]).reduce((sum, n) => sum + n, 0) !== counts.total)
      throw new Error('Canonical stock-status totals do not reconcile.');
  }
  return counts;
}

/** A projection selects an optional eBay listing; it never creates another item. */
export function projectInventoryRows(data: unknown[], tenantId: string, specialists: readonly string[]): InventoryEntry[] {
  const seen = new Set<string>();
  return data.map(value => {
    const row = object(value), item = object(row.item), listing = row.listing == null ? null : object(row.listing);
    const id = text(row.item_id || item.id), tab = row.inventory_tab;
    if (!id || !['stock', 'draft', 'live', 'sold', 'archived'].includes(String(tab)) ||
        !specialists.includes(String(row.specialist_id || item.specialist_id)) ||
        (item.id && item.id !== id) || (item.tenant_id && item.tenant_id !== tenantId) ||
        (listing && (!listing.id || (listing.item_id && listing.item_id !== id) ||
          (listing.tenant_id && listing.tenant_id !== tenantId))) || seen.has(id))
      throw new Error('SWISH inventory projection is inconsistent. Refresh instead of counting duplicates.');
    seen.add(id);
    return { id, tab: tab as InventoryEntry['tab'], item: { ...item, id }, listing,
      sortAt: text(row.sort_at || item.created_at) };
  });
}

export function inventoryCountsInView(entries: readonly InventoryEntry[]) {
  const counts: Record<CanonicalTab | 'archived', number> = { stock: 0, draft: 0, live: 0, sold: 0, archived: 0 };
  entries.forEach(entry => { counts[entry.tab] += 1; });
  return counts;
}
