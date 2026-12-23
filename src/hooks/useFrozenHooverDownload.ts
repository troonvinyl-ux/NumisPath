import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { exportExactCutoutBlob } from '@/lib/pixelhoover/frozenHooverExport';
import type { ExactCutoutResult } from '@/lib/pixelhoover/frozenCoinEngine';
export function useFrozenHooverDownload() {
 const mounted = useRef(true), pending = useRef(false);
 const urls = useRef(new Map<string, ReturnType<typeof setTimeout>>());
 const [isExporting, setExporting] = useState(false), [error, setError] = useState('');
 useEffect(() => {
  mounted.current = true;
  return () => { mounted.current = false; urls.current.forEach((timer, url) => { clearTimeout(timer); URL.revokeObjectURL(url); }); urls.current.clear(); };
 }, []);
 const save = useCallback(async (cutout: ExactCutoutResult) => {
  if (pending.current) return;
  pending.current = true; setExporting(true); setError('');
  try {
   const blob = await exportExactCutoutBlob(cutout);
   if (!mounted.current) return;
   const url = URL.createObjectURL(blob), anchor = document.createElement('a');
   const timer = setTimeout(() => { URL.revokeObjectURL(url); urls.current.delete(url); }, 1000);
   urls.current.set(url, timer);
   anchor.href = url; anchor.download = cutout.imageId.replace(/\.[^.]+$/, '') + '-transparent.png';
   document.body.appendChild(anchor); anchor.click(); anchor.remove();
   toast.success('Transparent PNG download started.');
  } catch (failure) {
   if (mounted.current) { const message = failure instanceof Error ? failure.message : 'Download failed.'; setError(message); toast.error(message); }
  } finally { pending.current = false; if (mounted.current) setExporting(false); }
 }, []);
 return { save, isExporting, error };
}
