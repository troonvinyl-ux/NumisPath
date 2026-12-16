import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const tests=readdirSync('scripts/test').filter(name=>name.endsWith('.test.mjs')).map(name=>'scripts/test/'+name);
for(const [command,args] of [['node',['--test',...tests]],['npx',['tsc','--noEmit','-p','tsconfig.app.json']],['npx',['vite','build']],['node',['scripts/benchmark-numisedge.mjs','--size=320','--runs=3']],['node',['scripts/benchmark-tracepath.mjs','--size=320','--runs=3']]]){
 const result=spawnSync(command,args,{stdio:'inherit',shell:process.platform==='win32'});if(result.error||result.status!==0){console.error('Check failed:',command,args.join(' '),result.error??'');process.exit(result.status||1);}
}
