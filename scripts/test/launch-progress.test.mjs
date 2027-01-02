import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('collector cabinet uses bounded reads, in-memory position and lazy verified thumbnail fallback',()=>{
 const c=read('src/pages/Collection.tsx'),hooks=read('src/hooks/useCollectionQueries.ts'),s=read('src/lib/sharedCoins.ts'),card=read('src/components/features/collection/CabinetCoin.tsx'),photo=read('src/components/features/collection/CabinetPhoto.tsx');
 assert.match(c,/useCollectionInventory/);assert.match(hooks,/useInfiniteQuery/);assert.match(c,/rows\.slice\(0,visible\)/);
 assert.match(s,/range\(offset,offset\+limit-1\)/);assert.match(card,/preferredCoinThumbnail/);assert.match(card,/<CabinetPhoto/);assert.match(photo,/loading="lazy"/);assert.match(photo,/failed\?original:src/);
 assert.match(hooks,/refetchOnWindowFocus:false/);assert.match(c,/useCollectionPosition/);
});
test('home loads compact summaries and only two recent coins independently of full inventory',()=>{
 const s=read('src/lib/sharedCoins.ts'),home=read('src/pages/Overview.tsx');
 assert.match(s,/const SUMMARY_COLUMNS='id,quantity,valuation_low,valuation_mid/);
 assert.match(home,/readCollectorPage\(scope!,0,2\)/);assert.match(home,/readSavedSellerPage\(scope!,0,2\)/);assert.match(home,/useCollectionSummary\(scope\)/);
 assert.doesNotMatch(home,/readCoinsForScope/);assert.match(home,/enabled:!!scope/);assert.match(s,/offset\+=rows.length/);
 const columns=s.split('const SUMMARY_COLUMNS=')[1].split(';')[0];assert.doesNotMatch(columns,/source_scan|media|stats|recentSales/);
});
test('collector deletion is explicitly confirmed, scoped and does not invoke eBay',()=>{
 const s=read('src/lib/sharedCoins.ts').split('export async function deleteCollectorCoin')[1].split('export async function readCollectorSummary')[0];
 assert.match(s,/scope\.collector\.ebaySelling/);assert.match(s,/\.delete\(\)\.eq\('tenant_id',scope\.tenantId\)\.eq\('id',id\)/);assert.doesNotMatch(s,/functions\.invoke/);
 assert.match(read('src/pages/CoinDetail.tsx'),/Confirm delete/);assert.match(read('src/pages/CoinDetail.tsx'),/updateCollectionCache/);
});
test('bulk gallery uses the shared pipeline, stable IDs and per-record cache updates',()=>{
 const s=read('src/pages/BatchGallery.tsx');
 assert.match(s,/type="file" multiple/);assert.match(s,/prepareLocalCoin\(photo.file,abort.signal\)/);assert.match(s,/identifyCoin\(scope,images/);assert.match(s,/saveCoin\(scope,job\.id/);assert.match(s,/saveHooverStudio\(scope,id,slots\)/);assert.match(s,/Record as unidentified/);assert.match(s,/refreshCollectionRecord/);
});
test('original-pair save does not wait for optional valuation or prepared cutouts',()=>{
 const s=read('src/pages/Identify.tsx').split("const save=()=>run('Saving…'")[1].split('const download=')[0];
 const saved=s.indexOf('const id=await saveCoin'),cutouts=s.indexOf('frontStudio.settle');assert.ok(saved>=0&&cutouts>saved);
 assert.doesNotMatch(s.slice(0,saved),/await pendingValuation|await frontStudio/);assert.match(s,/lateValuation/);assert.match(s,/refreshCollectionRecord/);
});
