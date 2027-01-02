import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const file=new URL('../../src/lib/publicCoinShowcase.ts',import.meta.url);
const load=async()=>Number(process.versions.node.split('.')[0])>=22?import(file.href):import('data:text/javascript;base64,'+Buffer.from((await import('typescript')).default.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:99,module:99}}).outputText).toString('base64'));
const {readPublicCoin,ebayCoinUrl,searchCoins,descriptionText,publicPhoto,coinPrice}=await load();
const base={id:'7ac3a7b0-1234-4321-aaaa-123456789abc',mode:'premium',title:'Roman silver denarius',price:495,ebayItemNumber:'123456789012',material:'Silver',photos:['https://i.ebayimg.com/images/g/s-l1600.jpg','https://bad.example/test.jpg'],sku:'private'};
test('seller selected coin has exact existing eBay link and public-safe data only',()=>{
 const c=readPublicCoin(base);assert.equal(c.price,495);assert.equal(ebayCoinUrl(c),'https://www.ebay.co.uk/itm/123456789012');
 assert.equal(c.photos.length,1);assert.equal(c.sku,undefined);assert.equal(coinPrice(495),'£495.00');
 assert.equal(readPublicCoin({...base,ebayItemNumber:'https://evil.example'}),null);
 assert.equal(readPublicCoin({...base,price:0}),null);
});
test('display-only never exposes a price or buy link even with wrong RPC fields',()=>{
 const c=readPublicCoin({...base,mode:'display'});assert.equal(c.price,null);assert.equal(c.ebayItemNumber,null);assert.equal(ebayCoinUrl(c),null);
});
test('filters support premium, search and metal; display-only prices sort last',()=>{
 const a=readPublicCoin(base),b=readPublicCoin({...base,mode:'display',title:'Greek drachm'}),c=readPublicCoin({...base,mode:'shop',price:10});
 assert.deepEqual(searchCoins([a,b,c],'premium','Roman silver','Silver','recent'),[a]);
 assert.deepEqual(searchCoins([a,b,c],'all','','','price-asc'),[c,a,b]);
});
test('reject non-public photo URLs and render description as safe plain text',()=>{
 assert.equal(publicPhoto('https://i.ebayimg.com/images/x.jpg?token=x'),false);
 assert.equal(publicPhoto('https://iwgaqieyoahmcjfziwga.backend.onspace.ai/storage/v1/object/public/item-images/packet/a.png'),false);
 assert.equal(descriptionText('<script>bad()</script><p>Silver &amp; copper</p>'),'Silver & copper');
});


test('catalogue faceting supports region, denomination, ruler, period and price ranges',()=>{
 const a=readPublicCoin({...base,country:'Roman Empire',denomination:'Denarius',ruler:'Trajan',period:'Ancient'});
 const b=readPublicCoin({...base,mode:'display',country:'Roman Empire',denomination:'Denarius',ruler:'Trajan',period:'Ancient'});
 const c=readPublicCoin({...base,country:'Greece',denomination:'Drachm',ruler:'Alexander',period:'Ancient',price:120});
 assert.deepEqual(searchCoins([a,b,c],'all','','','recent',{country:'Roman Empire',ruler:'Trajan',denomination:'Denarius',period:'Ancient',min:'100',max:'500'}),[a]);
 assert.deepEqual(searchCoins([a,b,c],'all','','','recent',{country:'Roman Empire'}),[a,b]);
});
