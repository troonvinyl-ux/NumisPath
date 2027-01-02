import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const source=read('src/lib/studioCameraGeometry.ts');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const geometry=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
test('studio modules contain no TypeScript syntax errors',()=>{
 for(const path of ['src/hooks/useStudioCamera.ts','src/hooks/useStudioCapture.ts','src/hooks/useStudioDialog.ts','src/hooks/useStudioPreview.ts','src/lib/studioCameraCapture.ts','src/lib/studioCameraGeometry.ts','src/components/features/StudioCamera.tsx','src/components/features/StudioCameraHeader.tsx','src/components/features/StudioCameraControls.tsx','src/components/features/StudioCameraViewfinder.tsx']){
  const parsed=ts.createSourceFile(path,read(path),ts.ScriptTarget.Latest,true);
  assert.deepEqual(parsed.parseDiagnostics.map(d=>ts.flattenDiagnosticMessageText(d.messageText,'\n')),[],path);
 }
});
test('camera zoom ranges reject malformed browser capabilities',()=>{
 for(const range of [undefined,{}, {min:0,max:2}, {min:2,max:1}, {min:NaN,max:4}, {min:1,max:Infinity}])assert.equal(geometry.usableStudioZoom(range),undefined);
 assert.deepEqual(geometry.usableStudioZoom({min:1,max:4,step:0}),{min:1,max:4,step:0.1});
 assert.equal(geometry.boundStudioZoom(5,geometry.DIGITAL_ZOOM_RANGE),4);
 assert.equal(geometry.boundStudioZoom(NaN,geometry.DIGITAL_ZOOM_RANGE),1);
});
test('digital zoom matches the live preview centre without inventing resolution',()=>{
 assert.deepEqual(geometry.studioFrame(4000,3000,1600,1200,2),{x:1000,y:750,width:2000,height:1500});
 assert.deepEqual(geometry.studioOutputSize(geometry.studioFrame(1600,1200,1600,1200,2)),{width:800,height:600});
});
test('sensor still is aligned to the preview aspect ratio',()=>{
 assert.deepEqual(geometry.studioFrame(4000,3000,1920,1080,1),{x:0,y:375,width:4000,height:2250});
 const portrait=geometry.studioFrame(3000,4000,1080,1920,1);
 assert.equal(portrait.width/portrait.height,1080/1920);
 assert.throws(()=>geometry.studioFrame(0,4000,1080,1920,1),/usable camera frame/);
 const size=geometry.studioOutputSize({x:0,y:0,width:8000,height:6000});
 assert.ok(size.width*size.height<=12_000_000);
});
test('camera stays local, uses a body portal and prevents premature identification',()=>{
 const ui=read('src/components/features/StudioCamera.tsx'),hook=read('src/hooks/useStudioCamera.ts'),page=read('src/pages/Identify.tsx');
 assert.match(ui,/createPortal/);assert.match(ui,/document\.body/);assert.match(ui,/studio-camera\.css/);
 assert.match(hook,/requestCameraStream\(navigator\.mediaDevices,'environment'\)/);
 assert.match(hook,/torch:raw\?\.torch===true/);assert.match(hook,/focusMode:'continuous'/);
 assert.match(hook,/controller\.current\.abort\(\)/);assert.match(hook,/visibilitychange/);
 assert.match(page,/if\(!account\.scope\|\|cameraOpen\|\|!front\|\|!back\|\|result/);
 for(const path of ['src/hooks/useStudioCamera.ts','src/lib/studioCameraCapture.ts'])assert.doesNotMatch(read(path),/functions\.invoke|localStorage|identifyCoin|valueCoin/);
 assert.match(read('src/components/features/StudioCameraControls.tsx'),/Torch unavailable in this browser/);
});
