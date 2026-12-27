import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const source=read('src/components/features/NumisSharedScan.tsx');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.React}}).outputText.replace(/^import .*;\s*$/gm,'');
const {coinCaptureStep}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(read('src/services/coinCaptureWorkflowService.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));
const harness=(overrides={})=>{
 const updates=[],captures=[],revoked=[],done=[],decoded=[];
 const prepareOriginal=async file=>{decoded.push(file.name);if(file.bad)throw Error('Bad photo');return {original:'blob:'+file.name,file};};
 const useState=initial=>[initial,value=>updates.push(value)];
 const useRef=current=>({current});
 const useEffect=()=>{};
 const React={createElement:(component,props)=>props};const SharedCaptureCamera=()=>{};
 const URL={revokeObjectURL:url=>revoked.push(url)};
 const make=new Function('prepareOriginal','useState','useRef','useEffect','React','SharedCaptureCamera','URL','coinCaptureStep','measurePrecisionStill',compiled.replace('export default function','return function'));
 const camera=make(prepareOriginal,useState,useRef,useEffect,React,SharedCaptureCamera,URL,coinCaptureStep,async()=>({version:'NPPS-1',diameterMm:20,basis:'optical-estimate'}))({initialFace:'Obverse',prepared:[],processing:false,autoIdentify:true,onClearDiameter:()=>{},onDiameter:()=>{},onCapture:(...args)=>captures.push(args),onDone:()=>done.push(true),...overrides});
 return {camera,updates,captures,revoked,done,decoded};
};
const file=(name,props={})=>({name,type:'image/jpeg',size:100,...props});
const wait=()=>new Promise(resolve=>setImmediate(resolve));
test('camera library enables native multi-select, single camera input remains single',()=>{
 const shared=read('src/components/features/SharedCaptureCamera.tsx');
 assert.match(shared,/multiple=\{Boolean\(onImport && !barcode\)\}/);
 assert.match(source,/onImport=\{files=>void importPhotos\(files\)\}/);
});
test('two gallery originals assigned in order, pair remains visible for review',async()=>{
 const h=harness();h.camera.onImport([file('front'),file('back')]);await wait();
 assert.deepEqual(h.captures.map(([side,photo])=>[side,photo.original]),[['Obverse','blob:front'],['Reverse','blob:back']]);
 assert.deepEqual(h.done,[]);assert.deepEqual(h.revoked,[]);assert.ok(h.updates.includes('Precision'));
});
test('bad second file cannot replace either photo, first decoded URL freed',async()=>{
 const h=harness();h.camera.onImport([file('front'),file('bad',{bad:true})]);await wait();
 assert.deepEqual(h.captures,[]);assert.deepEqual(h.revoked,['blob:front']);
});
test('empty selection or more than three files never identifies a partial pair',async()=>{
 const h=harness();h.camera.onImport([]);h.camera.onImport([file('1'),file('2'),file('3'),file('4')]);await wait();
 assert.deepEqual(h.decoded,[]);assert.deepEqual(h.captures,[]);
});
test('single photo still fills currently selected side',async()=>{
 const h=harness();h.camera.onPhoto(file('front'));await wait();
 assert.deepEqual(h.captures.map(([side,p])=>[side,p.original]),[['Obverse','blob:front']]);
});

test('Done can skip the optional third photograph even without print verification',()=>{const p={file:file('existing'),original:'blob:existing'},h=harness({front:p,back:p});assert.equal(h.camera.label,'Precision');assert.equal(h.camera.captureLocked,true);assert.equal(h.camera.canReview,true);h.camera.onDone();assert.deepEqual(h.done,[true]);});

test('three-photo gallery import retains only the first two faces and queues temporary diameter evidence',async()=>{
 const h=harness(),precision=file('label');h.camera.onImport([file('front'),file('back'),precision]);await wait();
 assert.deepEqual(h.decoded,['front','back']);assert.deepEqual(h.captures.map(([side,photo])=>[side,photo.original]),[['Obverse','blob:front'],['Reverse','blob:back']]);
 assert.ok(h.updates.includes(precision));assert.ok(h.updates.includes('Precision'));assert.deepEqual(h.done,[]);
});
