import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import ts from 'typescript';
// Compile the isolated SDK to a temporary ESM tree; never alter project source.
export async function loadEngine(){
 const root=fileURLToPath(new URL('../../../src/lib/numisedge/',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'numisedge-test-'));
 const walk=dir=>{for(const item of readdirSync(dir,{withFileTypes:true})){const path=join(dir,item.name);if(item.isDirectory())walk(path);else if(path.endsWith('.ts')){
  const compiled=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ES2020},reportDiagnostics:true});
  if(compiled.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw new Error('SDK transpilation failed: '+path);
  const destination=join(temp,relative(root,path).replace(/\.ts$/,'.mjs'));mkdirSync(dirname(destination),{recursive:true});
  const output=compiled.outputText.replace(/(from\s+['"])(\.{1,2}\/[^'"]+)(['"])/g,(_m,a,p,b)=>a+p+'.mjs'+b);writeFileSync(destination,output);
 }}};walk(root);
 return {engine:await import(pathToFileURL(join(temp,'index.mjs')).href),fixtures:await import(pathToFileURL(join(temp,'fixtures/synthetic.mjs')).href),dispose:()=>rmSync(temp,{recursive:true,force:true})};
}
