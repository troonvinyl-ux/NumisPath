import {useAccount} from '@/contexts/AccountContext';
export function useCurrentTenantId(){const a=useAccount();return {tenantId:a.scope?.tenantId??null,isLoading:a.workspaceLoading,error:a.workspaceError?new Error(a.workspaceError):null,refetch:a.retryWorkspace};}
