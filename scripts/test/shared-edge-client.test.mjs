import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('all live coin processing entry points route through the shared adapter',()=>{
 for(const p of ['src/hooks/useCoinStudio.ts','src/pages/BatchGallery.tsx','src/components/features/ExistingCoinPhoto.tsx','scripts/overlays/itemStudio.ts'])assert.match(read(p),/prepareSharedCoin as prepareLocalCoin/);
 const adapter=read('src/lib/sharedEdgeCoin.ts');
 assert.match(adapter,/invoke\('swish-edge-remove-background',statusOptions\)/);
 assert.match(adapter,/invoke\('swish-edge-remove-background',options\)/);
 assert.match(adapter,/await verifyScope\(scope\)/);assert.match(adapter,/x.sourceHash!==hash/);
 assert.match(adapter,/retryDirect:false/);assert.match(adapter,/swish-edge-originals/);assert.doesNotMatch(adapter,/route:'control'|swish-edge-evolution/);
 assert.doesNotMatch(read('src/hooks/useCoinStudio.ts'),/prepareLocalCoin\(file,signal,'direct'\)/);assert.doesNotMatch(adapter,/return rollback/);assert.match(adapter,/processingInputHash/);assert.match(adapter,/archived-original/);
 assert.match(read('src/lib/localHooverPersistence.ts'),/photo.edge.sourceHash!==hash/);
});
