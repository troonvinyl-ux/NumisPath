import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useCoinWorker } from '@/hooks/useCoinWorker';
import { MAX_FROZEN_HOOVER_PHOTOS, type FrozenHooverItem } from '@/types/frozenHoover';

/** Sequential jobs keep only one full-resolution photograph in flight. */
export function useFrozenHooverBatch() {
 const worker = useCoinWorker(), epoch = useRef(0);
 const [items, setItems] = useState<FrozenHooverItem[]>([]);
 const [selectedId, select] = useState(''), [isProcessing, setProcessing] = useState(false);
 useEffect(() => () => { epoch.current++; }, []);
 const cancel = useCallback(() => {
  epoch.current++; worker.cancel(); setProcessing(false);
  setItems(rows => rows.map(row => row.status === 'queued' || row.status === 'processing' ? { ...row, status: 'cancelled' } : row));
  toast.info('Batch cancelled. Completed cutouts are retained.');
 }, [worker.cancel]);
 const start = useCallback(async (files: File[]) => {
  if (!files.length) return;
  if (files.length > MAX_FROZEN_HOOVER_PHOTOS) { toast.error('Choose up to eight original photographs per batch.'); return; }
  const token = ++epoch.current;
  worker.cancel(); setProcessing(true); select('');
  const queue: FrozenHooverItem[] = files.map((file, index) => ({ id: `${token}:${index}`, name: file.name, status: 'queued' }));
  setItems(queue);
  let ready = 0;
  const update = (id: string, patch: Partial<FrozenHooverItem>) => setItems(rows => rows.map(row => row.id === id ? { ...row, ...patch } : row));
  for (let index = 0; index < files.length; index++) {
   if (epoch.current !== token) return;
   const row = queue[index]; update(row.id, { status: 'processing' });
   try {
    const result = await worker.processWithTiming(files[index]);
    if (epoch.current !== token) return;
    update(row.id, { status: 'ready', ...result });
    if (ready++ === 0) select(row.id);
   } catch (error) {
    if (epoch.current !== token) return;
    update(row.id, { status: 'error', error: error instanceof Error ? error.message : 'Photo processing failed.' });
   }
  }
  if (epoch.current !== token) return;
  setProcessing(false);
  if (ready === files.length) toast.success(`${ready} cutout${ready === 1 ? '' : 's'} ready for inspection.`);
  else toast.warning(`${ready} of ${files.length} cutouts ready. Review the individual photo errors.`);
 }, [worker.cancel, worker.processWithTiming]);
 return { items, selectedId, select, start, cancel, isProcessing };
}
