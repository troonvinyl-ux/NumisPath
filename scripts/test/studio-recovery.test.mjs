import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as nodeModule from 'node:module';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('studio serialises full rasters and fails closed without switching engines',async()=>{
 const source=read('src/hooks/useCoinStudio.ts')
  .replace(/import[^\n]+from 'react';/, `const useState=v=>[v,()=>{}],useRef=()=>({}),useCallback=f=>f,useEffect=f=>f();`)
  .replace(/import[^\n]+from '@\/lib\/sharedEdgeCoin';/, `let active=0;export const calls=[];export let peak=0;
   async function prepareLocalCoin(file,signal,mode='auto'){
    calls.push([file.name,mode]);peak=Math.max(peak,++active);
    await new Promise(r=>setTimeout(r,5));active--;
    if(file.name==='reverse'&&mode==='auto')return {status:'fallback',message:'retry'};
    return {status:'ready',url:'blob:'+file.name};
   }`);
 const js=nodeModule.stripTypeScriptTypes?nodeModule.stripTypeScriptTypes(source):(await import('typescript')).default.transpileModule(source,{compilerOptions:{target:2022,module:99}}).outputText;
 const mod=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
 const front=new File(['a'],'obverse'),back=new File(['b'],'reverse');
 const a=mod.useCoinStudio(front),b=mod.useCoinStudio(back);
 assert.deepEqual(await Promise.all([a.settle(front),b.settle(back)]),[{status:'ready',url:'blob:obverse'},{status:'fallback',message:'retry'}]);
 assert.equal(mod.peak,1);
 assert.deepEqual(mod.calls,[['obverse','auto'],['reverse','auto']]);
});
test('retake keeps the captured opposite side and uses stable original files',()=>{
 const page=read('src/pages/Identify.tsx'),scanner=read('src/components/features/NumisSharedScan.tsx'),ui=read('src/components/features/CoinResult.tsx');
 assert.match(page,/useCoinStudio\(front\?\.file\),backStudio=useCoinStudio\(back\?\.file\)/);
 assert.match(page,/frontStudio\.settle\(capture\.files\[0\]\),backStudio\.settle\(capture\.files\[1\]\)/);
 assert.match(page,/singleRetake=\{!!result&&cameraFace!=='Precision'\}/);
 assert.match(scanner,/if\(p\.singleRetake\)\{p\.onDone\(\);return;\}/);
 assert.match(ui,/Retake obverse/);assert.match(ui,/Retake reverse/);
 assert.match(ui,/Retry background removal/);
});
