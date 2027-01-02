import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useTable } from '@swish/hooks/useSupabaseQuery';
import { useCurrentTenantId } from '@swish/hooks/useCurrentTenantId';
import { getActiveNicheId, getSpecialistIdsForNiche } from '@swish/lib/niche';
import { listingTab } from '@swish/lib/listingPresentation';
import {PUBLISHED_LISTING_TABS,publishedListing} from '@swish/lib/publishedListings';
import { describeBackendFailure } from '@swish/lib/backendAvailability';
import { savedListingOptions } from '@swish/lib/savedInventory';
export function useListingCollection() {
  const tenant = useCurrentTenantId(), nicheId = getActiveNicheId(), [params, setParams] = useSearchParams();
  const tab = PUBLISHED_LISTING_TABS.find(entry => entry.id === params.get('tab'))?.id || 'all', search = params.get('search') || '';
  const query = useTable('listings', {...savedListingOptions(tenant.tenantId, getSpecialistIdsForNiche(nicheId)),notNull:['external_listing_id']});
  const rows = useMemo(() => {
    return (query.data || []).filter(publishedListing);
  }, [query.data]);
  const counts = useMemo(() => Object.fromEntries(PUBLISHED_LISTING_TABS.map(entry => [entry.id, entry.id === 'all' ? rows.length : rows.filter(row => listingTab(row) === entry.id).length])), [rows]);
  const visible = useMemo(() => rows.filter(row => (tab === 'all' || listingTab(row) === tab) && `${row.title || ''} ${row.external_listing_id || ''}`.toLowerCase().includes(search.toLowerCase().trim())), [rows, tab, search]);
  const change = (key: string, value: string) => { const next = new URLSearchParams(params); if (value && value !== 'all') next.set(key, value); else next.delete(key); setParams(next, { replace: true }); };
  const refresh = async () => { const result = tenant.tenantId ? await query.refetch() : await tenant.refetch(); if (result.error) toast.error(describeBackendFailure(result.error)); else toast.success('Saved listings refreshed. No eBay listing was submitted.'); };
  return { visible, counts, tab, search, change, refresh, tenantId: tenant.tenantId, nicheId, loading: tenant.isLoading || query.isLoading, refreshing: query.isFetching, error: tenant.error || query.error };
}
