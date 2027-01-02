import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const load=async p=>{
 if(Number(process.versions.node.split('.')[0])>=22)return import(new URL(p,root).href);
 const ts=(await import('typescript')).default;
 return import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(read(p),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));
};
test('free launch has 250-coin advertised limit without granting backend entitlements',async()=>{
 const {LAUNCH}=await load('src/constants/launch.ts');
 assert.equal(LAUNCH.freeCapacity,250);
 assert.equal(LAUNCH.commerceEnabled,false);
 assert.equal(LAUNCH.shopBrowseEnabled,true);
 assert.equal(LAUNCH.opportunitiesEnabled,true);
 assert.equal(LAUNCH.opportunityResearchEnabled,false);
 assert.match(read('src/components/layout/Brand.tsx'),/LAUNCH\.tagline/);
 assert.equal(LAUNCH.premiumPaymentsVerified,false);
 const {collectorMembership}=await load('src/lib/collectorAccess.ts');
 assert.throws(()=>collectorMembership({status:'ready',collector:{collection_limit:250}}));
});
test('anonymous visitors can open Identify before account-gated processing and saving',()=>{
 const app=read('src/App.tsx'),home=read('src/pages/Index.tsx'),identify=read('src/pages/Identify.tsx');
 assert.match(app,/path="\/identify" element=\{<PublicIdentify\/>\}/);
 assert.match(home,/Link to="\/identify" className="primary-button"><Camera/);
 assert.match(identify,/if\(!account\.session\)\{setError\('Sign in to run coin identification and save it to your collection\.'/);
 assert.match(identify,/if\(!account\.scope\|\|cameraOpen\|\|!front\|\|!back/);
 assert.match(identify,/Photographs remain on this page until you leave; they are not uploaded until you choose Identify/);
});
test('verified SWISH owners use their existing workspace instead of a free collector grant',()=>{
 const source=read('src/lib/sharedCoins.ts'),ownerBranch=source.indexOf('if(collector&&!collector.ebaySelling)');
 const collectorBranch=source.indexOf('if(collector){',ownerBranch);
 assert.ok(ownerBranch>=0&&collectorBranch>ownerBranch);
 const ownerResolution=source.slice(ownerBranch,collectorBranch);
 assert.match(ownerResolution,/swish_is_platform_owner/);
 assert.match(ownerResolution,/role\.data===true\)return openNativeScope\(\)/);
 assert.match(source,/const openNativeScope=async/);
 assert.match(source,/openCoinBrowseWorkspace\(userId,tenant\.id\)/);
 assert.match(source,/const scope:Scope=\{userId,tenantId:collector\.tenantId,owner:false/);
});
test('checkout is gated while the public read-only coin shop is accessible',()=>{
 const app=read('src/App.tsx');
 for(const path of ['/sell-your-collection/*','shop-management/*'])
  assert.ok(app.includes('path="'+path+'" element={LAUNCH.commerceEnabled?'),path);
 assert.match(app,/path="\/shop" element=\{<PublicCoinShop\/>\}/);
 assert.match(app,/path="\/shop\/:id" element=\{<PublicCoinShop\/>\}/);
 assert.match(read('src/pages/PublicCoinShop.tsx'),/functions.invoke\('swish-commerce'/);
 assert.match(read('src/pages/PublicCoinShop.tsx'),/action:'numispath_catalogue'/);
 assert.match(read('src/pages/PublicCoinShop.tsx'),/channel=retail/);
 assert.match(read('src/pages/SharedShop.tsx'),/Browse-only preview of published NumisPath Shop stock/);
 assert.match(read('src/pages/SharedShop.tsx'),/Filter shop by country/);
 assert.match(read('src/pages/SharedShop.tsx'),/Filter shop by period/);
 assert.match(read('src/pages/SharedShop.tsx'),/Filter shop by category/);
 assert.match(read('src/pages/SharedShop.tsx'),/Filter shop by metal/);
 assert.doesNotMatch(read('src/pages/PublicCoinShop.tsx'),/swish-ebay-|dangerouslySetInnerHTML|action:\s*[\'"](?:checkout|publish|publish_saved_listing)[\'"]/);
 assert.match(app,/path="\/opportunities" element=\{LAUNCH\.opportunitiesEnabled\?/);
 assert.doesNotMatch(read('src/sellerMain.tsx'),/LAUNCH\.commerceEnabled/);
 assert.match(read('src/sellerMain.tsx'),/sellerAllowed\(scope\)/);
 assert.match(app,/path="listings" element=\{<SellerEntry\/>\}/);
 assert.match(read('src/components/layout/AppLayout.tsx'),/LAUNCH\.commerceEnabled&&a\.scope\?\.owner/);
 assert.match(read('src/components/features/CoinResult.tsx'),/sellerAllowed\(account.scope\)&&\(sellingReady\?/);
 assert.match(read('src/pages/CoinDetail.tsx'),/sellerAllowed\(a.scope\)&&<a[^>]*href=\{sellCoinHref/);
 const commerce=read('src/lib/sharedCommerce.ts');assert.match(commerce,/if\(!LAUNCH\.commerceEnabled&&!\(action==='catalogue'&&LAUNCH\.shopBrowseEnabled\)\)/);assert.ok(commerce.indexOf('if(!LAUNCH.commerceEnabled')<commerce.indexOf('const client=getBackend()'));
 assert.doesNotMatch(read('src/lib/sharedSeller.ts'),/LAUNCH\.commerceEnabled/);
 assert.match(read('src/lib/sharedSeller.ts'),/scope.collector.ebaySelling===true/);
 assert.match(read('src/lib/sharedAuction.ts'),/if\(!LAUNCH\.opportunitiesEnabled\)throw/);
 assert.match(read('src/lib/sharedAuction.ts'),/READ_ONLY_AUCTION_ROUTES=new Set\(\['auction_status','auction_search','auction_lot'\]\)/);
 assert.match(read('src/lib/sharedAuction.ts'),/if\(!READ_ONLY_AUCTION_ROUTES\.has\(route\)&&!LAUNCH\.opportunityResearchEnabled\)throw/);
 assert.match(read('src/pages/SharedAuctions.tsx'),/Read-only review: this uses existing shared SWISH research only/);
 assert.match(read('src/pages/SharedAuctions.tsx'),/if\(!LAUNCH\.opportunityResearchEnabled\|\|document\.hidden\|\|running\.current\)return/);
 assert.match(read('src/components/layout/PublicHeader.tsx'),/LAUNCH\.commerceEnabled\?/);
 assert.doesNotMatch(read('src/pages/Index.tsx'),/Identify · Record · Sell/);
});
test('legacy commerce return URLs cannot restore paused workspaces',async()=>{
 const {safeReturnTo}=await load('src/lib/authNavigation.ts');
 for(const path of ['/shop','/sell-your-collection','/app/shop-management','/app/opportunities','//evil.invalid','/app/collection/coin/../../sell','/app\\sell'])assert.equal(safeReturnTo(path),'/app',path);
 for(const path of ['/app','/app/identify','/app/identify/batch','/app/collection?q=coin','/app/collection/coin?edit=currency','/app/settings','/app/tools/bullion','/app/listings','/app/sell','/app/orders','/app/reports'])assert.equal(safeReturnTo(path),path,path);
});
test('full search, filters and alternate sorting request remaining owner or collector pages, normal browse stays lazy',async()=>{
 const {needsFullCollection}=await load('src/lib/collectionPresentation.ts');
 for(const query of ['q=penny','metal=silver','numista=N%23123','currency=missing','sort=oldest','sort=name','photo=personal','min=0'])assert.equal(needsFullCollection(new URLSearchParams(query)),true,query);
 for(const query of ['','view=grid','sort=recent','q=%20'])assert.equal(needsFullCollection(new URLSearchParams(query)),false,query);
 assert.match(read('src/pages/Collection.tsx'),/a\.scope&&fullSearch&&online&&hasNextPage&&!isFetching&&!isFetchNextPageError/);
 assert.match(read('src/hooks/useCollectionQueries.ts'),/enabled:!!scope,initialPageParam:0/);
 assert.match(read('src/hooks/useCollectionQueries.ts'),/scope!\.collector\?readCollectorPage\(scope!,pageParam\):readSavedSellerPage\(scope!,pageParam\)/);
 assert.match(read('src/pages/Collection.tsx'),/fetchNextPage\(\{cancelRefetch:false\}\)/);
 assert.match(read('src/pages/Collection.tsx'),/Searching remaining records/);
 assert.match(read('src/pages/Overview.tsx'),/readCollectorPage\(scope!,0,2\)/);
 assert.match(read('src/pages/Overview.tsx'),/readSavedSellerPage\(scope!,0,2\)/);
 assert.match(read('src/lib/collectionModel.ts'),/n=c\.numista_type_id\?\?c\.numistaTypeId/);
});

