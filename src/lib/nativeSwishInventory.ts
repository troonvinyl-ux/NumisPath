// Native SWISH source: d81d55a77ef8ce4a2b8b2c2b9ef05f66414da00c
// Verbatim native count parser, count RPC, inventory load, snapshot reuse and request governor.
// Adaptations: injected browser Supabase singleton, coin-only registry, raw web row projection.
import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
export const NATIVE_INVENTORY_REVISION = 'd81d55a77ef8ce4a2b8b2c2b9ef05f66414da00c';
export const NATIVE_COIN_SPECIALISTS = ["coins","islamic_silver","banknotes","gold","silver","jewellery_precious_metals","ancient_artefacts","coins_uk","coins_world","coins_currency","numismatic"];
export type NativeRow={id:string;item:Record<string,unknown>;listing?:Record<string,unknown>;sortAt:string;inventoryTab?:'stock'|'draft'|'live'|'sold'|'archived'};
type InventoryViewItem=NativeRow;
type Item=NativeRow;
type ListingWithItem=Record<string,unknown>;
interface InventoryRead {items:Item[];listings:ListingWithItem[];canonicalCounts?:CanonicalInventoryCounts;error:string|null}
export interface CanonicalInventoryCounts {
 total:number; units:number; stock:number; draft:number; live:number; sold:number; archived:number; liveListings:number;
 revision?:string; statusCounts?:Record<string,number>;
}
export const emptyCanonicalCounts = ():CanonicalInventoryCounts => ({total:0,units:0,stock:0,draft:0,live:0,sold:0,archived:0,liveListings:0});
export function parseCanonicalCounts(data:unknown):CanonicalInventoryCounts {
 if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('Canonical inventory counts unavailable.');
 const row=data as Record<string,unknown>;const counts=emptyCanonicalCounts();
 for(const field of ['total','units','stock','draft','live','sold','archived','liveListings'] as const){
  const value=row[field==='liveListings'?'live_listings':field];
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0)throw new Error('Canonical inventory count contract was not confirmed.');
  counts[field]=value;
 }
 if(counts.stock+counts.draft+counts.live+counts.sold+counts.archived!==counts.total)throw new Error('Canonical item classification is inconsistent.');
 if(row.revision!==undefined){
  if(typeof row.revision!=='string'||!/^[a-f0-9]{32}$/.test(row.revision))throw new Error('Inventory revision was not confirmed.');
  counts.revision=row.revision;
 }
 if(row.status_counts!==undefined){
  if(!row.status_counts||typeof row.status_counts!=='object'||Array.isArray(row.status_counts))throw new Error('Status counts were not confirmed.');
  const statusCounts:Record<string,number>={};
  for(const [status,value] of Object.entries(row.status_counts)){
   if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0)throw new Error('Status count contract was not confirmed.');
   statusCounts[status]=value;
  }
  if(Object.values(statusCounts).reduce((sum,value)=>sum+value,0)!==counts.total)throw new Error('Status totals do not match canonical inventory.');
  counts.statusCounts=statusCounts;
 }
 return counts;
}
// Bounded metadata-only diagnostic ring. Never store request keys, identities, bodies or credentials.
type PerformanceStage = 'database_read' | 'sync_api' | 'image_upload' | 'image_verify' | 'identification' | 'publication';
interface PerformanceSample { stage: PerformanceStage; durationMs: number; outcome: 'success' | 'failure'; measuredAt: number }
const samples: PerformanceSample[] = [];
const counters = new Map<string, number>();
function recordPerformance(stage: PerformanceStage, durationMs: number, outcome: 'success' | 'failure' = 'success') {
 if (!Number.isFinite(durationMs) || durationMs < 0) return;
 samples.push({ stage, durationMs: Math.round(durationMs), outcome, measuredAt: Date.now() });
 if (samples.length > 500) samples.splice(0, samples.length - 500);
}
function recordPrevention(kind: 'read_flight' | 'sync_flight' | 'unchanged_inventory' | 'photo_flight' | 'publication_flight') { counters.set(kind, (counters.get(kind) ?? 0) + 1); }
async function measurePerformance<T>(stage: PerformanceStage, operation: () => PromiseLike<T>, failed: (value: T) => boolean = () => false): Promise<T> {
 const started = Date.now();
 try { const value = await operation(); recordPerformance(stage, Date.now() - started, failed(value) ? 'failure' : 'success'); return value; }
 catch (cause) { recordPerformance(stage, Date.now() - started, 'failure'); throw cause; }
}
function percentile(sorted: number[], fraction: number): number | null {
 if (!sorted.length) return null;
 const position = (sorted.length - 1) * fraction, left = Math.floor(position), right = Math.ceil(position);
 return Math.round(sorted[left] + (sorted[right] - sorted[left]) * (position - left));
}
function readPerformanceDiagnostics() {
 const stages: PerformanceStage[] = ['database_read', 'sync_api', 'image_upload', 'image_verify', 'identification', 'publication'];
 return { window: 'Latest 500 operations in this JS runtime; no native startup or server SQL claim', counters: Object.fromEntries(counters), stages: stages.map(stage => {
  const rows = samples.filter(sample => sample.stage === stage), times = rows.map(sample => sample.durationMs).sort((a,b) => a-b);
  return { stage, samples: rows.length, failures: rows.filter(row => row.outcome === 'failure').length, medianMs: percentile(times, 0.5), p90Ms: percentile(times, 0.9) };
 }) };
}

