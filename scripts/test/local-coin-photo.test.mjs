import test,{after} from 'node:test';
import { loadPixelHoover } from './support/pixelhoover-loader.mjs';
const sdk=await loadPixelHoover();after(sdk.dispose);
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const source = read('src/lib/localCoinPhoto.ts');
const workerClientSource=read('src/lib/pixelhoover/coinWorkerClient.ts');
const workerClientCompiled=ts.transpileModule(workerClientSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
  .replaceAll('import.meta.url', JSON.stringify(new URL('../../src/lib/pixelhoover/coinWorkerClient.ts', import.meta.url).href));
const workerClientUrl='data:text/javascript;base64,'+Buffer.from(workerClientCompiled).toString('base64');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  .replaceAll('import.meta.url', JSON.stringify(new URL('../../src/lib/localCoinPhoto.ts', import.meta.url).href))
  .replace(/(['"])\.\/pixelhoover\/studio\1/,JSON.stringify(sdk.url('studio')))
  .replace(/(['"])\.\/pixelhoover\/coinWorkerClient\1/,JSON.stringify(workerClientUrl));
const { prepareLocalCoin } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const file = () => new Blob(['original evidence'], { type: 'image/jpeg' });
const signal = () => new AbortController().signal;

function browser(t, mode = 'ready', encode) {
 const previous = new Map(['Worker','document','Image'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{for(const [key,descriptor] of previous){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}});
 const state={started:0,terminated:0,urls:0,revoked:[],bytes:undefined,decoded:0};
 globalThis.Image=class{
  naturalWidth=128; naturalHeight=128;
  set src(value){if(value)queueMicrotask(()=>this.onload?.());}
 };
 const raster=new Uint8ClampedArray(128*128*4);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++)raster.set((x-64)**2+(y-64)**2<=34**2?[65,57,42,255]:[244,241,230,255],(y*128+x)*4);
 globalThis.Worker=class{
  constructor(url,options){assert.ok(url.pathname.endsWith('/localCoinPhoto.worker.ts'));assert.equal(options.type,'module');state.started++;}
  postMessage(request,transfer){
   assert.equal(request.width,128);assert.equal(request.height,128);assert.ok(request.pixels instanceof Uint8ClampedArray);assert.equal(transfer[0],request.pixels.buffer);
   const moved=structuredClone(request,{transfer});
   assert.equal(request.pixels.byteLength,0);
   if(mode==='pending')return;
   queueMicrotask(()=>{if(mode==='error')this.onerror();else this.onmessage({data:{requestId:moved.requestId,durationMs:1,result:mode==='fallback'?{ok:false,reason:'Ambiguous boundary.'}:{ok:true,width:1,height:1,pixels:new Uint8ClampedArray([65,57,42,255])}}});});
  }
  terminate(){state.terminated++;}
 };
 globalThis.document={createElement(name){assert.equal(name,'canvas');return {getContext:()=>({
  drawImage(){},getImageData:(x,y,w,h)=>{state.decoded++;return {width:w,height:h,data:raster.slice()};},
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:image=>{state.bytes=image.data;}
 }),toBlob(callback,type){assert.equal(type,'image/png');if(encode)encode();callback(new Blob(['png'],{type}));}};}};
 t.mock.method(URL,'createObjectURL',()=>{state.urls++;return 'blob:local-'+state.urls;});
 t.mock.method(URL,'revokeObjectURL',url=>state.revoked.push(url));
 return state;
}
test('typed adapter and result controls use no paid photo calls',()=>{
 for(const path of ['src/lib/localCoinPhoto.ts','src/lib/localCoinPhoto.worker.ts','src/components/features/CoinResult.tsx']){
  const code=read(path),parsed=ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true);
  assert.deepEqual(parsed.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[]);
  if(path.includes('localCoinPhoto'))assert.doesNotMatch(code,/\bfetch\s*\(|functions\.invoke|localStorage|swish-coin-image-enhance/);
 }
 const result=read('src/components/features/CoinResult.tsx');
 assert.match(result,/prepared\?:string/);assert.match(result,/View original/);assert.match(result,/studioBusy\?:boolean/);assert.match(source,/export type \{ LocalCoinAttempt \}/);
 assert.match(result,/PHOTO_PIPELINE_VERSION/);assert.match(read('src/lib/localCoinPhoto.worker.ts'),/workers\/coinWorker/);assert.match(read('src/workers/coinWorker.ts'),/prepareHooverRaster\(data.pixels,data.width,data.height\)/);assert.match(read('src/pages/Identify.tsx'),/useCoinStudio\(front\?\.file\)/);assert.match(read('src/pages/Identify.tsx'),/saveHooverStudio/);
});
test('decodes an original and encodes a cutout; terminates worker and releases decode URL',async t=>{
 const s=browser(t),a=await prepareLocalCoin(file(),signal());
 assert.equal(a.status,'ready');assert.equal(a.url,'blob:local-2');assert.deepEqual(s.bytes,new Uint8ClampedArray([65,57,42,255]));assert.equal(s.decoded,1);assert.equal(s.terminated,1);assert.deepEqual(s.revoked,['blob:local-1']);
});
test('unclear boundary returns a fallback, not fabricated image',async t=>{
 const s=browser(t,'fallback'),a=await prepareLocalCoin(file(),signal());
 assert.equal(a.status,'fallback');assert.match(a.message,/Ambiguous boundary/);assert.equal(s.urls,1);assert.equal(s.terminated,1);
});
test('worker errors re-decode the original after transfer without any paid retry',async t=>{
 const s=browser(t,'error'),a=await prepareLocalCoin(file(),signal());
 assert.equal(a.status,'ready');assert.equal(s.started,1);assert.equal(s.terminated,1);assert.equal(s.bytes[3],0);assert.equal(s.decoded,2);
});
test('cancellation at PNG export prevents late output URL',async t=>{
 const controller=new AbortController(),s=browser(t,'ready',()=>controller.abort());
 assert.equal((await prepareLocalCoin(file(),controller.signal)).status,'fallback');assert.equal(s.urls,1);assert.equal(s.terminated,1);
});
test('pre-cancelled or unsupported input never starts a worker',async t=>{
 const s=browser(t),controller=new AbortController();controller.abort();
 assert.equal((await prepareLocalCoin(file(),controller.signal)).status,'fallback');assert.equal((await prepareLocalCoin(new Blob(['bad'],{type:'text/plain'}),signal())).status,'fallback');assert.equal(s.started,0);assert.equal(s.urls,0);
});
test('browser without Worker still creates local transparent cutout',async t=>{
 const s=browser(t);delete globalThis.Worker;const a=await prepareLocalCoin(file(),signal());
 assert.equal(a.status,'ready');assert.equal(s.started,0);assert.equal(s.bytes[3],0);assert.equal(s.urls,2);
});

test('direct diagnostic never constructs a Worker and emits the real core output',async t=>{
 const s=browser(t,'pending'),a=await prepareLocalCoin(file(),signal(),'direct');
 assert.equal(a.status,'ready');assert.equal(s.started,0);assert.equal(s.terminated,0);assert.equal(s.decoded,1);
 assert.equal(s.bytes[3],0);assert.ok(s.bytes.some((value,index)=>index%4===3&&value===255));
});
test('worker-only diagnostic returns a worker failure without a silent direct retry',async t=>{
 const s=browser(t,'error'),a=await prepareLocalCoin(file(),signal(),'worker');
 assert.equal(a.status,'fallback');assert.match(a.message,/Worker-only execution failed/);assert.equal(s.started,1);assert.equal(s.terminated,1);assert.equal(s.urls,1);assert.equal(s.bytes,undefined);
});
test('direct diagnostic respects pre-cancellation and never starts a Worker',async t=>{
 const s=browser(t),controller=new AbortController();controller.abort();
 const a=await prepareLocalCoin(file(),controller.signal,'direct');
 assert.equal(a.status,'fallback');assert.equal(s.started,0);assert.equal(s.decoded,0);
});

