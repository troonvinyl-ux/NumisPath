import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyCollectorPortal} from '../apply-collector-portal.mjs';
const root=new URL('../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const helper=new URL('src/lib/collectorAccess.ts',root);
const {collectorMembership}=Number(process.versions.node.split('.')[0])>=22 ? await import(helper.href) : await (async()=>{
 const ts=(await import('typescript')).default;
 const code=ts.transpileModule(read('src/lib/collectorAccess.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
})();
const fixture=()=>({status:'ready',collector:{application:'NumisPath',registration_source:'numispath',niche_id:'coins',membership:'free_collector',tenant_id:'server-tenant',collection_limit:250,collection_used:0,enabled:true,premium_entitlement:false,ebay_selling_entitlement:false,administrator:false}});
test('collector response carries server capacity and no implied selling rights',()=>{
 assert.deepEqual(collectorMembership(fixture()),{tenantId:'server-tenant',limit:250,used:0,premium:false,ebaySelling:false});
 const existing={status:'existing_account',collector:null,action:'use_existing_swish_membership'};
 assert.equal(collectorMembership(existing),null);
});
test('disabled, malformed, wrong niche and forged admin collector memberships fail closed',()=>{
 for(const patch of [{enabled:false},{niche_id:'tech'},{administrator:true},{collection_limit:0},{tenant_id:''},{collection_used:-1},{premium_entitlement:'true'}]){
  const r=fixture();Object.assign(r.collector,patch);assert.throws(()=>collectorMembership(r),/unavailable or disabled/);
 }
 assert.throws(()=>collectorMembership(null));assert.throws(()=>collectorMembership({status:'existing_account'}));
});
test('registration requires real email verification, correct source and no legacy paid signup',()=>{
 const auth=read('src/pages/Auth.tsx'),app=read('src/App.tsx'),backend=read('src/lib/backend.ts');
 assert.match(auth,/registration_source:'numispath',application:'NumisPath'/);
 assert.match(auth,/\.auth\.signUp\(/);assert.match(auth,/\.auth\.verifyOtp\(/);
 assert.match(auth,/r\.data\.session\)\{await sb\.auth\.signOut/);
 assert.doesNotMatch(auth,/registering&&!LAUNCH\.freeRegistrationVerified|Registration coming soon/);
 assert.ok(auth.includes("window.location.origin+'/auth/callback'"));assert.ok(auth.includes("window.location.origin+'/auth/recovery'"));
 assert.match(app,/path="\/auth\/callback"/);assert.match(app,/path="\/auth\/recovery"/);assert.match(backend,/flowType: 'pkce'/);
});
test('collector-only module activation, per-tenant read and single-record save preserve source photos',()=>{
 const s=read('src/lib/sharedCoins.ts');
 assert.match(s,/swish_numis_collector_account/);assert.match(s,/swish_open_module/);assert.match(s,/opened\.data!==true/);
 assert.match(s,/await verifyScope\(scope\);return rows/);
 assert.match(s,/quantity:1,status:/);assert.match(s,/disposition_decision:'hold'/);
 assert.match(s,/storage=sb\.storage\.from\('item-images'\)/);assert.match(s,/storage=sb\.storage\.from\('item-originals'\)/);
 assert.ok(s.indexOf('await linkCollectorOriginals(scope,id,files,hashes)')<s.indexOf('await archiveCollectorOriginals(scope,id,files,hashes)'));
 assert.match(s,/JSON\.stringify\(final\.media\)!==JSON\.stringify\(urls\)/);assert.match(s,/export async function recoverCollectorPhotos/);
 assert.match(read('src/components/features/collection/CabinetCoin.tsx'),/preferredCoinThumbnail\([^\n]+\)\|\|original/);
 assert.match(s,/try\{await archiveCollectorOriginals\(scope,id,files,hashes\);\}catch/);
 assert.match(s,/onArchiveWarning\?\.\('Both photographs saved\. Private backup pending\.'\)/);
 assert.match(s,/archive_status:'verified'/);
 assert.match(s,/upsert:false/);assert.match(s,/_capture_session_id:id/);assert.match(s,/swish-islamic-identify/);
 assert.match(read('src/pages/Identify.tsx'),/<NumisSharedScan/);assert.match(read('src/pages/Identify.tsx'),/Record without identification/);
});
test('production overlay inserts collector routes ahead of auth gate and reuses one pinned client',()=>{
 const dest=mkdtempSync(join(tmpdir(),'collector-overlay-'));
 const write=(p,v)=>{const path=join(dest,p);mkdirSync(join(path,'..'),{recursive:true});writeFileSync(path,v);};
 const replaceOnce=(s,from,to)=>{assert.equal(s.split(from).length,2);return s.replace(from,to);};
 const edit=(p,f)=>write(p,f(readFileSync(join(dest,p),'utf8')));
 try{
  write('src/App.tsx',"  const tenant=useCurrentTenantId();\n  if (connectionStatus === 'initialising' || loading) return null;\n  if (!user) return <LoginPage />;\n  return <PaidSellerRoutes/>;");
  write('src/lib/supabase.ts','      detectSessionInUrl: true,');
  write('src/pages/LoginPage.tsx',"<button onClick={() => setMode('signup')}>Create account</button>");
  write('package.json','{"dependencies":{}}');
  applyCollectorPortal(new URL('../../',import.meta.url).pathname,dest,edit,replaceOnce);
  const app=readFileSync(join(dest,'src/App.tsx'),'utf8'),adapter=readFileSync(join(dest,'src/collector/lib/backend.ts'),'utf8');
  assert.ok(app.indexOf('auth\\/(?:callback|recovery)')<app.indexOf("connectionStatus === 'initialising'"));
  assert.match(app,/collector\.data === true/);assert.match(app,/<PaidSellerRoutes\/>/);assert.match(adapter,/getSupabaseClientAsync/);assert.doesNotMatch(adapter,/createClient\(/);
  assert.match(readFileSync(join(dest,'src/lib/supabase.ts'),'utf8'),/flowType: "pkce"/);
 }finally{rmSync(dest,{recursive:true,force:true});}
});
