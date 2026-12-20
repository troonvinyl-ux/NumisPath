import { cpSync,readFileSync,writeFileSync,readdirSync,mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** Add only NumisPath-specific routes to the generated release. All existing seller routes remain. */
export function applyCollectorPortal(root,source,edit,replaceOnce){
 const portal=join(source,'src','collector');
 mkdirSync(portal,{recursive:true});
 cpSync(join(root,'src'),portal,{recursive:true});
 cpSync(join(root,'public','numisedge-learning-config.json'),join(source,'public','numisedge-learning-config.json'));
 function namespace(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
   const path=join(dir,entry.name);
   if(entry.isDirectory())namespace(path);
   else if(/\.(?:tsx?|mjs)$/.test(entry.name))writeFileSync(path,readFileSync(path,'utf8').replaceAll("'@/","'@/collector/").replaceAll('"@/','"@/collector/'));
  }
 }
 namespace(portal);
 // The release uses the existing pinned backend singleton, not the prototype's standalone client.
 writeFileSync(join(portal,'lib','backend.ts'),`import {getSupabaseClient,getSupabaseClientAsync,BACKEND_URL} from '@/lib/supabase';
 import type {SupabaseClient} from '@supabase/supabase-js';
 export const SHARED_BACKEND_URL=BACKEND_URL;
 export const BACKEND_STATUS='configured-live-verification-pending' as const;
 export function getBackend():SupabaseClient{const client=getSupabaseClient();if(!client)throw new Error('Shared backend is not connected yet.');return client;}
 export async function getBackendAsync():Promise<SupabaseClient>{const client=await getSupabaseClientAsync();if(!client)throw new Error('Shared backend is not connected yet.');return client;}
 `);
 // Keep the approved collector style scoped to that portal. Do not override seller/scanner CSS.
 const css=readFileSync(join(root,'src','index.css'),'utf8');
 const classes=css.slice(css.indexOf('@layer components')).replace(/^@layer components \{\s*/,'').split('\n}\n')[0];
 const scoped=classes.replace(/^\./gm,'.numis-collector .');
 writeFileSync(join(portal,'portal.css'),scoped+'\n.numis-collector .skip-link{position:fixed;top:8px;left:8px;z-index:1100;padding:10px;color:inherit;background:hsl(var(--background));transform:translateY(-200%)}.numis-collector .skip-link:focus{transform:none}.numis-collector .coin-photo-surface{background:#000}\n');
 writeFileSync(join(portal,'Entry.tsx'),`import {useQuery} from '@tanstack/react-query';
 import type {User} from '@supabase/supabase-js';
 import {CollectorPortal} from './App';
 import {collectorMembership} from './lib/collectorAccess';
 import {getBackend} from './lib/backend';
 import './portal.css';
 export function useCollectorRoute(user:User|null|undefined){
  return useQuery({queryKey:['numispath-release-collector',user?.id],enabled:!!user,retry:false,staleTime:30000,queryFn:async()=>{
   if(!user)return false;
   const sb=getBackend(),response=await sb.rpc('swish_numis_collector_account');
   if(response.error){
    if(response.error.code==='PGRST202'&&user.user_metadata?.registration_source!=='numispath')return false;
    throw new Error(response.error.message);
   }
   return collectorMembership(response.data)!==null;
  }});
 }
 export default function CollectorEntry(){return <div className="numis-collector min-h-screen"><CollectorPortal/></div>;}
 `);
 // The existing local collection preview imports ExcelJS, which the pinned SWISH web app does not use.
 edit('package.json',s=>{const pkg=JSON.parse(s);pkg.dependencies.exceljs=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).dependencies.exceljs;return JSON.stringify(pkg,null,2)+'\n';});
 // PKCE only for this website profile; no upstream repository or native auth code changes.
 edit('src/lib/supabase.ts',s=>replaceOnce(s,'      detectSessionInUrl: true,','      detectSessionInUrl: true,\n      flowType: "pkce",','NumisPath verified email callback'));
 edit('src/App.tsx',s=>{
  s="import CollectorEntry, {useCollectorRoute} from '@/collector/Entry';\n"+s;
  s=replaceOnce(s,'  const tenant=useCurrentTenantId();','  const tenant=useCurrentTenantId();\n  const collector=useCollectorRoute(user);','collector routing');
  s=replaceOnce(s,"  if (connectionStatus === 'initialising' ||",`  if (location.pathname === '/admin/numisedge-lab' || /^\\/(?:register|login|forgot-password|reset-password|auth\\/(?:callback|recovery)|transfer|privacy|terms|support|tools|status|live)(?:\\/|$)/.test(location.pathname)) return <CollectorEntry />;
  if (connectionStatus === 'initialising' ||` ,'early registration and recovery routes');
  s=replaceOnce(s,"  if (!user) return <LoginPage />;",`  if (!user && location.pathname === '/') return <CollectorEntry />;
  if (!user) return <LoginPage />;
  if (collector.isPending) return <div role="status" className="p-8">Verifying coin membership…</div>;
  if (collector.isError) return <main className="p-8" role="alert"><p>Could not verify your NumisPath membership.</p><button className="btn-secondary" onClick={()=>void collector.refetch()}>Retry membership</button><a className="ml-4 text-primary" href="/login">Account access</a></main>;
  if (collector.data === true) {
   return /^\\/app(?:\\/|$)/.test(location.pathname) ? <CollectorEntry /> : <Navigate to="/app" replace />;
  }`,'free collector routes');
  return s;
 });
 // The pinned seller login remains a fallback for deep links and old sessions, with a clear free signup link instead of legacy commercial signup.
 edit('src/pages/LoginPage.tsx',s=>replaceOnce(s,"onClick={() => setMode('signup')}","onClick={() => { window.location.assign('/register'); }}",'free signup entry').replace('Create account</button>','Register free</button>'));
}

