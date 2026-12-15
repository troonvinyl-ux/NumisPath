import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('studio uses actual local engine and has no paid or inventory call',()=>{
 const code=read('src/pages/studio/StudioTest.tsx');
 const parsed=ts.createSourceFile('StudioTest.tsx',code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 assert.deepEqual(parsed.parseDiagnostics,[]);
 assert.match(code,/await prepareLocalCoin\(original,controller.signal,mode\)/);
 assert.match(code,/useState<LocalCoinMode>\('direct'\)/);
 assert.match(code,/PHOTO_PIPELINE_VERSION/);
 assert.match(code,/URL.revokeObjectURL/);
 assert.doesNotMatch(code,/functions\.invoke|swish-coin-image-enhance|\.insert\(|supabase/);
});
test('the exact bench route and original listing route are both packaged',()=>{
 const script=read('scripts/build-numispath.mjs'), app=read('src/App.tsx');
 assert.match(script,/return <StudioTest \/>/);assert.match(script,/path="\/studio\/:niche"/);
 assert.match(script,/cpSync\(join\(ROOT,'public\/studio'\)/);
 assert.match(app,/path="\/studio" element=\{<StudioTest\/>\}/);
});
test('ten fixed image assets match the provenance inventory',()=>{
 const dir=new URL('../../public/studio/samples/',import.meta.url);
 const manifest=read('public/studio/samples/README.txt');
 const ids=readdirSync(dir).filter(x=>x.endsWith('.jpg')).sort();
 assert.equal(ids.length,10);
 for(const id of ids){const bytes=readFileSync(new URL(id,dir));assert.equal(bytes[0],255);assert.equal(bytes[1],216);const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');assert.ok(manifest.includes(hash),id+' fixture changed');}
});
