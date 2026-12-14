// Native SWISH source: d81d55a77ef8ce4a2b8b2c2b9ef05f66414da00c
// Verbatim native count parser, count RPC, inventory load, snapshot reuse and request governor.
// Adaptations: injected browser Supabase singleton, coin-only registry, raw web row projection.
import type { SupabaseClient } from '@supabase/supabase-js';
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
    const job = queue.shift()!;
    if (!job.expired()) { active++; job.start(); }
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
 * No automatic retries, no mutation replay. Queue waits count toward the deadline.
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
      const settle = (error?: Error, value?: T) => {
        if (finished) return;
        finished = true; clearTimeout(timer);
        recordPerformance('database_read', Date.now() - measuredStart, error ? 'failure' : 'success');
        if (started) active--;
        else { const index = queue.indexOf(job); if (index >= 0) queue.splice(index, 1); }
        if (error) {
          if (isBackendUnavailable(error.message)) {
            const attempts = Math.min(4, (failure?.attempts ?? 0) + 1);
            failures.set(scopedKey, { attempts, until: Date.now() + Math.min(60000, 5000 * 2 ** (attempts - 1)), message: error.message });
          } else failures.delete(scopedKey);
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
      const timer = setTimeout(() => {
        controller.abort();
        settle(new Error('Backend request timed out. Wait briefly before retrying; no authorization decision was returned.'));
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
  let cacheScope='';
  try{
   const sessionScope=await backendDataScope();cacheScope=`${sessionScope}:${tenantId}:${canonicalNiche}`;
   const canonicalCounts=await readCanonicalInventoryCounts(tenantId,canonicalNiche);
   if(await backendDataScope()!==sessionScope)throw new Error('Authenticated session changed during inventory read.');
   // Every reuse follows a fresh paid/RLS count RPC. No old access decision grants another read.
   const retained=readUnchangedInventory<InventoryRead>(cacheScope,canonicalCounts.revision??null);
   if(retained)return {...retained,canonicalCounts};
   const rows:InventoryViewItem[]=[];
   for(let offset=0;offset<50000;offset+=200){
    const page=await backendRead(`canonical-items:${tenantId}:${canonicalNiche}:${offset}`,signal=>getSupabaseClient().from('swish_inventory_canonical_rows').select('*').eq('tenant_id',tenantId).in('specialist_id',specialists).order('sort_at',{ascending:false}).order('item_id',{ascending:true}).range(offset,offset+199).abortSignal(signal));
    if(page.error)throw new Error(page.error.message);
    for(const raw of page.data??[]){if(!['stock','draft','live','sold','archived'].includes(raw.inventory_tab))throw new Error('Canonical item state was not confirmed.');rows.push({...mapProjectedInventory(raw),inventoryTab:raw.inventory_tab});}
    if((page.data?.length??0)<200){
     const unique=[...new Map(rows.map(row=>[row.id,row])).values()];
     if(unique.length!==canonicalCounts.total)throw new Error('Inventory changed during the read. Refresh to verify the complete canonical collection.');
     if(canonicalCounts.revision){const latest=await readCanonicalInventoryCounts(tenantId,canonicalNiche);if(latest.revision!==canonicalCounts.revision)throw new Error('Inventory changed during the read. Refresh to verify the complete canonical collection.');}
     if(await backendDataScope()!==sessionScope)throw new Error('Authenticated session changed during inventory read.');
     const result:InventoryRead={items:unique as Item[],listings:unique.flatMap(row=>row.listing?[row.listing]:[]),canonicalCounts,error:null};
     rememberInventory(cacheScope,canonicalCounts.revision??null,result);return result;
    }
   }
   throw new Error('Inventory exceeds the bounded query size. Narrow the scope.');
  }catch(cause){if(cacheScope)forgetInventory(cacheScope);return {items:[],listings:[],error:cause instanceof Error?cause.message:'Canonical inventory unavailable.'};}
 });
}
 return {loadInventoryView,readCanonicalInventoryCounts};
}
