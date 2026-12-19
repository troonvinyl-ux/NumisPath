import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('collector cabinet uses bounded paged reads and prepared thumbnails with a lazy original fallback',()=>{
 const c=read('src/pages/Collection.tsx'),s=read('src/lib/sharedCoins.ts'),card=read('src/components/features/collection/CabinetCoin.tsx');
 assert.match(c,/useInfiniteQuery/);assert.match(c,/rows\.slice\(0,visible\)/);
 assert.match(s,/range\(offset,offset\+limit-1\)/);assert.match(card,/preferredCoinThumbnail/);assert.match(card,/return \[prepared\|\|original\]/);assert.match(card,/loading="lazy"/);
 assert.match(c,/refetchOnWindowFocus:false/);
});
test('collector home requests narrow totals and only two recent rows',()=>{
 const s=read('src/lib/sharedCoins.ts');assert.match(s,/id,quantity,valuation_mid,currency:attributes/);assert.match(s,/readCollectorPage\(scope,0,2\)/);
});
test('collector deletion is explicitly confirmed, scoped and never invokes eBay',()=>{
 const s=read('src/lib/sharedCoins.ts').split('export async function deleteCollectorCoin')[1].split('export async function readCollectorHome')[0];
 assert.match(s,/scope\.collector\.ebaySelling/);assert.match(s,/\.delete\(\)\.eq\('tenant_id',scope\.tenantId\)\.eq\('id',id\)/);assert.doesNotMatch(s,/functions\.invoke/);
 assert.match(read('src/pages/CoinDetail.tsx'),/Confirm delete/);
});
test('bulk gallery uses same identification and photo pipeline and keeps stable save ids',()=>{
 const s=read('src/pages/BatchGallery.tsx');
 assert.match(s,/type="file" multiple/);assert.match(s,/prepareLocalCoin\(photo.file,abort.signal\)/);assert.match(s,/identifyCoin\(scope,images/);assert.match(s,/saveCoin\(scope,job\.id/);assert.match(s,/saveHooverStudio\(scope,id,slots\)/);assert.match(s,/Record as unidentified/);
});
