import {readFileSync} from 'node:fs';
import ts from 'typescript';
const urls=new Map();
function moduleURL(path){
 if(urls.has(path))return urls.get(path);
 let code=ts.transpileModule(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 code=code.replace(/(from\s+['"])@\/lib\/([^'"]+)(['"])/g,(_m,a,name,b)=>a+moduleURL('src/lib/'+name+'.ts')+b);
 code=code.replace(/(from\s+['"])@swish\/lib\/([^'"]+)(['"])/g,(_m,a,name,b)=>a+moduleURL('src/swish/lib/'+name+'.ts')+b);
 const url='data:text/javascript;base64,'+Buffer.from(code).toString('base64');urls.set(path,url);return url;
}
export const loadPhotoModule=path=>import(moduleURL(path));
