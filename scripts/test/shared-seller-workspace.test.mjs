import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {build} from 'esbuild';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(read('config/swish-seller-source.json'));
test('same SWISH listing generator, editor command, seller hub, orders and metrics source are retained',()=>{
 for(const path of ['lib/coinListingPersistence.ts','lib/listingEditorSave.ts','hooks/useListingEditorActions.ts','pages/EbayHub.tsx','pages/EbayOrders.tsx','pages/Insights.tsx','lib/itemPhotos.ts','lib/numisEdgeContract.ts']){
  assert.equal(hash(read('src/swish/'+path).replaceAll('@swish/','@/')),manifest.sha256[path],path);
 }
});
test('one scoped session, coin-only route, shared portal access and same item identity',()=>{
 const page=read('src/sellerMain.tsx'),sell=read('src/pages/SharedSellCoin.tsx');
 assert.match(page,/sellerAllowed\(scope\)/);assert.match(page,/verifyScope\(scope!/);
 assert.match(read('src/swish/lib/supabase.ts'),/return getBackend\(\)/);
 assert.doesNotMatch(read('src/swish/lib/supabase.ts'),/createClient\(/);
 assert.match(read('src/pages/CoinDetail.tsx'),/sellerAllowed\(a.scope\)&&<a[^>]*href=\{sellCoinHref\(entry.id\)\}/);
 assert.match(sell,/createCoinListingDraft\(/);assert.match(sell,/Open existing listing/);
 assert.match(read('src/swish/lib/niche.ts'),/getActiveNicheId\(\): SwishNicheId \{ return 'coins'/);
});
test('showcase links the same saved listing independently of eBay, with owner-only controls',()=>{
 const editor=read('src/swish/pages/ListingEditor.tsx'),link=read('src/lib/sharedShopListing.ts');
 const showcase=read('src/swish/components/features/NumisPathShowcase.tsx');
 assert.match(editor,/<NumisPathShowcase tenantId=\{tenant.tenantId\} itemId=\{String\(draft.form.item_id\)\} listingId=\{String\(draft.form.id\)\}/);
 assert.match(showcase,/!user \|\| !isPlatformOwner/);
 assert.match(showcase,/numispath_showcase_set/);
 assert.match(showcase,/state.data.canBuy/);
 assert.doesNotMatch(showcase,/swish-ebay-list|swish-list-generate|swish_create_listing_draft/);
 assert.match(link,/publish_saved_listing/);assert.match(link,/source_listing_id===listingId/);
 assert.match(link,/attrs.ebay_listing_media/);assert.match(link,/scope.owner\|\|scope.collector/);
 assert.doesNotMatch(link,/swish-list-generate|swish_create_listing_draft|\.insert\(/);
});
test('shared NumisEdge proof is persisted on canonical smart-studio metadata without replacing originals',()=>{
 const save=read('src/lib/localHooverPersistence.ts');
 assert.match(save,/_smart_studio_images:smart/);assert.match(save,/photo.edge.proof/);
 assert.match(save,/savedBytes.arrayBuffer\(\)/);assert.match(save,/usableNumisEdge\(actual\)/);
 assert.match(read('src/lib/sharedEdgeCoin.ts'),/readNumisEdgeProduction\(status.data\)/);
});
