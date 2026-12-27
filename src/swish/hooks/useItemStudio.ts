import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@swish/contexts/AuthContext';
import { useCurrentTenantId } from '@swish/hooks/useCurrentTenantId';
import { prepareItemStudioPhoto } from '@swish/lib/itemStudio';
import { getActiveNicheId } from '@swish/lib/niche';
export function useItemStudio(item: Record<string, unknown> | null) {
  const { user } = useAuth(), { tenantId } = useCurrentTenantId(), qc = useQueryClient();
  const controller = useRef<AbortController | null>(null), mounted = useRef(false), locked = useRef(false);
  const scope = `${user?.id}:${tenantId}:${getActiveNicheId()}:${item?.id}`, current = useRef(scope); current.current = scope;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort(); }; }, []);
  useEffect(() => () => controller.current?.abort(), [scope]);
  const mutation = useMutation({
    mutationFn: async ({ original, force = false }: { original: string; force?: boolean }) => {
      if (!user || !tenantId || !item || item.tenant_id !== tenantId) throw new Error('Your verified item workspace is not ready.');
      if (locked.current) throw new Error('Photo preparation is already in progress.');
      locked.current = true;
      const flight = new AbortController(); controller.current = flight;
      const timer = setTimeout(() => flight.abort(), 150_000);
      return prepareItemStudioPhoto({ userId: user.id, tenantId, itemId: String(item.id), original, signal: flight.signal, force }).finally(() => { clearTimeout(timer); locked.current = false; });
    },
    onSuccess: () => { if (!mounted.current || current.current !== scope) return; void qc.invalidateQueries({ queryKey: ['items'] }); toast.success(getActiveNicheId() === 'coins' ? 'NumisEdge transparent PNG saved. Originals and live eBay listings are unchanged.' : 'Prepared photo saved. Originals and live listings are unchanged.'); },
    onError: (error: Error) => { if (mounted.current && current.current === scope) toast.error(error.message); },
  });
  return { ...mutation, cancel: () => controller.current?.abort() };
}
