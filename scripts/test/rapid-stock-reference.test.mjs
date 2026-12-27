import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transform} from 'esbuild';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('same rapid stock reference and packet roles in NumisPath seller',async()=>{
 const {code}=await transform(read('src/swish/lib/rapidStockReference.ts'),{loader:'ts',format:'esm'});
 const refs=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 assert.equal(refs.isRapidStockReference('0041'),true);assert.equal(refs.isRapidStockReference(41),false);
 assert.deepEqual([0,1,2,3].map(i=>refs.rapidCaptureSlot(i,'envelope')),['obverse','reverse','envelope','precision']);
 assert.equal(refs.orderStockReference({items:{sku:'0041'}}),'0041');
 assert.match(read('src/sellerMain.tsx'),/path="\/rapid\/coins" element={<RapidCoinListing\/>}/);
 assert.match(read('src/swish/lib/rapidCoinPhotos.ts'),/swish-coin-private-evidence/);
 assert.match(read('src/swish/lib/rapidCoinPreparation.ts'),/photos: photos.filter/);
});
