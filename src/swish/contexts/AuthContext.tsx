// NumisPath already verified this same SWISH account and module.
import {useAccount} from '@/contexts/AccountContext';
export function useAuth(){const a=useAccount();return {user:a.session?.user??null,session:a.session,loading:a.loading,isPlatformOwner:a.scope?.owner===true&&!a.scope.collector,connectionStatus:a.error?'error':'connected'};}
