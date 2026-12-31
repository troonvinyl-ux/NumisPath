import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
const bundle=await build({stdin:{contents:"export * from './src/lib/collectionModel';export * from './src/lib/coinPhotoStudio';",resolveDir:process.cwd()},tsconfig:'tsconfig.app.json',bundle:true,platform:'node',format:'esm',write:false,define:{'import.meta.env':'{}'}});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const make=(id,canonical_title,country_of_origin,material,quantity)=>m.cabinetCoin({id,tab:'stock',listing:{},sortAt:'',item:{id,canonical_title,country_of_origin,material,quantity}});
test('collection breakdown counts physical coins, includes unknowns and filters exact groups',()=>{
 const rows=[make('1','Roman denarius','Roman Empire','Silver',2),make('2','Greek drachm','Ancient Greece','Bronze',1),make('3','Unattributed','','',3),make('4','Sovereign','United Kingdom','Gold',1)];
 assert.deepEqual(m.cabinetBreakdown(rows,'classification').map(x=>[x.name,x.count]),[['Unknown',3],['Roman',2],['British',1],['Greek',1]]);
 assert.deepEqual(m.cabinetBreakdown(rows,'metalGroup').map(x=>[x.name,x.count]),[['Unknown',3],['Silver / billon',2],['Copper / bronze',1],['Gold',1]]);
 assert.deepEqual(m.filterCabinet(rows,{...m.EMPTY_CABINET_FILTERS,classification:'Roman'}).map(x=>x.entry.id),['1']);
 assert.deepEqual(m.filterCabinet(rows,{...m.EMPTY_CABINET_FILTERS,metalGroup:'Unknown'}).map(x=>x.entry.id),['3']);
 assert.equal(m.coinMetalGroup('Gold plated copper'),'Other / mixed');
});
test('image preference preserves the original and exposes tools only in editing mode',()=>{
 const original='https://example.com/storage/v1/object/public/item-images/item/front.png';
 assert.equal(m.preferredCoinPhoto({media:[original],attributes:{_numispath_photo_choices:{[original]:'original'}}}),original);
 const s=readFileSync('src/components/features/ExistingCoinPhoto.tsx','utf8');
 assert.match(s,/editing&&<div/);assert.match(s,/Use original/);assert.match(s,/Use prepared/);
 const detail=readFileSync('src/pages/CoinDetail.tsx','utf8');
 assert.match(detail,/Edit \/ change images/);assert.match(detail,/editing=\{editImages\}/);
});
