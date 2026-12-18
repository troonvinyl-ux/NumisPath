import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const source=read('src/components/features/NumisSharedScan.tsx');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.React}}).outputText.replace(/^import .*;\s*$/gm,'');
const harness=()=>{
 const updates=[],captures=[],revoked=[],done=[],decoded=[];
 const prepareOriginal=async file=>{decoded.push(file.name);if(file.bad)throw Error('Bad photo');return {original:'blob:'+file.name,file};};
 const useState=initial=>[initial,value=>updates.push(value)];
 const useRef=current=>({current});
 const useEffect=()=>{};
 const React={createElement:(component,props)=>props};const SharedCaptureCamera=()=>{};
 const URL={revokeObjectURL:url=>revoked.push(url)};
 const make=new Function('prepareOriginal','useState','useRef','useEffect','React','SharedCaptureCamera','URL',compiled.replace('export default function','return function'));
 const camera=make(prepareOriginal,useState,useRef,useEffect,React,SharedCaptureCamera,URL)({initialFace:'Obverse',prepared:[],processing:false,autoIdentify:true,onCapture:(...args)=>captures.push(args),onDone:()=>done.push(true)});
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
 assert.deepEqual(h.done,[]);assert.deepEqual(h.revoked,[]);
});
test('bad second file cannot replace either photo, first decoded URL freed',async()=>{
 const h=harness();h.camera.onImport([file('front'),file('bad',{bad:true})]);await wait();
 assert.deepEqual(h.captures,[]);assert.deepEqual(h.revoked,['blob:front']);
});
test('empty selection or more than two files never identifies a partial pair',async()=>{
 const h=harness();h.camera.onImport([]);h.camera.onImport([file('1'),file('2'),file('3')]);await wait();
 assert.deepEqual(h.decoded,[]);assert.deepEqual(h.captures,[]);
});
test('single photo still fills currently selected side',async()=>{
 const h=harness();h.camera.onPhoto(file('front'));await wait();
 assert.deepEqual(h.captures.map(([side,p])=>[side,p.original]),[['Obverse','blob:front']]);
});