const signInRequiredMessage = 'Your sign-in session is no longer valid. Sign in again to continue.';
function isAuthenticationFailure(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  return message === signInRequiredMessage || /\[(?:Code: )?401\]|\bHTTP 401\b|invalid or expired authentication|invalid jwt|jwt expired|authentication required|session_not_found|refresh_token_not_found|refresh_token_already_used|session from session_id claim.*does not exist/i.test(message);
}
function isBackendUnavailable(message: unknown): boolean {
  const text = typeof message === 'string' ? message : '';
  if (isAuthenticationFailure(text) || /\[(?:401|402|403)\]|\b42501\b|access denied|entitlement required|invalid or expired authentication|session changed|scope mismatch/i.test(text)) return false;
  return /connection pool|acquiring connection|pool timeout|gateway timeout|timed out|timeout|network request failed|failed to fetch|could not be reached|could not reach|HTTP (?:499|502|503|504)|\[(?:499|502|503|504)\]|\[Code: (?:499|502|503|504)\]|service unavailable|\b57014\b|temporarily unavailable/i.test(text);
}
function resolveProductionNiche(value:string|null|undefined){return value==='coins'?'coins':null;}
function getProductionNicheSpecialistIds(value:string|null|undefined){return value==='coins'?[...NATIVE_COIN_SPECIALISTS]:[];}
function mapProjectedInventory(row:any):NativeRow{
 const item=row.item, listing=row.listing, id=row.item_id??item?.id;
 if(!id||!item||!NATIVE_COIN_SPECIALISTS.includes(String(row.specialist_id??item.specialist_id))||(item.id&&item.id!==id)||(item.tenant_id&&row.tenant_id&&item.tenant_id!==row.tenant_id)||(listing&&(listing.item_id&&listing.item_id!==id)))throw new Error('Canonical item identity is inconsistent.');
 return {id,item:{...item,id},listing:listing??undefined,sortAt:String(row.sort_at??item.created_at??'')};
}
export function createNativeInventoryReader(getSupabaseClient:()=>SupabaseClient){
type ReadPriority = 'access' | 'foreground' | 'background';
const priorities: Record<ReadPriority, number> = { access: 0, foreground: 1, background: 2 };
const flights = new Map<string, Promise<unknown>>();
const failures = new Map<string, { until: number; attempts: number; message: string }>();
const clients = new WeakMap<object, number>();
let clientNumber = 0;
let active = 0;
let activeBackground = 0;
interface Job { priority: number; start: () => void; expired: () => boolean }
const queue: Job[] = [];

/** No new client, persisted access cache or credential logging. Session identity is part of every flight. */
async function readScope(): Promise<string> {
  const client = getSupabaseClient();
  if (!clients.has(client)) clients.set(client, ++clientNumber);
  const session = client.auth ? await client.auth.getSession() : null;
  if (session?.error) throw new Error(session.error.message);
  // Client identity isolates test doubles; production additionally binds the existing auth session.
  return `${clients.get(client)}:${session?.data.session?.access_token ?? 'no-session'}`;
}
/** Private in-memory data partition; never log or persist this session key. Not an access grant. */
function backendDataScope(): Promise<string> { return readScope(); }
function pump() {
  queue.sort((a, b) => a.priority - b.priority);
  while (active < 2 && queue.length) {
    // Bulk hydration must never occupy both connections. Keep a slot available
    // for a foreground summary or fresh account/entitlement verification.
    const index = queue.findIndex(job => job.priority !== priorities.background || activeBackground === 0);
    if (index < 0) break;
    const [job] = queue.splice(index, 1);
    if (!job.expired()) {
      active++;
      if (job.priority === priorities.background) activeBackground++;
      job.start();
    }
  }
}
function backendReadsBusy(): boolean { return active > 0 || queue.length > 0; }

/** Share work only while pending; never reuse an earlier authorization decision as a new grant. */
async function shareBackendRequest<T>(key: string, operation: () => Promise<T>): Promise<T> {
  return shareScopedRequest(await readScope(), key, operation);
}

// Carry one captured session through deduplication, dispatch and completion.
// Recapturing here could put an old queued operation in a new session's flight.
async function shareScopedRequest<T>(scope: string, key: string, operation: () => Promise<T>): Promise<T> {
  const scopedKey = `${scope}:${key}`;
  const existing = flights.get(scopedKey);
  if (existing) { recordPrevention('read_flight'); return existing as Promise<T>; }
  const request = Promise.resolve().then(operation);
  flights.set(scopedKey, request);
  try { return await request; }
  finally { if (flights.get(scopedKey) === request) flights.delete(scopedKey); }
}

/** Bounded READ/RPC only. Every PostgREST caller must pass the signal to abortSignal().
 * No automatic retries or mutation replay. Queue wait and dispatched read have separate bounded deadlines.
 * HTTP abort cannot guarantee SQL cancellation on OnSpace: server statement_timeout is still required.
 */
async function backendRead<T>(key: string, operation: (signal: AbortSignal) => PromiseLike<T>, priority: ReadPriority = 'foreground', timeoutMs = 12000): Promise<T> {
  const scope = await readScope();
  return shareScopedRequest(scope, `read:${key}`, async () => {
    const scopedKey = `${scope}:${key}`;
    const failure = failures.get(scopedKey);
    if (failure && Date.now() < failure.until) throw new Error(failure.message);
    return new Promise<T>((resolve, reject) => {
      const measuredStart = Date.now();
      const controller = new AbortController();
      let finished = false;
      let started = false;
      let timer: ReturnType<typeof setTimeout>;
      const settle = (error?: Error, value?: T) => {
        if (finished) return;
        finished = true; clearTimeout(timer);
        recordPerformance('database_read', Date.now() - measuredStart, error ? 'failure' : 'success');
        if (started) {
          active--;
          if (priority === 'background') activeBackground--;
        } else { const index = queue.indexOf(job); if (index >= 0) queue.splice(index, 1); }
        if (error) {
          // Queue saturation is local contention, not a failed backend request.
          if (started && isBackendUnavailable(error.message)) {
            const attempts = Math.min(4, (failure?.attempts ?? 0) + 1);
            failures.set(scopedKey, { attempts, until: Date.now() + Math.min(60000, 5000 * 2 ** (attempts - 1)), message: error.message });
          } else if (started) failures.delete(scopedKey);
          reject(error);
        } else { failures.delete(scopedKey); resolve(value as T); }
        // Bound the failure registry without retaining successful results or access grants.
        if (failures.size > 128) for (const [id, entry] of failures) if (entry.until < Date.now()) failures.delete(id);
        pump();
      };
      const job: Job = {
        priority: priorities[priority], expired: () => finished,
        start: () => {
          started = true;
          clearTimeout(timer);
          timer = setTimeout(() => {
            controller.abort();
            settle(new Error('Backend request timed out. Wait briefly before retrying; no authorization decision was returned.'));
          }, timeoutMs);
          void Promise.resolve().then(async () => {
            // A queued RPC must never run under a replacement login. In particular,
            // module activation uses this governor; post-response checks alone are too late.
            if (finished || controller.signal.aborted) throw new Error('Backend request expired before dispatch.');
            if (await readScope() !== scope) throw new Error('Authenticated session changed before backend dispatch.');
            if (finished || controller.signal.aborted) throw new Error('Backend request expired before dispatch.');
            return operation(controller.signal);
          }).then(async value => {
            if (finished) return;
            const result = value as { error?: { message?: string; code?: string; context?: Response }; status?: number };
            if (result?.error) {
              let message = result.error.message ?? 'Backend read failed';
              const status = result.error.context?.status ?? result.status;
              if (result.error.context?.text) {
                try { const text = await result.error.context.text(); if (text) message = text.slice(0, 500); } catch { /* retain transport error */ }
              }
              throw new Error(`${status ? `[${status}] ` : ''}${result.error.code ? `${result.error.code}: ` : ''}${message}`);
            }
            if (await readScope() !== scope) throw new Error('Authenticated session changed during backend read.');
            settle(undefined, value);
          }).catch(cause => settle(cause instanceof Error ? cause : new Error('Backend read failed')));
        },
      };
      timer = setTimeout(() => {
        controller.abort();
        settle(new Error('Backend request queue timed out before dispatch. Retry shortly; no authorization decision was returned.'));
      }, timeoutMs);
      queue.push(job); pump();
    });
  });
}
interface Entry<T> { revision: string; value: T; savedAt: number }
const entries = new Map<string, Entry<unknown>>();
const maxAge = 5 * 60 * 1000;
function readUnchangedInventory<T>(scope: string, revision: string | null): T | null {
 const entry = entries.get(scope);
 if (!revision || !entry || entry.revision !== revision || Date.now() - entry.savedAt > maxAge) { entries.delete(scope); return null; }
 recordPrevention('unchanged_inventory');
 return entry.value as T;
}
function rememberInventory<T>(scope: string, revision: string | null, value: T): void {
 if (!revision) return;
 entries.delete(scope); entries.set(scope, { revision, value, savedAt: Date.now() });
 for (const [key, entry] of entries) if (Date.now() - entry.savedAt > maxAge) entries.delete(key);
 while (entries.size > 4) entries.delete(entries.keys().next().value!);
}
function forgetInventory(scope: string) { entries.delete(scope); }
/** All platforms use this existing RLS-enforced RPC; totals never come from listings or visible search results. */
function readCanonicalInventoryCounts(tenantId:string,nicheId:string):Promise<CanonicalInventoryCounts>{
 const niche=resolveProductionNiche(nicheId);
 if(!tenantId.trim()||!niche)return Promise.reject(new Error('Verified tenant and niche are required.'));
 return shareBackendRequest(`canonical-counts:${tenantId}:${niche}`,async()=>{
  const {data,error}=await backendRead(`tab-counts:${tenantId}:${niche}`,signal=>getSupabaseClient().rpc('swish_inventory_tab_counts',{p_tenant_id:tenantId,p_niche_id:niche}).abortSignal(signal));
  if(error)throw new Error(error.message);
  return parseCanonicalCounts(data);
 });
}
async function loadInventoryView(tenantId:string,nicheId:string):Promise<InventoryRead>{
 const canonicalNiche=resolveProductionNiche(nicheId),specialists=getProductionNicheSpecialistIds(canonicalNiche);
 if(!tenantId?.trim()||!canonicalNiche||!specialists.length)return {items:[],listings:[],error:'A verified account and registered niche are required.'};
 return shareBackendRequest(`inventory-view:${tenantId}:${canonicalNiche}`,async()=>{
  let cacheScope='',stage='Inventory counts';
  try{
   const sessionScope=await backendDataScope();cacheScope=`${sessionScope}:${tenantId}:${canonicalNiche}`;
   const canonicalCounts=await readCanonicalInventoryCounts(tenantId,canonicalNiche);
   if(await backendDataScope()!==sessionScope)throw new Error('Authenticated session changed during inventory read.');
   // Every reuse follows a fresh paid/RLS count RPC. No old access decision grants another read.
   const retained=readUnchangedInventory<InventoryRead>(cacheScope,canonicalCounts.revision??null);
   if(retained)return {...retained,canonicalCounts};
   const rows:InventoryViewItem[]=[];
   for(let offset=0;offset<50000;offset+=200){
    stage=`Inventory records (from ${offset+1})`;
    const page=await backendRead(`canonical-items:${tenantId}:${canonicalNiche}:${offset}`,signal=>getSupabaseClient().from('swish_inventory_canonical_rows').select('*').eq('tenant_id',tenantId).in('specialist_id',specialists).order('sort_at',{ascending:false}).order('item_id',{ascending:true}).range(offset,offset+199).abortSignal(signal),'background');
    if(page.error)throw new Error(page.error.message);
    for(const raw of page.data??[]){if(!['stock','draft','live','sold','archived'].includes(raw.inventory_tab))throw new Error('Canonical item state was not confirmed.');rows.push({...mapProjectedInventory(raw),inventoryTab:raw.inventory_tab});}
    if((page.data?.length??0)<200){
     const unique=[...new Map(rows.map(row=>[row.id,row])).values()];
     if(unique.length!==canonicalCounts.total)throw new Error('Inventory changed during the read. Refresh to verify the complete canonical collection.');
     if(canonicalCounts.revision){stage='Inventory reconciliation';const latest=await readCanonicalInventoryCounts(tenantId,canonicalNiche);if(latest.revision!==canonicalCounts.revision)throw new Error('Inventory changed during the read. Refresh to verify the complete canonical collection.');}
     if(await backendDataScope()!==sessionScope)throw new Error('Authenticated session changed during inventory read.');
     const result:InventoryRead={items:unique as Item[],listings:unique.flatMap(row=>row.listing?[row.listing]:[]),canonicalCounts,error:null};
     rememberInventory(cacheScope,canonicalCounts.revision??null,result);return result;
    }
   }
   throw new Error('Inventory exceeds the bounded query size. Narrow the scope.');
  }catch(cause){if(cacheScope)forgetInventory(cacheScope);return {items:[],listings:[],error:stage+': '+(cause instanceof Error?cause.message:'Canonical inventory unavailable.')};}
 });
}
// Account orchestration copied from native SWISH tenantService, subscriptionService,
// authSessionRecoveryService and moduleAccessService. No server functions duplicated.
type ProductionNicheId = "coins"|"motocross"|"bicycles"|"clothing"|"trading_cards"|"antiques"|"fossils"|"beauty"|"tech"|"surplus_flip"|"tunes_flip"|"collectibles"|"stamps";
const PRODUCTION_NICHE_IDS:ProductionNicheId[]=["coins","motocross","bicycles","clothing","trading_cards","antiques","fossils","beauty","tech","surplus_flip","tunes_flip","collectibles","stamps"];
const isProductionNiche=(id:unknown):id is ProductionNicheId=>typeof id==='string'&&PRODUCTION_NICHE_IDS.includes(id as ProductionNicheId);
const signInRequiredMessage = 'Your sign-in session is no longer valid. Sign in again to continue.';
const authConnectionMessage = 'Authentication service temporarily unavailable. Please retry when connected.';
const sessionChangedMessage = 'Authenticated session changed. Retry verification with your current sign-in.';
const recoveryFlights = new WeakMap<object, Map<string, Promise<SessionRecoveryResult>>>();

interface SessionRecoveryResult { accessToken: string | null; error: string | null; requiresSignIn: boolean }

/** Authentication failure only: a denied tenant/niche or payment is never a reason to refresh/logout. */
function isAuthenticationFailure(message: unknown): boolean {
  if (typeof message !== 'string') return false;
  return message === signInRequiredMessage || /\[(?:Code: )?401\]|\bHTTP 401\b|invalid or expired authentication|invalid jwt|jwt expired|authentication required|session_not_found|refresh_token_not_found|refresh_token_already_used|session from session_id claim.*does not exist/i.test(message);
}
function failed(error: string, requiresSignIn = false): SessionRecoveryResult {
  return { accessToken: null, error, requiresSignIn };
}
function terminalAuthError(error: { status?: number; name?: string; code?: string; message?: string }): boolean {
  if (error.name === 'AuthSessionMissingError') return true;
  if (/refresh_token_not_found|refresh_token_already_used|session_not_found|bad_jwt/.test(error.code ?? '')) return true;
  // Auth service 4xx rejects the refresh credential. Network/5xx errors do not invalidate a login.
  return typeof error.status === 'number' && error.status >= 400 && error.status < 500 && error.status !== 429;
}
function authDeadline<T>(operation: () => PromiseLike<T>, timeoutMs = 8000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(authConnectionMessage)), timeoutMs);
    Promise.resolve().then(operation).then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** Existing Supabase client only; one bounded refresh for a rejected JWT, never a new login or grant.
 * Tokens stay in memory and are never logged, exported, or persisted by this service.
 */
