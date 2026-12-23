import { useSyncExternalStore } from 'react';
const subscribe=(notify:()=>void)=>{window.addEventListener('online',notify);window.addEventListener('offline',notify);return()=>{window.removeEventListener('online',notify);window.removeEventListener('offline',notify);};};
/** Browser connectivity is advisory; request failures still retain React Query's last data. */
export function useOnlineStatus(){return useSyncExternalStore(subscribe,()=>navigator.onLine,()=>true);}
