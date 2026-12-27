import { getBackend } from '@/lib/backend';
import { verifyScope,type Scope } from '@/lib/sharedCoins';
import type { EngineState } from '@/types/opportunities';
import { DEFAULT_CONFIG } from '@/lib/opportunities/rules';
export async function opportunityAccess(scope:Scope){await verifyScope(scope);const result=await getBackend().rpc('swish_can_manage_memberships',{p_tenant_id:scope.tenantId}).abortSignal(AbortSignal.timeout(12000));if(result.error)throw new Error('Administrator verification unavailable: '+result.error.message);return result.data===true;}
export async function readOpportunityState(scope:Scope):Promise<{state:EngineState;durable:boolean;reason:string;revision:number}>{
 if(!await opportunityAccess(scope))throw new Error('Opportunities is restricted to authorised SWISH tenant administrators.');
 const result=await getBackend().from('numispath_opportunity_workspaces').select('state,revision').eq('tenant_id',scope.tenantId).eq('user_id',scope.userId).maybeSingle();
 if(result.error){if(['PGRST205','42P01'].includes(result.error.code))return {state:{lots:[],reports:[],config:DEFAULT_CONFIG,notifications:[]},durable:false,revision:0,reason:'Shared SWISH additive migration not applied. Changes remain in this browser session only; export before leaving.'};throw new Error(result.error.message);}
 const state=result.data?.state as EngineState|undefined;
 return {state:state||{lots:[],reports:[],config:DEFAULT_CONFIG,notifications:[]},durable:true,revision:Number(result.data?.revision||0),reason:''};
}
export async function persistOpportunityState(scope:Scope,state:EngineState,revision:number){
 if(!await opportunityAccess(scope))throw new Error('Administrator access required.');
 if(new TextEncoder().encode(JSON.stringify(state)).byteLength>9_000_000)throw new Error('Workspace exceeds the shared save limit. Export and remove large photo uploads before saving.');
 const result=await getBackend().rpc('numispath_save_opportunity_workspace',{p_tenant_id:scope.tenantId,p_state:state,p_revision:revision});
 if(result.error)throw new Error('Workspace was not saved: '+result.error.message);await verifyScope(scope);return Number(result.data);
}
