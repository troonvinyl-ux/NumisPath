import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/lib/coinPhotoStudio.ts', import.meta.url), 'utf8');
const parsed = ts.createSourceFile('coinPhotoStudio.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
assert.deepEqual(parsed.parseDiagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')), []);
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const { sourceHash, validStudio, prepareStudioPhoto, linkCoinStudio, preferredCoinPhoto } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const scope = { userId: 'user-a', tenantId: 'tenant-a' };
const base = 'https://iwgaqieyoahmcjfziwga.backend.onspace.ai/storage/v1/object/public/item-images/';
const obverse = base + 'coin-a/100_obverse.jpg';
const reverse = base + 'coin-a/101_reverse.jpg';
const detail = base + 'coin-a/102_detail.jpg';
function photo(originalUri, digit) {
  const cacheKey = digit.repeat(64);
  return { version: 'backgrounderase-3.0.0', status: 'ready', originalUri,
    enhancedUri: base + 'tenant-a/studio/user-a/coins/' + cacheKey + '/presentation.png',
    sourceHash: 'a'.repeat(64), cacheKey, confidence: 0, warnings: [],
    quality: { method: 'backgrounderase', provider: 'BackgroundErase', background: 'white_centered',
      presentationVersion: 'coin-white-centered-v2-fill-canvas',
      checks: { validPng: true, dimensionsUnchanged: true, foregroundPresent: true, transparencyPresent: true } },
  };
}
function fixture(media) {
  const row = { id: 'coin-a', tenant_id: scope.tenantId, updated_at: '2026-12-15T12:00:00Z', media,
    attributes: { ebay_selected_images: [detail], _smart_studio_images: { detail: { originalUri: detail } } } };
  const writes = [];
  const client = { from(table) {
    assert.equal(table, 'items');
    let patch;
    const filters = [];
    const chain = {
      select() { return chain; },
      eq(key, value) { filters.push([key, value]); return chain; },
      abortSignal() { return chain; },
      update(value) { patch = value; return chain; },
      async maybeSingle() {
        assert.ok(filters.some(([key, value]) => key === 'tenant_id' && value === scope.tenantId));
        assert.ok(filters.some(([key, value]) => key === 'id' && value === row.id));
        if (patch) {
          assert.ok(filters.some(([key, value]) => key === 'updated_at' && value === row.updated_at));
          writes.push(patch); Object.assign(row, patch);
          return { data: { id: row.id }, error: null };
        }
        return { data: structuredClone(row), error: null };
      },
    };
    return chain;
  } };
  return { client, row, writes };
}
test('exports the studio helpers without malformed syntax or duplicate declarations', () => {
  assert.equal(typeof linkCoinStudio, 'function');
  assert.equal(typeof preferredCoinPhoto, 'function');
});
test('links explicit saved face URLs while retaining optional detail photos and media ordering', async () => {
  const media = [detail, reverse, obverse], f = fixture(media);
  const front = photo(obverse, '1'), back = photo(reverse, '2');
  await linkCoinStudio(f.client, scope, 'coin-a', [
    { index: 0, photo: front, originalUri: obverse },
    { index: 1, photo: back, originalUri: reverse },
  ], async () => {}, new AbortController().signal);
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.row.media, media);
  assert.deepEqual(f.row.attributes.ebay_selected_images, [detail]);
  assert.equal(f.row.attributes._smart_studio_images.detail.originalUri, detail);
  assert.equal(f.row.attributes._smart_studio_images.obverse.originalUri, obverse);
  assert.equal(f.row.attributes._smart_studio_images.reverse.originalUri, reverse);
});
test('two-face captures still link by their fixed original ordering', async () => {
  const f = fixture([obverse, reverse]);
  await linkCoinStudio(f.client, scope, 'coin-a', [{ index: 0, photo: photo(obverse, '1') }], async () => {}, new AbortController().signal);
  assert.equal(preferredCoinPhoto(f.row), photo(obverse, '1').enhancedUri);
});
test('rejects wrong-face paths or originals not present in the saved record before writing', async () => {
  for (const originalUri of [reverse, base + 'coin-a/999_obverse.jpg', obverse + '.extra']) {
    const f = fixture([obverse, reverse, obverse + '.extra']);
    await assert.rejects(linkCoinStudio(f.client, scope, 'coin-a', [{ index: 0, photo: photo(originalUri, '1'), originalUri }], async () => {}, new AbortController().signal), /association changed|provenance not verified/);
    assert.equal(f.writes.length, 0);
  }
});

test('rejects mismatched source and tenant or non-BackgroundErase outputs', async()=>{
  const prepared=photo(obverse,'1');
  assert.ok(validStudio(prepared,scope,prepared.sourceHash,obverse));
  assert.equal(validStudio(prepared,scope,'wrong',obverse),null);
  assert.equal(validStudio(prepared,{...scope,tenantId:'other'},prepared.sourceHash,obverse),null);
  assert.equal(validStudio({...prepared,quality:{method:'generative'}},scope,prepared.sourceHash,obverse),null);
});
test('reuses a successful or failed request, with explicit retry only',async()=>{
  const dataUrl='data:image/jpeg;base64,AQIDBA==',digest=await sourceHash(dataUrl);
  let calls=0,fail=false;const result={...photo(obverse,'1'),sourceHash:digest};
  const client={functions:{async invoke(name,options){calls++;assert.equal(name,'swish-coin-image-enhance');assert.equal(options.body.imageDataUrl,dataUrl);assert.equal(options.body.nicheId,'coins');return fail?{error:new Error('provider unavailable')}:{data:result};}}};
  const verify=async()=>{},signal=()=>new AbortController().signal;
  assert.equal((await prepareStudioPhoto(client,scope,'blob:first',dataUrl,verify,signal())).status,'ready');
  const next=await prepareStudioPhoto(client,scope,'blob:second',dataUrl,verify,signal());
  assert.equal(next.photo.originalUri,'blob:second');assert.equal(calls,1);
  fail=true;const other={...scope,userId:'user-b'};
  assert.equal((await prepareStudioPhoto(client,other,'blob:original',dataUrl,verify,signal())).status,'fallback');
  await prepareStudioPhoto(client,other,'blob:original',dataUrl,verify,signal());assert.equal(calls,2);
  await prepareStudioPhoto(client,other,'blob:original',dataUrl,verify,signal(),true);assert.equal(calls,3);
});
