// NumisPath is a build profile of the pinned SWISH Web V2 frontend.
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { applyAndroidStudio } from './apply-android-studio.mjs';
import { applyPhotoStudio } from './apply-numispath-photo-studio.mjs';
import { applyCollectorPortal } from './apply-collector-portal.mjs';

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
  const canonicalFiles=['src/contexts/AuthContext.tsx','src/lib/supabase.ts','src/hooks/useCurrentTenantId.ts','src/lib/inventoryNative.ts','src/lib/nicheAccess.ts','src/lib/backendRequests.ts'];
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
      "  if (/^\\/studio\\/?$/.test(location.pathname)) return <StudioTest />;\n"+
      "  if (/^\\/studio\\/pixel-hoover\\/?$/.test(location.pathname)) return <PixelHooverQuad />;\n"+
      "  if (/^\\/studio\\/fence\\/?$/.test(location.pathname)) return <FenceTrace />;\n"+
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
    return ("import StudioTest from '@/pages/studio/StudioTest';\nimport FenceTrace from '@/pages/studio/FenceTrace';\nimport PixelHooverQuad from '@/pages/studio/PixelHooverQuad';\nimport { useCurrentTenantId } from '@/hooks/useCurrentTenantId';\n"+s).split('\n').filter(l=>!(/import (NicheEntry|NicheCapture|MasterAdmin|SwishFlipHome|NicheComingSoon) from/.test(l)||/import .* from '@\/lib\/(productContext|niche|homeRouting)'/.test(l)||l.startsWith('const TunesCapture =')||l.startsWith('const ENTRY_PATHS =')||l.startsWith('const currentHostname ='))).join('\n');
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
  // Use the same local-only photo detector in the generated identification profile.
  for(const p of ['src/lib/localCoinMask.mjs','src/lib/localCoinMask.d.mts','src/lib/localCoinPhoto.worker.ts','src/lib/localCoinPhoto.ts','src/lib/localHooverPersistence.ts','src/hooks/useCoinStudio.ts','src/types/localCoinPhoto.ts','src/lib/coinResultPresentation.ts','src/lib/coinProfile.ts','src/components/features/CoinProfile.tsx','src/components/features/CoinResult.tsx','src/components/features/coin-result.css']){mkdirSync(dirname(join(source,p)),{recursive:true});write(p,readFileSync(join(ROOT,p),'utf8'));}
  edit('src/pages/Identify.tsx',applyPhotoStudio);
  applyAndroidStudio(edit,replaceOnce);
  // Coin captures in both the seller profile and collector portal retain the full original.
  // These three local shared modules derive from the pinned upstream camera; no photo-mask code is patched.
  for(const path of ['src/lib/cameraStill.ts','src/lib/captureCameraPhoto.ts','src/hooks/useCaptureCamera.ts'])cpSync(join(ROOT,path),join(source,path));
  edit('src/lib/cameraStream.ts',s=>replaceOnce(s,'width: { ideal: 2560 }, height: { ideal: 1920 }','width: { ideal: 4096, max: 4096 }, height: { ideal: 3072, max: 4096 }','NumisPath high resolution stream'));
  edit('src/components/features/SharedCaptureCamera.tsx',s=>replaceOnce(s,'const camera = useCaptureCamera(),','const camera = useCaptureCamera(coin),','NumisPath full coin original'));
  edit('src/components/features/CameraZoomControls.tsx',s=>s.replace("'Digital crop'","coin?'Digital preview':'Digital crop'").replace('Digital zoom crops the saved photo; it does not add detail.','Digital zoom does not add detail; coin originals retain the full sensor frame.'));
  edit('src/components/features/StudioCameraSurface.tsx',s=>replaceOnce(s,'<button type="button" className="studio-done" disabled={disabled || taking || !props.canReview} onClick={props.onReview}>{props.doneLabel || "Done"}</button>','{coin&&props.doneLabel&&!props.canReview?<button type="button" className="studio-gallery" disabled={disabled||taking} onClick={props.onDevice} aria-label="Take full-resolution photo with device camera"><Camera size={26}/><span>Device camera</span></button>:<button type="button" className="studio-done" disabled={disabled || taking || !props.canReview} onClick={props.onReview}>{props.doneLabel || "Done"}</button>}','NumisPath device camera shortcut'));


  // Use the protected local engine in the production item and listing studio.
  write('src/lib/itemStudio.ts',readFileSync(join(ROOT,'scripts/overlays/itemStudio.ts'),'utf8'));
  edit('src/lib/itemPhotos.ts',s=>{
    s="import { localHooverPresentation } from '@/lib/localHooverPersistence';\n"+s;
    s=replaceOnce(s,"  const studios = Object.values(asRecord(attrs._smart_studio_images)).map(asRecord);","  const studios = Object.values(asRecord(attrs._smart_studio_images)).map(asRecord);\n  const local = Object.values(asRecord(attrs._numispath_pixel_hoover)).map(asRecord);",'local item photos');
    s=replaceOnce(s,"export function itemPhotos(item: Record<string, unknown> | null | undefined): ItemPhoto[] {","export function itemPhotos(item: Record<string, unknown> | null | undefined, canvas: 'transparent'|'white'='transparent'): ItemPhoto[] {",'presentation choice');
    s=replaceOnce(s,"  return originals.map(original => {","  return originals.map(original => {\n    const cutout=local.map(value=>localHooverPresentation(original,value,canvas)).find(Boolean);\n    if(cutout)return {original,presentation:cutout,prepared:true};",'local preferred item photos');
    return replaceOnce(s,"itemPhotos(item).flatMap(photo => photo.prepared ? [photo.presentation, photo.original] : [photo.original])","[...itemPhotos(item),...itemPhotos(item,'white')].flatMap(photo => photo.prepared ? [photo.presentation, photo.original] : [photo.original])",'available transparent and white export choices');
  });
  edit('src/hooks/useListingEditorDraft.ts',s=>replaceOnce(s,"itemPhotos(item).map(photo => photo.presentation)","itemPhotos(item,'white').map(photo => photo.presentation)",'retain white marketplace default'));
  edit('src/lib/rapidCoinPreparation.ts',s=>replaceOnce(s,"itemPhotos(stock.data).filter","itemPhotos(stock.data,'white').filter",'retain rapid listing white export'));
  edit('src/lib/coinStudioPair.ts',s=>replaceOnce(s,"itemPhotos(item).find","itemPhotos(item,'white').find",'retain white listing pair'));
  edit('src/components/features/ListingEditorPhotos.tsx',s=>{
    s=replaceOnce(s,"  const prepared = new Set(","  const whiteExports = new Set(itemPhotos(draft.item,'white').filter(photo=>photo.prepared&&photo.presentation!==itemPhotos(draft.item).find(p=>p.original===photo.original)?.presentation).map(photo=>photo.presentation));\n  const prepared = new Set(",'white export labels');
    return replaceOnce(s,"prepared.has(url) ? 'Prepared cutout'","whiteExports.has(url) ? 'White-background export' : prepared.has(url) ? 'Prepared cutout'",'label marketplace canvas choice');
  });
  edit('src/pages/ListingStudio.tsx',s=>{
    s="import { useCoinStudio } from '@/hooks/useCoinStudio';\n"+s;
    s=replaceOnce(s,"  const captured = useStudioPhotos({ session, niche, userId: user?.id || '', tenantId: tenantId || '', selected, retain, onAdded: () => setSelected('') });","  const captured = useStudioPhotos({ session, niche, userId: user?.id || '', tenantId: tenantId || '', selected, retain, onAdded: () => setSelected('') });\n  const frontHoover=useCoinStudio(captured.photos.find(p=>p.slotId==='obverse')?.file),backHoover=useCoinStudio(captured.photos.find(p=>p.slotId==='reverse')?.file);\n  const studioPreviews=captured.photos.map(p=>{const r=p.slotId==='obverse'?frontHoover.result:p.slotId==='reverse'?backHoover.result:undefined;return r?.status==='ready'?{...p,preview:r.url}:p;});",'studio auto face preparation');
    return replaceOnce(s,'photos={captured.photos}','photos={studioPreviews}','studio cutout preview');
  });
  edit('src/components/features/QuickCaptureWorkspace.tsx',s=>{
    s="import { useCoinStudio } from '@/hooks/useCoinStudio';\n"+s;
    s=replaceOnce(s,"  const { profile, form, activeSlot, slots, photos, missing, captureMode } = evidence;","  const { profile, form, activeSlot, slots, photos, missing, captureMode } = evidence;\n  const frontHoover=useCoinStudio(photos.find(p=>p.slotId==='obverse')?.file),backHoover=useCoinStudio(photos.find(p=>p.slotId==='reverse')?.file);\n  const studioPreviews=photos.map(p=>{const r=p.slotId==='obverse'?frontHoover.result:p.slotId==='reverse'?backHoover.result:undefined;return r?.status==='ready'?{...p,preview:r.url}:p;});",'quick capture auto face preparation');
    s=replaceOnce(s,'thumbnail={photos[photos.length - 1]?.preview}','thumbnail={studioPreviews[studioPreviews.length - 1]?.preview}','quick capture thumbnail');
    return replaceOnce(s,'photos={photos} selected={activeSlot.id}','photos={studioPreviews} selected={activeSlot.id}','quick capture thumbnails');
  });
  edit('src/lib/quickCaptureFlow.ts',s=>replaceOnce(s,'prepareSavedCoinPhotos(scope.userId, scope.tenantId, checkpoint.itemId!, urls)','prepareSavedCoinPhotos(scope.userId, scope.tenantId, checkpoint.itemId!, urls, new Map(photos.map((photo,index)=>[allUrls[index],{file:photo.file,slotId:photo.slotId}])))','reuse original file for local image studio'));

  // Experimental SDK/laboratory only; do not replace any production photo adapter.
  cpSync(join(ROOT,'src/lib/numisedge'),join(source,'src/lib/numisedge'),{recursive:true});
  // Pixel Hoover Quad is a separate local experimental route; keep production adapters untouched.
  cpSync(join(ROOT,'src/lib/pixelhoover'),join(source,'src/lib/pixelhoover'),{recursive:true});
  cpSync(join(ROOT,'src/components/features/pixelhoover'),join(source,'src/components/features/pixelhoover'),{recursive:true});
  for(const p of ['src/lib/pixelhoover.worker.ts','src/hooks/usePixelHooverSource.ts','src/hooks/usePixelHooverQuad.ts']){mkdirSync(dirname(join(source,p)),{recursive:true});write(p,readFileSync(join(ROOT,p),'utf8'));}
  // TracePath extends the retained fence experiment only; no production adapter is replaced.
  cpSync(join(ROOT,'src/lib/tracepath'),join(source,'src/lib/tracepath'),{recursive:true});
  cpSync(join(ROOT,'src/components/features/tracepath'),join(source,'src/components/features/tracepath'),{recursive:true});
  for(const p of ['src/lib/tracepath.worker.ts','src/hooks/useTracePath.ts']){mkdirSync(dirname(join(source,p)),{recursive:true});write(p,readFileSync(join(ROOT,p),'utf8'));}
  cpSync(join(ROOT,'src/components/features/numisedge'),join(source,'src/components/features/numisedge'),{recursive:true});
  for(const p of ['src/lib/numisedgeInput.ts','src/lib/numisedgeBrowser.ts','src/lib/numisedgeExport.ts','src/lib/numisedgeFailure.ts','src/lib/numisedge.worker.ts','src/hooks/useNumisEdgeLab.ts','src/types/numisedgeLab.ts']){mkdirSync(dirname(join(source,p)),{recursive:true});write(p,readFileSync(join(ROOT,p),'utf8'));}
  cpSync(join(ROOT,'src/pages/studio'),join(source,'src/pages/studio'),{recursive:true});
  cpSync(join(ROOT,'public/studio'),join(source,'public/studio'),{recursive:true});
  // Package the frozen Hoover laboratory dependencies as-is; production adapters are unchanged.
  for(const p of ['src/workers/coinWorker.ts','src/components/PixelHooverCanvas.tsx','src/components/pixel-hoover-frozen.css','src/hooks/useCoinWorker.ts','public/coin-workspace.webp']){mkdirSync(dirname(join(source,p)),{recursive:true});cpSync(join(ROOT,p),join(source,p));}
  // Both the browser preview and release use the SWISH main native read path.
  write('src/lib/nativeSwishInventory.ts',readFileSync(join(ROOT,'src/lib/nativeSwishInventory.ts'),'utf8'));
  write('src/lib/inventoryNativeRead.ts',"import type { SupabaseClient } from '@supabase/supabase-js';\nimport { activateModuleScope, verifyModuleScope } from '@/lib/moduleScope';\nimport { type CanonicalCounts, type InventoryEntry } from '@/lib/inventoryNative';\nimport { createNativeInventoryReader, NATIVE_COIN_SPECIALISTS } from '@/lib/nativeSwishInventory';\nconst readers=new WeakMap<SupabaseClient,ReturnType<typeof createNativeInventoryReader>>();\nexport async function readNativeInventory(client:SupabaseClient,userId:string,tenantId:string,nicheId:string,specialistIds:string[],signal?:AbortSignal):Promise<{entries:InventoryEntry[];counts:CanonicalCounts}>{\n if(nicheId!=='coins'||!userId||!tenantId||new Set(specialistIds).size!==NATIVE_COIN_SPECIALISTS.length||!NATIVE_COIN_SPECIALISTS.every(id=>specialistIds.includes(id)))throw new Error('Native coin scope does not match the SWISH main registry.');\n if(signal?.aborted)throw new Error('Inventory read cancelled.');\n await activateModuleScope(client,userId,tenantId,'coins');\n let reader=readers.get(client);if(!reader){reader=createNativeInventoryReader(()=>client);readers.set(client,reader);}\n const result=await reader.loadInventoryView(tenantId,'coins');\n if(result.error||!result.canonicalCounts)throw new Error(result.error||'Native inventory counts unavailable.');\n await verifyModuleScope(client,userId,tenantId,'coins');\n if(signal?.aborted)throw new Error('Inventory read cancelled.');\n const entries=result.items.map(row=>{if(!row.inventoryTab||row.item.tenant_id&&row.item.tenant_id!==tenantId||row.listing?.tenant_id&&row.listing.tenant_id!==tenantId)throw new Error('Canonical inventory scope mismatch.');return {id:row.id,tab:row.inventoryTab,item:row.item,listing:row.listing??null,sortAt:row.sortAt};});\n return {entries,counts:result.canonicalCounts};\n}\n");
  for(const [p,original] of canonicalSources)if(read(p)!==original)throw new Error('Shared SWISH implementation must remain unchanged: '+p);
  applyCollectorPortal(ROOT,source,edit,replaceOnce);
  const revision=spawnSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).stdout?.trim()||'unknown';
  const evidence={...pin,profile:'coins-only',frontendRevision:revision,sharedClients:canonicalFiles,runtimeBackend:backend,nativeInventoryRevision:backend.verifiedCommit};
  writeFileSync(join(source,'public','numispath-source.json'),JSON.stringify(evidence,null,2));
  const photoMarker=JSON.parse(readFileSync(join(ROOT,'public/photo-engine.json'),'utf8'));
  const engine=read('src/lib/pixelhoover/studio.ts').match(/HOOVER_STUDIO_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1];
  const adapter=read('src/lib/localCoinPhoto.ts').match(/PHOTO_PIPELINE_VERSION\s*=\s*HOOVER_STUDIO_VERSION\s*\+\s*['"]([^'"]+)['"]/)?.[1];
  if(!engine||!adapter||photoMarker.photoEngine!==engine+adapter)throw new Error('Photo engine source marker does not match packaged code.');
  writeFileSync(join(source,'public','photo-engine.json'),JSON.stringify({photoEngine:engine+adapter,processing:'on-device',profile:'coins-only',revision},null,2));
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