function recoverAuthenticatedSession(rejectedAccessToken: string): Promise<SessionRecoveryResult> {
  const client = getSupabaseClient();
  let flights = recoveryFlights.get(client);
  if (!flights) { flights = new Map(); recoveryFlights.set(client, flights); }
  const existing = flights.get(rejectedAccessToken);
  if (existing) return existing;
  const task = (async (): Promise<SessionRecoveryResult> => {
    let subscription: { unsubscribe: () => void } | undefined;
    let replaced = false;
    try {
      const before = await authDeadline(() => client.auth.getSession());
      if (before.error) return terminalAuthError(before.error) ? failed(signInRequiredMessage, true) : failed(authConnectionMessage);
      const session = before.data.session;
      if (!session?.access_token || !session.user?.id) return failed(signInRequiredMessage, true);
      // Never move an old request into a replacement session, even for the same user.
      if (session.access_token !== rejectedAccessToken) return failed(sessionChangedMessage);
      if (!session.refresh_token) return failed(signInRequiredMessage, true);
      const userId = session.user.id;
      subscription = client.auth.onAuthStateChange((_event, nextSession) => {
        if (_event === 'SIGNED_OUT' || _event === 'SIGNED_IN' || (nextSession && nextSession.user.id !== userId)) replaced = true;
      }).data.subscription;
      const refreshed = await authDeadline(() => client.auth.refreshSession());
      if (replaced) return failed(sessionChangedMessage);
      if (refreshed.error) return terminalAuthError(refreshed.error) ? failed(signInRequiredMessage, true) : failed(authConnectionMessage);
      if (!refreshed.data.session?.access_token) return failed(signInRequiredMessage, true);
      if (refreshed.data.session.user.id !== userId) return failed(sessionChangedMessage);
      const current = await authDeadline(() => client.auth.getSession());
      if (replaced) return failed(sessionChangedMessage);
      if (current.error) return terminalAuthError(current.error) ? failed(signInRequiredMessage, true) : failed(authConnectionMessage);
      if (!current.data.session) return failed(signInRequiredMessage, true);
      if (current.data.session.user.id !== userId || current.data.session.access_token !== refreshed.data.session.access_token) return failed(sessionChangedMessage);
      return { accessToken: current.data.session.access_token, error: null, requiresSignIn: false };
    } catch { return failed(authConnectionMessage); }
    finally { subscription?.unsubscribe(); }
  })();
  flights.set(rejectedAccessToken, task);
  void task.finally(() => { if (flights?.get(rejectedAccessToken) === task) flights.delete(rejectedAccessToken); });
  return task;
}
interface Tenant {
  id: string;
  name: string;
  slug: string;
  subscriptionTier: string;
  activeSpecialists: string[];
  settings: TenantSettings;
  createdAt: string;
  updatedAt: string;
}

