// NumisPath is a build profile of the pinned SWISH Web V2 frontend.
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const pin = JSON.parse(readFileSync(join(ROOT,'config/swish-web-source.json'),'utf8'));
const backend = JSON.parse(readFileSync(join(ROOT,'config/swish-backend.json'),'utf8'));
if(backend.connection!=='direct'||backend.niche!=='coins'||backend.origin!==pin.backendUrl)throw new Error('NumisPath must connect directly to the SWISH main OnSpace backend.');
const dev = process.argv.includes('--dev');
const preparePreview = process.argv.includes('--prepare-preview');
const prepareOnly = preparePreview || process.argv.includes('--prepare-only');
const sourceArg = process.argv.find(a=>a.startsWith('--source='));
const temp = mkdtempSync(join(tmpdir(),'numispath-web-'));
const source = join(temp,'source');
function run(command,args,cwd,env=process.env) {
  const result=spawnSync(command,args,{cwd,env,stdio:'inherit'});
  if(result.error||result.status!==0) throw new Error(command+' failed: '+(result.error?.message||result.status));
}
const read = path => readFileSync(join(source,path),'utf8').replace(/\r\n/g,'\n');
const write = (path,value) => writeFileSync(join(source,path),value);
function replaceOnce(s,from,to,path) {
  const i=s.indexOf(from);
  if(i<0||s.indexOf(from,i+from.length)>=0) throw new Error('Upstream contract changed: '+path+' :: '+from.slice(0,100));
  return s.slice(0,i)+to+s.slice(i+from.length);
}
function edit(path,fn){write(path,fn(read(path)));}
function re(s,pattern,to,path){const matches=[...s.matchAll(new RegExp(pattern.source,pattern.flags.includes('g')?pattern.flags:pattern.flags+'g'))];if(matches.length!==1)throw new Error('Upstream pattern changed: '+path+' :: '+pattern+' ('+matches.length+')');return s.replace(pattern,to);}
try {
  if(sourceArg) {
    if(!prepareOnly) throw new Error('Local source override is for source checks only; production always uses the pinned commit.');
    cpSync(resolve(sourceArg.slice(9)),source,{recursive:true,filter:p=>!/(^|\/)(node_modules|\.git|dist)(\/|$)/.test(p)});
  } else {
    run('git',['init',source],temp);
    run('git',['fetch','--depth=1','https://github.com/'+pin.repository+'.git',pin.commit],source);
    run('git',['checkout','--detach','FETCH_HEAD'],source);
    const actual=spawnSync('git',['rev-parse','HEAD'],{cwd:source,encoding:'utf8'}).stdout.trim();
    if(actual!==pin.commit) throw new Error('Source commit mismatch.');
  }
  // Never inherit unrelated backend env files from the source checkout.
  for(const name of ['.env','.env.local','.env.production','.env.production.local','.env.development','.env.development.local'])rmSync(join(source,name),{force:true});
  // Shared frontend clients are inherited unchanged from SWISH Web V2.
  const canonicalFiles=['src/lib/supabase.ts','src/lib/inventoryNative.ts','src/lib/backendRequests.ts'];
  const canonicalSources=new Map(canonicalFiles.map(p=>[p,read(p)]));
  if(!canonicalSources.get('src/lib/supabase.ts').includes("export const BACKEND_URL = '"+backend.origin+"'"))throw new Error('Inherited client does not target the direct SWISH main backend.');
  // Exact coin routes, no generic dynamic niche routes or platform-owner bypass.
  edit('src/App.tsx',s=>{
    const start=s.indexOf('function AppRoutes() {'),end=s.indexOf('const App = ',start);
    if(start<0||end<0)throw new Error('Upstream app structure changed.');
    let routeLines=s.slice(start,end).split('\n').filter(l=>l.trim().startsWith('<Route path='));
    const drop=new Set(['/','/workspace/:niche','/niches','/studio','/studio/:niche','/quick-list/:niche','/identify','/capture','/antique-capture','/scan/tunes_flip','/scan/:niche','/ebay/admin','/master-admin','/master-admin/','/tools/bike-flipper','*']);
    routeLines=routeLines.filter(l=>!drop.has(l.match(/path="([^"]+)"/)?.[1]));
    if(!routeLines.some(l=>l.includes('path="/scan/coins"'))||!routeLines.some(l=>l.includes('path="/inventory"'))||!routeLines.some(l=>l.includes('path="/ebay/listings"')))throw new Error('Required upstream routes missing.');
    const routes=[
      '    <Route path="/" element={<Navigate to={entryWorkspace} replace />} />',
      '    <Route path="/coins" element={<Navigate to={entryWorkspace} replace />} />',
      '    <Route path="/workspace/coins" element={<NicheWorkspace />} />',
      '    <Route path="/studio" element={<Navigate to="/studio/coins" replace />} />',
      '    <Route path="/studio/:niche" element={<CoinRoute><Suspense fallback={<div role="status">Opening Listing Studio…</div>}><ListingStudio /></Suspense></CoinRoute>} />',
      '    <Route path="/quick-list/:niche" element={<CoinRoute><StudioReview /></CoinRoute>} />',
      '    <Route path="/identify" element={<Navigate to="/scan/coins" replace />} />',
      '    <Route path="/capture" element={<Navigate to="/studio/coins" replace />} />',
      '    <Route path="/app" element={<Navigate to="/workspace/coins" replace />} />',
      '    <Route path="/app/collection" element={<Navigate to={{pathname:"/inventory",search:location.search}} replace />} />',
      '    <Route path="/collection" element={<Navigate to={{pathname:"/inventory",search:location.search}} replace />} />',
      '    <Route path="/account" element={<Navigate to="/settings" replace />} />',
      '    <Route path="/app/identify" element={<Navigate to="/scan/coins" replace />} />',
      '    <Route path="/app/sell" element={<Navigate to="/listings" replace />} />',
      '    <Route path="/app/settings" element={<Navigate to="/settings" replace />} />',
      '    <Route path="/login" element={<Navigate to={entryWorkspace} replace />} />',
      '    <Route path="/register" element={<Navigate to={entryWorkspace} replace />} />',
      ...routeLines,
      '    <Route path="*" element={<Navigate to={entryWorkspace} replace />} />',
    ].join('\n');
    const appRoutes="function CoinRoute({children}:{children:React.ReactNode}) { const location=useLocation(); return /^\\/(?:studio|quick-list)\\/coins\\/?$/.test(location.pathname) ? <>{children}</> : <Navigate to=\"/workspace/coins\" replace />; }\n"+
      "function AppRoutes() {\n"+
      "  const { connectionStatus, loading, user, isPlatformOwner, isPlatformOwnerLoading } = useAuth();\n"+
      "  const location = useLocation();\n"+
      "  const tenant=useCurrentTenantId();\n"+
      "  const safeNiche = 'coins' as const;\n"+
      "  const entryWorkspace = !isPlatformOwner && !tenant.tenantId && !tenant.error && user?.user_metadata?.onboarding_status === 'started' ? '/onboarding' : '/workspace/coins';\n"+
      "  if (connectionStatus === 'initialising' || (loading && connectionStatus === 'connected')) return <div role=\"status\" className=\"flex min-h-screen items-center justify-center gap-3\"><Loader2 className=\"animate-spin\"/>Connecting to NumisPath…</div>;\n"+
      "  if (!user) return <LoginPage />;\n"+
      "  if (isPlatformOwnerLoading || (tenant.isLoading && user?.user_metadata?.onboarding_status === 'started' && location.pathname !== '/settings')) return <div role=\"status\">Verifying account permissions and existing SWISH workspace…</div>;\n"+
      "  if (isPlatformOwner && location.pathname === '/onboarding') return <Navigate to=\"/workspace/coins\" replace />;\n"+
      "  if (entryWorkspace === '/onboarding' && ['/', '/login', '/register', '/app', '/workspace/coins'].includes(location.pathname)) return <Navigate to=\"/onboarding\" replace />;\n"+
      "  const moduleRequired = !location.pathname.startsWith('/studio') && !['/','/login','/register','/app','/app/collection','/collection','/app/settings','/onboarding','/settings','/account'].includes(location.pathname);\n"+
      "  return <AppLayout key={user.id+':coins'}><ErrorBoundary name=\"router\"><AuthorizedModule nicheId={safeNiche} enabled={moduleRequired}><Routes>\n"+routes+"\n  </Routes></AuthorizedModule></ErrorBoundary></AppLayout>;\n}\n\n";
    s=s.slice(0,start)+appRoutes+s.slice(end);
    return ("import { useCurrentTenantId } from '@/hooks/useCurrentTenantId';\n"+s).split('\n').filter(l=>!(/import (NicheEntry|NicheCapture|MasterAdmin|SwishFlipHome|NicheComingSoon) from/.test(l)||/import .* from '@\/lib\/(productContext|niche|homeRouting)'/.test(l)||l.startsWith('const TunesCapture =')||l.startsWith('const ENTRY_PATHS =')||l.startsWith('const currentHostname ='))).join('\n');
  });
  edit('src/lib/productContext.ts',s=>{
    const a=s.indexOf('export const PRODUCTS:'),b=s.indexOf('export function getProductForEntry',a);
    if(a<0||b<0)throw new Error('Product registry changed.');
    return s.slice(0,a)+"export const PRODUCTS: ProductContext[] = [{ id:'coins', name:'NumisPath', shortName:'NumisPath', description:'Identify, research, collect, value and sell coins.', collectionLabel:'My Collection', captureLabel:'Scan Coin', accent:'#F5C842', hostnames:['numispath.com','www.numispath.com'] }];\nexport function getHostProduct(_hostname?:string): ProductContext { return PRODUCTS[0]; }\nexport function getRouteProduct(_pathname?:string): ProductContext { return PRODUCTS[0]; }\n"+s.slice(b);
  });
  edit('src/lib/niche.ts',s=>{
    s=replaceOnce(s,'return NICHE_ALIASES[key] ?? null;',"return NICHE_ALIASES[key] === 'coins' ? 'coins' : null;",'niche');
    const a=s.indexOf('export function getActiveNicheId()'),b=s.indexOf('export function getSpecialistIdsForNiche',a);
    if(a<0||b<0)throw new Error('Active niche selector changed.');
    s=s.slice(0,a)+"export function getActiveNicheId(): SwishNicheId { return 'coins'; }\n"+s.slice(b);
    return replaceOnce(s,'return NICHE_SPECIALISTS[niche];',"return niche === 'coins' ? NICHE_SPECIALISTS.coins : [];",'niche');
  });
  edit('src/lib/moduleScope.ts',s=>s.replace(/(export async function (?:verify|activate)ModuleScope\([^]*?\): Promise<ModuleScope> \{)/g,"$1\n  if (nicheId !== 'coins') throw new Error('NumisPath opens coin workspaces only.');"));
  if((read('src/lib/moduleScope.ts').match(/NumisPath opens coin workspaces only/g)||[]).length!==2)throw new Error('Module scope checks missing.');
  edit('src/hooks/useNicheAccess.ts',s=>replaceOnce(s,'nicheIds: error ? NO_NICHES : query.data?.nicheIds ?? NO_NICHES,',"nicheIds: error ? NO_NICHES : (query.data?.nicheIds ?? NO_NICHES).filter(id => id === 'coins'),",'niche access'));
  edit('src/components/layout/AppLayout.tsx',s=>{
    s=replaceOnce(s,'const standalone = Boolean(product && !isOwner);','const standalone = Boolean(product);','layout');
    const a=s.indexOf('  return (\n    <div className="flex h-[100dvh]');
    if(a<0)throw new Error('Layout fallback changed.');
    s=s.slice(0,a)+'  return null;\n}\n';
    return s.split('\n').filter(l=>!(/import (Sidebar|Header) from/.test(l)||l.includes('const isAdminScreen =')||l.includes('const isOwner =')||l.includes('const { isPlatformOwner }')||l.includes("import { useAuth }"))).join('\n');
  });
  edit('src/pages/NicheWorkspace.tsx',s=>{
    const a=s.indexOf('const CONFIGS:'),b=s.indexOf('  coins: {',a),c=s.indexOf('  motocross: {',b),d=s.indexOf('function activateWorkspace',c);
    if([a,b,c,d].some(i=>i<0))throw new Error('Workspace configs changed.');
    s=s.slice(0,a)+'const CONFIGS: Partial<Record<SwishNicheId, WorkspaceConfig>> = {\n'+s.slice(b,c).replace("name: 'SWISH Coins'","name: 'NumisPath'")+'};\n'+s.slice(d);
    s=s.split('\n').filter(l=>!(/import .*Artwork from/.test(l)&&!l.includes('coinArtwork'))&&!l.includes('import swishHero')).join('\n');
    s=re(s,/<Link to="\/niches" className="native-workspace-switch">.*?<\/Link>/,'','workspace');
    return s.replaceAll('to="/niches"','to="/settings"').replaceAll('SWISH / SPECIALIST WORKSPACE','NUMISPATH / COIN WORKSPACE').replaceAll('Refresh access in the niche selector or review your account settings.','Review your coin membership in account settings.');
  });
  edit('src/pages/LoginPage.tsx',s=>{
    const a=s.indexOf('const PRODUCTS ='),b=s.indexOf('function ConnectionBanner',a);
    if(a<0||b<0)throw new Error('Login product definitions changed.');
    s=s.slice(0,a)+s.slice(b);
    const c=s.indexOf('  const product ='),d=s.indexOf('  const [mode,',c);
    if(c<0||d<0)throw new Error('Login product resolution changed.');
    return s.slice(0,c)+"  const product = {id:'coins', label:hostProduct.name, description:hostProduct.description, accent:hostProduct.accent};\n"+s.slice(d);
  });
  edit('src/pages/ListingStudio.tsx',s=>replaceOnce(s,"() => normaliseNicheId(route) || session?.niche || null","() => 'coins'",'studio initial niche'));
  edit('src/components/features/StudioNicheSelector.tsx',s=>{
    const i=s.indexOf('export default function');
    if(i<0)throw new Error('Studio selector changed.');
    return "import type { SwishNicheId } from '@/lib/niche';\n"+s.slice(s.indexOf('interface StudioNicheSelectorProps'),i)+"export default function StudioNicheSelector({allowed}:StudioNicheSelectorProps) { return <div className=\"studio-niche-selector\" role=\"status\">{allowed.includes('coins')?'NumisPath · Coins':'Checking coin workspace access'}</div>; }\n";
  });
  edit('src/pages/Settings.tsx',s=>{
    s=re(s,/<Link to="\/niches"[\s\S]*?<\/Link>/,'','settings switcher');
    return re(s,/\{isPlatformOwner && <Link to="\/master-admin"[\s\S]*?<\/Link>\}/,'','settings master admin');
  });
  edit('src/components/features/AuthorizedModule.tsx',s=>s.replaceAll('to="/niches"','to="/settings"').replaceAll('Choose a module','Account settings'));
  edit('src/components/layout/AppLayout.tsx',s=>{
    s=replaceOnce(s,"import { getHostProduct } from '@/lib/productContext';","import { getHostProduct } from '@/lib/productContext';\nimport { useAuth } from '@/contexts/AuthContext';",'account header');
    s=replaceOnce(s,'  const product = getHostProduct();','  const product = getHostProduct();\n  const {user,signOut}=useAuth();','account header');
    s=replaceOnce(s,'<div className="hidden lg:block"><StandaloneProductNav product={product} /></div>','<div className="hidden lg:block"><StandaloneProductNav product={product} /></div><Link to="/settings" className="min-w-0 max-w-[180px] text-right text-xs"><span className="block font-semibold text-primary">Your account</span><span className="block truncate text-muted-foreground">{user?.email}</span></Link>','account header');
    return replaceOnce(s,'<StandaloneProductNav product={product} onClose={() => setSidebarOpen(false)} />','<StandaloneProductNav product={product} onClose={() => setSidebarOpen(false)} /><button className="btn-secondary mt-2" onClick={()=>void signOut()}>Sign out</button>','mobile account');
  });
  edit('src/pages/Inventory.tsx',s=>{
    s=replaceOnce(s,"import { useEffect, useMemo, useState } from 'react';","import { useEffect, useMemo, useState } from 'react';",'inventory import');
    s=replaceOnce(s,"? params.get('tab') as CanonicalTab : 'stock';","? params.get('tab') as CanonicalTab : 'stock';",'inventory tabs');
    s=replaceOnce(s,"  const effectiveSearch = search.scope === scope ? search.text : '';","  const effectiveSearch = search.scope === scope ? search.text : '';\n  useEffect(()=>{ if(!params.has('tab')&&counts&&counts.stock===0){const first=TABS.find(t=>counts[t.id]>0);if(first){const next=new URLSearchParams(params);next.set('tab',first.id);setParams(next,{replace:true});}} },[counts,params,setParams]);",'non-empty inventory default');
    return s;
  });
  edit('src/pages/LoginPage.tsx',s=>{
    s=replaceOnce(s,"useState<'signin' | 'signup'>('signin')","useState<'signin' | 'signup'>(location.pathname==='/register'?'signup':'signin')",'signup route');
    return s.replaceAll('/\\\\D/g','/\\D/g');
  });
  edit('src/pages/Settings.tsx',s=>{
    s=replaceOnce(s,"import { useCurrentTenantId } from '@/hooks/useCurrentTenantId';","import { useCurrentTenantId } from '@/hooks/useCurrentTenantId';\nimport { useNicheAccess } from '@/hooks/useNicheAccess';",'account membership');
    s=replaceOnce(s,"const { tenantId, isLoading: tenantLoading } = useCurrentTenantId();","const { tenantId, isLoading: tenantLoading, error:tenantError, refetch:retryTenant } = useCurrentTenantId();\n  const access=useNicheAccess();",'account membership');
    return replaceOnce(s,'<h2 className="text-lg font-bold">More</h2>','<h2 className="text-lg font-bold">Your NumisPath account</h2><div className="rounded-lg border border-border p-3 text-sm space-y-2"><p className="font-semibold">{user?.email}</p><p>Authentication: {session?"Signed in":"Not signed in"}</p><p>SWISH workspace: {tenantLoading?"Checking…":tenantId?"Found":"Unavailable"}</p><p>Coin access: {access.isLoading?"Checking…":access.nicheIds.includes("coins")?"Verified":"Not verified"}</p>{(tenantError||access.error)&&<p role="alert">{(tenantError||access.error)?.message}</p>}<button type="button" className="btn-secondary" onClick={()=>{void retryTenant();void access.refetch();}}>Retry account verification</button></div>','account status');
  });
  edit('src/lib/sharedScanFlow.ts',s=>{
    const a=s.indexOf('export const SCAN_PROFILES:'),b=s.indexOf('export function missingEvidence',a);
    const coin=s.slice(a,b).match(/^\s*coins:\s*\{[^\n]+\},\s*$/m);
    if(a<0||b<0||!coin)throw new Error('Shared scan profile registry changed.');
    return s.slice(0,a)+'export const SCAN_PROFILES: Record<string, ScanProfile> = {\n'+coin[0].trim().replace("name: 'Coin Flipper'","name: 'NumisPath'")+'\n};\n'+s.slice(b);
  });
  // Direct Vite invocation uses the generated source as its root. Resolve CSS
  // scanning against that config, not the archived prototype in the outer repo.
  edit('tailwind.config.ts',s=>replaceOnce(s,'content: [','content: { relative: true, files: [','tailwind root').replace('],\n\tprefix:','] },\n\tprefix:'));
  // Fail CI if a dedicated multi-niche entry point accidentally becomes reachable.
  edit('vite.config.ts',s=>replaceOnce(s,'    react(),',[
    '    react(),',
    '    { name: "numispath-coin-bundle-audit", generateBundle(_options, bundle) {',
    '      const forbidden = /\\/(?:pages\\/(?:NicheCapture|TunesCapture|NicheEntry|MasterAdmin|SwishFlipHome)|components\\/layout\\/(?:Sidebar|Header))\\.tsx$/;',
    '      for (const chunk of Object.values(bundle)) {',
    '        if (chunk.type === "chunk") for (const id of Object.keys(chunk.modules)) {',
    '          if (forbidden.test(id)) throw new Error("Non-coin entry bundled: " + id);',
    '        }',
    '      }',
    '    } },',
  ].join('\n'),'vite bundle audit'));
  // Remove all separately shipped niche mini-app assets.
  rmSync(join(source,'public/niche-apps'),{recursive:true,force:true});
  edit('index.html',s=>s.replace(/<title>.*?<\/title>/,'<title>NumisPath — Identify, collect, value and sell coins</title>').replace(/<meta name="description"[^>]*>/,'<meta name="description" content="NumisPath is the specialist coin platform powered by SWISH." />').replace(/<meta property="og:title"[^>]*>/,'<meta property="og:title" content="NumisPath" />'));
  // Upstream public source contains the checked public anon key; no service keys or alternate URL.
  const env={...process.env,VITE_SWISH_NICHE:'coins',VITE_SUPABASE_URL:backend.origin,VITE_ONSPACE_SUPABASE_URL:backend.origin};
  delete env.VITE_SUPABASE_ANON_KEY;
  delete env.VITE_ONSPACE_SUPABASE_ANON_KEY;
  edit('src/hooks/useCurrentTenantId.ts',s=>{
    s="import { nativeSwishClient } from '@/lib/nativeSwishInventory';\n"+s;
    const a=s.indexOf('      // Match the native app'),b=s.indexOf('\n    },',a);
    if(a<0||b<0)throw Error('Primary tenant hook contract changed.');
    return s.slice(0,a)+"      const tenant=await nativeSwishClient(sb).resolvePrimaryTenant(user.id);\n      return tenant.id;\n"+s.slice(b);
  });
  write('src/lib/nicheAccess.ts',`import type { SupabaseClient } from '@supabase/supabase-js';
import type { VerifiedNicheAccess } from '@/lib/nicheEntitlements';
import { nativeSwishClient } from '@/lib/nativeSwishInventory';
export async function loadVerifiedNicheAccess(client:SupabaseClient,userId:string,tenantId:string,signal?:AbortSignal):Promise<VerifiedNicheAccess>{
 if(signal?.aborted)throw new Error('Membership verification cancelled.');
 const snapshot=await nativeSwishClient(client).verifyCoinMembership(userId,tenantId);
 if(signal?.aborted)throw new Error('Membership verification cancelled.');
 return {owner:snapshot.owner,nicheIds:['coins']};
}
`);
  edit('src/lib/moduleScope.ts',s=>{
    s="import { nativeSwishClient } from '@/lib/nativeSwishInventory';\n"+s;
    return replaceOnce(s,"const opened = await Promise.resolve(client.rpc('swish_open_module', { p_tenant_id: tenantId, p_niche_id: nicheId }).abortSignal(controller.signal)).finally(() => clearTimeout(timer));\n        if (opened.error) throw new Error(opened.error.message);\n        if (opened.data !== true) throw new Error('Module selection was not confirmed. Refresh your memberships and retry.');","try { await nativeSwishClient(client).openCoinWorkspace(userId,tenantId); } finally { clearTimeout(timer); }",'native module authorization');
  });
  edit('src/components/features/AuthorizedModule.tsx',s=>{
    s="import { useNicheAccess } from '@/hooks/useNicheAccess';\n"+s;
    s=replaceOnce(s,'const tenant = useCurrentTenantId();','const tenant = useCurrentTenantId();\n  const membership=useNicheAccess();','membership gate');
    s=replaceOnce(s,'enabled: mustAuthorize && Boolean(user && tenant.tenantId)','enabled: mustAuthorize && Boolean(user && tenant.tenantId && membership.nicheIds.includes(nicheId) && !membership.error)','membership gate');
    s=replaceOnce(s,'const error = tenant.error || access.error;','const error = tenant.error || membership.error || access.error || (!membership.isLoading && !membership.nicheIds.includes(nicheId) && tenant.tenantId ? new Error("This account does not have verified Coins access.") : null);','membership gate');
    s=replaceOnce(s,'if (tenant.isLoading || access.isPending || access.isFetching)','if (tenant.isLoading || membership.isLoading || access.isPending)','membership gate');
    return replaceOnce(s,'onClick={() => void access.refetch()}','onClick={() => {void membership.refetch(); if(membership.nicheIds.includes(nicheId))void access.refetch();}}','membership retry');
  });
  edit('src/contexts/AuthContext.tsx',s=>{
    return replaceOnce(s,'await sb.auth.signOut();',"await sb.auth.signOut({scope:'local'});",'local sign out');
  });
  // Share the approved result presentation, while retaining the native web
  // capture, identification, source evidence and save implementation.
  for(const file of ['src/lib/coinResultPresentation.ts','src/components/features/CoinResult.tsx','src/components/features/coin-result.css'])write(file,readFileSync(join(ROOT,file),'utf8'));
  edit('src/pages/Identify.tsx',s=>{
    s="import CoinResult from '@/components/features/CoinResult';\nimport { canAutoValue } from '@/lib/coinResultPresentation';\n"+s;
    s=replaceOnce(s,'  const [valuationLoading, setValuationLoading] = useState(false);','  const [valuationLoading, setValuationLoading] = useState(false);\n  const valueRevision=useRef(0);','result valuation state');
    s=replaceOnce(s,'    setValuationLoading(true);','    const revision=++valueRevision.current;\n    setValuation(null);\n    setValuationLoading(true);','result valuation start');
    s=replaceOnce(s,'        setValuation(data as ValuationData);','        if(revision===valueRevision.current){const nested=asRecord((data as ValuationData).valuation);setValuation({...data,...nested,low:nested.valuationLow??data.low,median:nested.valuationMid??data.median,high:nested.valuationHigh??data.high} as ValuationData);}','result valuation normalization');
    s=s.replaceAll('setValuation({ data_unavailable: true });','if(revision===valueRevision.current)setValuation({ data_unavailable: true });');
    s=replaceOnce(s,'      setValuationLoading(false);','      if(revision===valueRevision.current)setValuationLoading(false);','result valuation finish');
    s=s.replaceAll('    setResult(null);\n    setValuation(null);','    setResult(null);\n    valueRevision.current++;setValuationLoading(false);setValuation(null);');
    s=replaceOnce(s,'    if (topCandidate && !identResult?.unable_to_identify && !numistaReview.reference) {','    if (topCandidate && !identResult?.unable_to_identify && !numistaReview.reference && canAutoValue(topCandidate)) {','auto valuation eligibility');
    // Retain the original update-existing inventory selection and detailed fields.
    const a=s.indexOf("  if (step === 'review') {"),b=s.indexOf("  // RENDER: Capture (default",a);
    if(a<0||b<0)throw new Error('Identify review contract changed.');
    const boundary=s.lastIndexOf('  // ─',b);
    const old=s.slice(a,b),u=old.indexOf('{/* REQ-INV-002 — update existing coin panel */}'),v=old.indexOf('{/* Confidence warning',u);
    if(u<0||v<0)throw new Error('Inventory update selection missing.');
    const updatePanel=old.slice(u,v);
    const review=[
      "  if (step === 'review') {",
      "    const selected=candidates[selectedIdx];",
      "    const sellerReview=(result?.numista_review??{}) as {reference?:ReturnType<typeof numistaReference>;catalogueRetrieved?:boolean;visualConflict?:boolean};",
      "    const back=()=>{valueRevision.current++;setValuation(null);setValuationLoading(false);setStep('capture');};",
      "    const choose=(i:number)=>{if(i===selectedIdx)return;valueRevision.current++;setValuation(null);setValuationLoading(false);setSelectedIdx(i);if(!sellerReview.reference&&canAutoValue(candidates[i]))void fetchValuation(candidates[i]);};",
      "    const reviewWarnings=[...(sellerReview.visualConflict?['Photographs may conflict with the seller-supplied Numista reference.']:[]),...(sellerReview.reference?['Seller-supplied catalogue reference requires physical verification.']:[])];",
      "    return <CoinResult photos={[{label:'Obverse',src:obverse?.preview},{label:'Reverse',src:reverse?.preview}]} candidates={result?.unable_to_identify?[]:candidates} selected={selectedIdx} onSelect={choose} raw={{...result,warnings:reviewWarnings}} valuation={valuation??undefined} valuing={valuationLoading} onValue={selected&&!sellerReview.reference&&!result?.unable_to_identify?()=>void fetchValuation(selected):undefined} weight={metadata.weight} diameter={metadata.diameter} onBack={back} onSave={()=>void handleConfirm()} collectionHref=\"/inventory\" saveLabel={showUpdatePanel&&updateTargetId?'Update collection record':undefined} error={result?.unable_to_identify?result.reason||'Identification not established. Continue photographs to try again.':undefined}>",
      "    {sellerReview.reference&&<p><a href={sellerReview.reference.url} target=\"_blank\" rel=\"noopener noreferrer\">{sellerReview.reference.numistaN} · View Numista catalogue</a></p>}",
      "    {selected&&<IdentificationDetails candidate={selected}/>} ",
      updatePanel,
      "    </CoinResult>;",
      "  }",
      "",
    ].join('\n');
    return s.slice(0,a)+review+s.slice(boundary);
  });
  // Both the browser preview and release use the SWISH main native read path.
  write('src/lib/nativeSwishInventory.ts',readFileSync(join(ROOT,'src/lib/nativeSwishInventory.ts'),'utf8'));
  write('src/lib/inventoryNativeRead.ts',"import type { SupabaseClient } from '@supabase/supabase-js';\nimport { activateModuleScope, verifyModuleScope } from '@/lib/moduleScope';\nimport { type CanonicalCounts, type InventoryEntry } from '@/lib/inventoryNative';\nimport { nativeSwishClient, NATIVE_COIN_SPECIALISTS } from '@/lib/nativeSwishInventory';\nexport async function readNativeInventory(client:SupabaseClient,userId:string,tenantId:string,nicheId:string,specialistIds:string[],signal?:AbortSignal):Promise<{entries:InventoryEntry[];counts:CanonicalCounts}>{\n if(nicheId!=='coins'||!userId||!tenantId||new Set(specialistIds).size!==NATIVE_COIN_SPECIALISTS.length||!NATIVE_COIN_SPECIALISTS.every(id=>specialistIds.includes(id)))throw new Error('Native coin scope does not match the SWISH main registry.');\n if(signal?.aborted)throw new Error('Inventory read cancelled.');\n await activateModuleScope(client,userId,tenantId,'coins');\n const reader=nativeSwishClient(client);\n const result=await reader.loadInventoryView(tenantId,'coins');\n if(result.error||!result.canonicalCounts)throw new Error(result.error||'Native inventory counts unavailable.');\n await verifyModuleScope(client,userId,tenantId,'coins');\n if(signal?.aborted)throw new Error('Inventory read cancelled.');\n const entries=result.items.map(row=>{if(!row.inventoryTab||row.item.tenant_id&&row.item.tenant_id!==tenantId||row.listing?.tenant_id&&row.listing.tenant_id!==tenantId)throw new Error('Canonical inventory scope mismatch.');return {id:row.id,tab:row.inventoryTab,item:row.item,listing:row.listing??null,sortAt:row.sortAt};});\n return {entries,counts:result.canonicalCounts};\n}\n");
  for(const [p,original] of canonicalSources)if(read(p)!==original)throw new Error('Shared SWISH implementation must remain unchanged: '+p);
  const revision=spawnSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).stdout?.trim()||'unknown';
  const evidence={...pin,profile:'coins-only',frontendRevision:revision,sharedClients:canonicalFiles,runtimeBackend:backend,nativeInventoryRevision:backend.verifiedCommit};
  writeFileSync(join(source,'public','numispath-source.json'),JSON.stringify(evidence,null,2));
  if(preparePreview){
    if(sourceArg)throw new Error('Preview must use the pinned repository.');
    const target=join(ROOT,'.numispath-source');
    rmSync(target,{recursive:true,force:true});
    cpSync(source,target,{recursive:true,filter:p=>!/(^|\/)(\.git|node_modules|dist|supabase|vector-bridge)(\/|$)/.test(p)});
    console.log('Prepared authoritative SWISH coin frontend at '+target);
  } else if(prepareOnly){console.log('Prepared source at '+source);}
  if(!prepareOnly){
  // Match the authoritative SWISH Web V2 CI install policy; its npm lock is currently stale.
  run('npm',['install','--no-audit','--no-fund'],source,env);
  if(dev)run('npm',['run','dev','--','--host','0.0.0.0'],source,env);
  else {
    run('npx',['tsc','--noEmit','-p','tsconfig.app.json'],source,env);
    run('npm',['run','build'],source,env);
    const out=join(ROOT,'dist');
    rmSync(out,{recursive:true,force:true});
    cpSync(join(source,'dist'),out,{recursive:true});
    writeFileSync(join(out,'numispath-source.json'),JSON.stringify(evidence,null,2));
    if(existsSync(join(out,'niche-apps')))throw new Error('Unexpected standalone niche assets in output.');
    console.log('NumisPath build complete from '+pin.commit);
  }
  }
} finally { if(!prepareOnly||preparePreview)rmSync(temp,{recursive:true,force:true}); }