interface TenantSettings {
  currency: string;
  highValueThreshold: number;
  automationLevel: string;
  defaultMarketplaces: string[];
  minMargin: number;
  minROI: number;
  maxAcquisitionBudget: number;
}

interface TenantMembership {
  id: string;
  tenantId: string;
  userId: string;
  role: string;
  isOwner: boolean;
  createdAt: string;
}

function mapTenant(row: any): Tenant {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    subscriptionTier: row.subscription_tier,
    activeSpecialists: row.active_specialists ?? [],
    settings: row.settings ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
async function getUserPrimaryTenant(): Promise<{ tenant: Tenant | null; error: string | null }> {
  try {
    const { data } = await backendRead('primary-tenant', signal => getSupabaseClient().from('tenants').select('*').order('created_at', { ascending: true }).limit(1).abortSignal(signal), 'access');
    return { tenant: data?.[0] ? mapTenant(data[0]) : null, error: null };
  } catch (cause) { return { tenant: null, error: cause instanceof Error ? cause.message : 'Business account read failed' }; }
}
interface SubscriptionStatus {
  subscribed: boolean;
  /** Trusted role supplied by the existing server-side owner helper. Never user metadata. */
  platformOwner?: boolean;
  productId: string | null;
  priceId: string | null;
  subscriptionEnd: string | null;
  /** Server-computed set of niches covered by verified active Stripe subscriptions. */
  nicheEntitlements: ProductionNicheId[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function invokeEdgeFunction<T = any>(
  name: string,
  body: Record<string, any> = {},
): Promise<{ data: T | null; error: string | null }> {
  const supabase = getSupabaseClient();
  // Only this read-only membership check may retry after a rejected JWT.
  // Checkout, portal and all other mutations retain their single-request behavior.
  let response;
  try {
    if (name === 'swish-check-subscription') {
      const sessionResult = await supabase.auth.getSession();
      if (sessionResult.error) throw new Error(sessionResult.error.message);
      const token = sessionResult.data.session?.access_token;
      if (!token) throw new Error(signInRequiredMessage);
      const readVerification = (accessToken: string) => backendRead(`subscription:${JSON.stringify(body)}`, async signal => {
        const current = await supabase.auth.getSession();
        if (current.error) throw new Error(current.error.message);
        if (current.data.session?.access_token !== accessToken) throw new Error('Authenticated session changed before verification. Retry with your current sign-in.');
        // Explicitly send the user JWT, never an anonymous fallback or the rejected token.
        return supabase.functions.invoke(name, { body, signal, headers: { Authorization: `Bearer ${accessToken}` } });
      }, 'access', 20000);
      try {
        response = await readVerification(token);
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : '';
        if (!isAuthenticationFailure(message)) throw cause;
        const recovered = await recoverAuthenticatedSession(token);
        if (recovered.error || !recovered.accessToken) throw new Error(recovered.error ?? signInRequiredMessage);
        try { response = await readVerification(recovered.accessToken); }
        catch (retryCause) {
          if (isAuthenticationFailure(retryCause instanceof Error ? retryCause.message : '')) throw new Error(signInRequiredMessage);
          throw retryCause;
        }
      }
    } else response = await supabase.functions.invoke(name, { body });
  } catch (cause) { return { data: null, error: cause instanceof Error ? cause.message : 'Subscription verification unavailable' }; }
  const { data, error } = response;

  if (error) {
    let msg = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const text = await error.context?.text();
        msg = `[${error.context?.status ?? 500}] ${text || error.message}`;
      } catch {
        msg = error.message;
      }
    }
    return { data: null, error: msg };
  }

  return { data: data as T, error: null };
}

// ── Check subscription status ─────────────────────────────────────────────────

async function checkSubscription(tenantId?: string): Promise<{
  status: SubscriptionStatus | null;
  error: string | null;
}> {
  const { data, error } = await invokeEdgeFunction<{
    subscribed: boolean;
    product_id: string | null;
    price_id: string | null;
    subscription_end: string | null;
    niche_entitlements?: unknown;
    is_platform_owner?: boolean;
  }>('swish-check-subscription', tenantId ? { tenantId } : {});

  if (error || !data) {
    return { status: null, error: error ?? 'Subscription check failed' };
  }

  return {
    status: {
      subscribed: data.subscribed,
      platformOwner: typeof data.is_platform_owner === 'boolean' ? data.is_platform_owner : undefined,
      productId: data.product_id,
      priceId: data.price_id,
      subscriptionEnd: data.subscription_end,
      // Treat the Edge Function response as untrusted input. Only canonical
      // production niches may be represented as Stripe entitlements.
      nicheEntitlements: Array.isArray(data.niche_entitlements)
        ? data.niche_entitlements.filter(
            (id): id is ProductionNicheId => typeof id === 'string' && isProductionNiche(id),
          )
        : [],
    },
    error: null,
  };
}
interface ModuleAccessSnapshot { owner: boolean; nicheIds: ProductionNicheId[]; verifiedAt: number; tenantId: string; billingStatus: SubscriptionStatus | null }
/** Billing and platform role are verified by existing backend identity, not user metadata. */
async function loadModuleAccess(tenantId: string): Promise<{ snapshot: ModuleAccessSnapshot | null; error: string | null }> {
  return shareBackendRequest(`module-access:${tenantId}`, async () => {
  const client = getSupabaseClient();
  try {
    // One existing Edge Function verifies membership, owner role and billing. Avoid asking twice.
    const billing = await checkSubscription(tenantId);
    if (billing.error || !billing.status) return { snapshot: null, error: billing.error ?? 'Membership verification unavailable.' };
    // Backward-compatible with an older deployed function that does not return the trusted role.
    const ownerResult = typeof billing.status.platformOwner === 'boolean'
      ? { data: billing.status.platformOwner, error: null }
      : await backendRead('platform-owner', signal => client.rpc('swish_is_platform_owner').abortSignal(signal), 'access');
    if (ownerResult.error) {
      const detail = ownerResult.error.message || 'Owner verification RPC unavailable.';
      return { snapshot: null, error: /schema cache|could not find the function|pgrst202|does not exist/i.test(detail)
        ? 'The SWISH owner-verification database function is missing or the API schema cache is stale. Apply the SWISH backend migrations and reload the database schema. Your access has not been changed.'
        : detail };
    }
    const owner = ownerResult.data === true;
    if (!owner && (billing.error || !billing.status)) return { snapshot: null, error: billing.error ?? 'Membership verification unavailable.' };
    const nicheIds = owner ? [...PRODUCTION_NICHE_IDS] : [...new Set((billing.status?.nicheEntitlements ?? []).filter(isProductionNiche))];
    return { snapshot: { owner, nicheIds, tenantId, billingStatus: billing.status, verifiedAt: Date.now() }, error: null };
  } catch (cause) { return { snapshot: null, error: cause instanceof Error ? cause.message : 'Membership verification could not be reached. Retry.' }; }
  });
}
async function activateModuleScope(tenantId: string, nicheId: ProductionNicheId | null): Promise<{ error: string | null }> {
  if (!tenantId || (nicheId !== null && !isProductionNiche(nicheId))) return { error: 'Registered account and niche required.' };
  try {
    // swish_open_module remains the only activation command. No automatic retry or cached grant.
    const { data, error } = await backendRead(`open-module:${tenantId}:${nicheId}`, signal => getSupabaseClient().rpc('swish_open_module', { p_tenant_id: tenantId, p_niche_id: nicheId }).abortSignal(signal), 'access');
    return { error: error ? error.message || 'This module could not be authorized. Refresh your memberships and retry.' : data === true ? null : 'Module selection was not confirmed.' };
  } catch (cause) { return { error: cause instanceof Error ? cause.message : 'Module selection could not reach the backend. Retry.' }; }
}
async function verifyAccount(userId:string){
 const {data,error}=await getSupabaseClient().auth.getSession();
 if(error||!data.session||data.session.user.id!==userId)throw new Error(signInRequiredMessage);
}
async function resolvePrimaryTenant(userId:string){
 await verifyAccount(userId);
 const result=await getUserPrimaryTenant();
 await verifyAccount(userId);
 if(result.error)throw new Error('Tenant verification: '+result.error);
 if(!result.tenant)throw new Error('No existing SWISH tenant was found for this account.');
 return result.tenant;
}
async function verifyCoinMembership(userId:string,tenantId:string){
 await verifyAccount(userId);
 const result=await loadModuleAccess(tenantId);
 await verifyAccount(userId);
 if(result.error||!result.snapshot)throw new Error('Membership verification: '+(result.error||'No membership snapshot.'));
 if(!result.snapshot.nicheIds.includes('coins'))throw new Error('This account is not entitled to the Coins specialist app.');
 return result.snapshot;
}
async function openCoinWorkspace(userId:string,tenantId:string){
 return shareBackendRequest('verified-coins:'+userId+':'+tenantId,async()=>{
  const membership=await verifyCoinMembership(userId,tenantId);
  const result=await activateModuleScope(tenantId,'coins');
  if(result.error)throw new Error('Coins module activation: '+result.error);
  await verifyAccount(userId);
  const current=await backendRead('current-module',signal=>getSupabaseClient().rpc('swish_current_module').abortSignal(signal),'access');
  if(current.error||current.data?.tenant_id!==tenantId||current.data?.niche_id!=='coins')throw new Error('Coins module readback did not confirm this tenant.');
  await verifyAccount(userId);
  return membership;
 });
}
/** Browsing uses the same server module authorization as SWISHFlip Listings.
 * The successful open RPC evaluates membership and niche entitlement at the server.
 * Stripe/billing discovery is not a second mandatory gate for saved collection reads.
 * Only a positive trusted role RPC enables owner UI; an unavailable role hides it.
 */
async function openCoinBrowseWorkspace(userId:string,tenantId:string){
 return shareBackendRequest('browse-coins:'+userId+':'+tenantId,async()=>{
  await verifyAccount(userId);
  const opened=await activateModuleScope(tenantId,'coins');
  if(opened.error)throw new Error('Coins module activation: '+opened.error);
  await verifyAccount(userId);
  const current=await backendRead('current-module',signal=>getSupabaseClient().rpc('swish_current_module').abortSignal(signal),'access').catch(cause=>{throw new Error('Coins module readback: '+(cause instanceof Error?cause.message:'Unavailable'));});
  if(current.error||current.data?.tenant_id!==tenantId||current.data?.niche_id!=='coins')throw new Error('Coins module readback did not confirm this tenant.');
  await verifyAccount(userId);
  const role=await backendRead('platform-owner-browse',signal=>getSupabaseClient().rpc('swish_is_platform_owner').abortSignal(signal),'access',3000).catch(()=>null);
  await verifyAccount(userId);
  return {owner:role?.data===true&&!role.error,nicheIds:['coins'] as ProductionNicheId[],verifiedAt:Date.now()};
 });
}
 return {loadInventoryView,readCanonicalInventoryCounts,resolvePrimaryTenant,verifyCoinMembership,openCoinWorkspace,openCoinBrowseWorkspace};
}

const nativeClients=new WeakMap<SupabaseClient,ReturnType<typeof createNativeInventoryReader>>();
export function nativeSwishClient(client:SupabaseClient){let service=nativeClients.get(client);if(!service){service=createNativeInventoryReader(()=>client);nativeClients.set(client,service);}return service;}
